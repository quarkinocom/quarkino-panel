/**
 * The order workflow: read as states with their moves, and saved whole, because
 * whatever a save leaves out goes back to its default.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { OrderWorkflowScreen } from "../../src/screens/order-workflow/OrderWorkflowScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["order_workflow.*"] };
const graph = <OrderWorkflowScreen view="graph" />;
const stateForm = <OrderWorkflowScreen view="state" />;
const moveForm = <OrderWorkflowScreen view="transition" />;

const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = async (label: RegExp, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
const submit = () => fireEvent.submit(document.querySelector("form")!);
const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};
async function onRow(row: RegExp, entry: string) {
  const found = await screen.findByRole("row", { name: row });
  fireEvent.keyDown(within(found).getByRole("button"), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
}

test("the graph draws the states in order, then each move from one to another", async () => {
  renderScreen(graph, as);
  const states = await screen.findByRole("list", { name: "The states, in order" });
  assert.ok(within(states).getAllByRole("listitem").length > 1);
  const move = await screen.findByRole("link", { name: /Cancel the order/ });
  assert.equal(move.getAttribute("href"), "/commerce/order-workflow/move?key=cancel_unpaid");
  assert.match(move.textContent!, /→ Cancelled · Cancel the order · By itself after 48 hours/);
});

test("the version the server is at is said under the title", async () => {
  renderScreen(graph, as);
  assert.ok(await screen.findByText(/Version 7$/));
});

test("who may make a move is said on the moves tab", async () => {
  renderScreen(graph, as);
  await tab("Moves");
  assert.ok((await screen.findAllByText("System only")).length > 0);
});

test("the server's problems are said in its own words", async () => {
  renderScreen(graph, {
    ...as,
    answer: () => ({
      ok: true,
      status: 200,
      body: {
        version: 1,
        states: [{ key: "paid", name: "Paid" }],
        transitions: [],
        effects: [],
        problems: [
          {
            code: "unreachable_state",
            detail: "paid",
            message: "Nothing leads to Paid.",
            messageKey: "order_workflow.unreachable_state",
          },
        ],
      },
    }),
  });
  assert.ok(await screen.findByText("The workflow has 1 problem"));
  assert.ok(screen.getByText("Nothing leads to Paid."));
  const link = screen.getByRole("link", { name: "Edit “Paid”" });
  assert.equal(link.getAttribute("href"), "/commerce/order-workflow/state?key=paid");
});

test("who may only look is offered no change", async () => {
  renderScreen(graph, { permissions: ["order_workflow.view"] });
  await screen.findByRole("list", { name: "The moves from one state to another" });
  assert.ok(screen.queryByRole("link", { name: "New state" }) === null);
  assert.ok(screen.queryByRole("link", { name: "Cancel the order" }) === null);
});

test("a new state is sent whole", async () => {
  const { sent, pushed } = renderScreen(stateForm, as);
  await type(/^Key/, "gift_wrap");
  await type(/^Name/, " Gift wrapping ");
  await type(/^Category/, "PROCESSING");
  fireEvent.click(screen.getByLabelText(/^Paid/));
  submit();
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/order-workflow"]));
  assert.equal(writes(sent)[0]!.path, "/admin/order-workflow/states");
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "gift_wrap",
    name: "Gift wrapping",
    category: "PROCESSING",
    paid: true,
    fulfilled: false,
    stockCommitted: false,
    isTerminal: false,
    isInitial: false,
    isEntry: false,
    customerVisible: true,
  });
});

test("a new state never takes the key of one that is there", async () => {
  const { sent } = renderScreen(stateForm, as);
  await type(/^Key/, "paid");
  await type(/^Name/, "Another");
  await type(/^Category/, "PROCESSING");
  submit();
  assert.ok((await screen.findAllByText(/This key is there already/)).length > 0);
  assert.equal(writes(sent).length, 0);
});

test("an edited state keeps what the form does not ask, and a new name drops the shipped one", async () => {
  const { sent } = renderScreen(stateForm, { ...as, search: "?key=paid" });
  await type(/^Name/, "Settled");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "paid",
    name: "Settled",
    nameKey: null,
    category: "PROCESSING",
    sortOrder: 20,
    paid: true,
    fulfilled: false,
    stockCommitted: true,
    isTerminal: false,
    isInitial: false,
    isEntry: false,
    customerVisible: true,
  });
});

test("an edited move keeps everything it does", async () => {
  const { sent } = renderScreen(moveForm, { ...as, search: "?key=cancel_unpaid" });
  await type(/^Button label/, "Call it off");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/order-workflow/transitions");
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "cancel_unpaid",
    label: "Call it off",
    fromKey: "pending_payment",
    toKey: "cancelled",
    sortOrder: 60,
    allowAdmin: true,
    allowCustomer: true,
    requiredCapability: "orders:manage",
    autoAfterMinutes: 2880,
    guardKeys: ["guard.customer_confirmed", "guard.payment_unsettled"],
    preEffectKeys: [],
    effectKeys: ["effect.release_reservations"],
    postEffectKeys: ["post.notify:order.cancelled"],
  });
});

test("a move the server refuses stays on its form and says why", async () => {
  const { pushed } = renderScreen(moveForm, {
    ...as,
    search: "?key=ship",
    answer: ({ method }) =>
      method === "PUT" ? refusal(422, "VALIDATION_FAILED", "There is nothing called that.") : null,
  });
  await type(/^Button label/, "Send");
  submit();
  assert.ok((await screen.findAllByText("There is nothing called that.")).length > 0);
  assert.deepEqual(pushed, []);
});

test("a part that is not in the workflow is said not to be", async () => {
  renderScreen(moveForm, { ...as, search: "?key=no_such" });
  assert.ok(await screen.findByText(/That is not in the workflow/));
});

test("a state is retired once its key is typed", async () => {
  const { sent } = renderScreen(graph, as);
  await tab("States");
  await onRow(/At the workshop/, "Retire");
  const dialog = await screen.findByRole("alertdialog");
  const confirm = within(dialog).getByRole("button", { name: "Retire" });
  assert.equal(confirm.hasAttribute("disabled"), true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "at_workshop" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.equal(writes(sent)[0]!.path, "/admin/order-workflow/states/at_workshop");
});

test("a state with orders in it stays, and the dialog says so", async () => {
  renderScreen(graph, as);
  await tab("States");
  await onRow(/Awaiting payment/, "Retire");
  const asked = await screen.findByRole("alertdialog");
  fireEvent.change(within(asked).getByRole("textbox"), { target: { value: "pending_payment" } });
  fireEvent.click(within(asked).getByRole("button", { name: "Retire" }));
  const dialog = await screen.findByRole("dialog", { name: "“Awaiting payment” was not retired" });
  assert.ok(within(dialog).getByText("64 order(s) are in this state — move them first."));
  assert.equal(within(dialog).queryByText(/do not leave a terminal state/), null);
});

test("a move is removed by its key", async () => {
  const { sent } = renderScreen(graph, as);
  await tab("Moves");
  await onRow(/send_to_workshop/, "Remove move");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove move" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/order-workflow/transitions/send_to_workshop");
});

test("the workflow is in Persian where the panel is", async () => {
  renderScreen(graph, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "گردش‌کار سفارش" }));
  assert.ok((await screen.findAllByText(/خودکار پس از ۴۸ ساعت/)).length > 0);
});

/** The workflow a fresh instance has, as the server sends it: in English, with its keys. */
const shipped = () => ({
  ok: true,
  status: 200,
  body: {
    version: 1,
    states: [
      {
        key: "pending_payment",
        name: "Awaiting payment",
        label: "در انتظار پرداخت",
        nameKey: "order_state.pending_payment",
        category: "PENDING",
        sortOrder: 10,
      },
      {
        key: "paid",
        name: "Settled",
        label: "Settled",
        nameKey: null,
        category: "PROCESSING",
        sortOrder: 20,
      },
      {
        key: "cancelled",
        name: "Cancelled",
        label: "لغوشده",
        nameKey: "order_state.cancelled",
        category: "CANCELLED",
        sortOrder: 70,
      },
    ],
    transitions: [
      {
        key: "settle_payment",
        label: "Payment received",
        localizedLabel: "تسویهٔ پرداخت",
        fromKey: "pending_payment",
        toKey: "paid",
        allowAdmin: true,
        postEffectKeys: ["post.notify:order.confirmation"],
      },
      {
        key: "cancel_unpaid",
        label: "Call it off",
        fromKey: "pending_payment",
        toKey: "cancelled",
        allowAdmin: true,
        guardKeys: ["guard.payment_unsettled"],
      },
    ],
    effects: [
      { key: "guard.payment_unsettled", kind: "guard", description: "No money has settled." },
      {
        key: "post.notify",
        kind: "post",
        description: "Sends the notification named after the colon.",
      },
      { key: "effect.made_up", kind: "effect", description: "Something only this shop does." },
    ],
    problems: [],
  },
});

test("what the server ships is named in Persian, and what an operator renamed keeps its name", async () => {
  renderScreen(graph, {
    ...as,
    locale: "fa",
    answer: (spec) => (spec.method === "GET" ? shipped() : null),
  });
  assert.ok(await screen.findByText("در انتظار پرداخت"));
  assert.ok(screen.getByText("تسویهٔ پرداخت"));
  assert.ok(screen.getAllByText(/← لغوشده/).length > 0);
  // Renamed by the operator: the shipped word would hide it.
  assert.ok(screen.getByText("Settled"));
  assert.ok(screen.getByText("Call it off"));
  assert.equal(screen.queryByText("Awaiting payment"), null);
  assert.equal(screen.queryByText("Payment received"), null);
});

test("the server's handlers are named and explained in Persian, and one it added is its own", async () => {
  renderScreen(graph, {
    ...as,
    locale: "fa",
    answer: (spec) => (spec.method === "GET" ? shipped() : null),
  });
  await tab("اثرها");
  assert.ok(await screen.findByText("پرداختی نرسیده"));
  assert.ok(screen.getByText(/هیچ پولی، حتی بخشی از آن/));
  assert.ok(screen.getByText("فرستادن اعلان"));
  assert.ok(screen.getByText("effect.made_up"));
  assert.ok(screen.getByText("Something only this shop does."));
  assert.equal(screen.queryByText("guard.payment_unsettled"), null);
});

test("an edited state whose name stays keeps the shipped name's key", async () => {
  const { sent } = renderScreen(stateForm, { ...as, search: "?key=paid" });
  await screen.findByLabelText(/^Name/);
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { nameKey?: string }).nameKey, "order_state.paid");
});

test("a terminal state with orders in it is closed at the moves that lead to it", async () => {
  renderScreen(graph, as);
  await tab("States");
  await onRow(/^Delivered/, "Retire");
  const asked = await screen.findByRole("alertdialog");
  fireEvent.change(within(asked).getByRole("textbox"), { target: { value: "delivered" } });
  fireEvent.click(within(asked).getByRole("button", { name: "Retire" }));
  const dialog = await screen.findByRole("dialog", { name: "“Delivered” was not retired" });
  assert.ok(within(dialog).getByText(/do not leave a terminal state/));
  const link = within(dialog).getByRole("link", { name: "Edit “Mark as delivered”" });
  assert.equal(link.getAttribute("href"), "/commerce/order-workflow/move?key=deliver");
});

test("the two moves every draft needs cannot be removed", async () => {
  renderScreen(graph, as);
  await tab("Moves");
  const row = await screen.findByRole("row", { name: /abandon_draft/ });
  fireEvent.keyDown(within(row).getByRole("button"), { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Edit" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Remove move" }), null);
});

test("a save that would leave drafts stuck is said in a dialog, with the way back", async () => {
  const { pushed } = renderScreen(moveForm, { ...as, search: "?key=finalise_draft" });
  await type(/^To/, "cancelled");
  submit();
  const dialog = await screen.findByRole("dialog", { name: "Not saved: drafts need this move" });
  assert.ok(within(dialog).getByText(/Drafts need the move “finalise_draft”/));
  assert.deepEqual(pushed, []);
  fireEvent.click(within(dialog).getByRole("button", { name: "Back to the workflow" }));
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/order-workflow"]));
});

test("a workflow somebody changed meanwhile is read again before anything is saved", async () => {
  let version = 1;
  const { sent } = renderScreen(stateForm, {
    ...as,
    search: "?key=paid",
    answer: ({ method }) =>
      method === "GET" ? { ...shipped(), body: { ...shipped().body, version } } : null,
  });
  await type(/^Name/, "Mine");
  version = 2;
  submit();
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/You read version 1 and it is now 2/));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Read again" }));
  await waitFor(() =>
    assert.equal((screen.getByLabelText(/^Name/) as HTMLInputElement).value, "Settled"),
  );
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
});

test("what moving the invoice decides is said beside the effect and on a move's form", async () => {
  renderScreen(graph, as);
  await tab("Effects");
  assert.ok(await screen.findByText(/amount can be edited until its invoice is issued/));
  renderScreen(moveForm, { ...as, search: "?key=settle_payment" });
  assert.ok(await screen.findByText(/save that first, then take it off/));
});
