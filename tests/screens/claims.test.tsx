/** Returns: what each page does with the answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ClaimsScreen } from "../../src/screens/claims/ClaimsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["claims.*"] };
const raised = { id: "clm_2041" };
const inspected = { id: "clm_2039" };
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

test("the queue draws each return and leads to its own page", async () => {
  renderScreen(<ClaimsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /RT-2041/ });
  const link = within(row).getByRole("link");
  assert.equal(link.getAttribute("href"), "/commerce/claims/clm_2041");
});

test("a refused queue is refused", async () => {
  renderScreen(<ClaimsScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
});

test("a return shows its items and how many are decided", async () => {
  renderScreen(<ClaimsScreen view="detail" params={inspected} />, as);
  await screen.findByRole("heading", { level: 1, name: "Return RT-2039" });
  const table = await screen.findByRole("table", { name: "Items coming back" });
  assert.ok(within(table).getAllByText("Linen shirt").length > 0);
  assert.ok(screen.getByText("2 of 2 decided"));
});

test("a return's amounts are in its own currency, and it leads to the customer", async () => {
  const { pushed } = renderScreen(<ClaimsScreen view="detail" params={raised} />, {
    permissions: [...as.permissions, "users.view"],
  });
  const table = await screen.findByRole("table", { name: "Items coming back" });
  assert.match(within(table).getAllByRole("row")[1]!.textContent!, /1,450,000/);
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Open the customer’s account" }));
  assert.deepEqual(pushed, ["/people/users/usr_negar"]);
});

test("a finalised return says what it refunded, in euros", async () => {
  renderScreen(<ClaimsScreen view="detail" params={{ id: "clm_2030" }} />, as);
  await screen.findByRole("heading", { level: 1, name: "Return RT-2030" });
  assert.ok(await screen.findByText(/€125\.00/));
});

const posted = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

/** Opens the decision on the first item of a return. */
async function deciding() {
  const table = await screen.findByRole("table", { name: "Items coming back" });
  const row = within(table).getAllByRole("row")[1]!;
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Decide" }));
  return screen.findByRole("dialog");
}
const save = async () => {
  const ask = await screen.findByRole("alertdialog");
  fireEvent.click(within(ask).getByRole("button", { name: "Save decision" }));
  return ask;
};

test("a decision is asked about again, and sent with why the rest was not taken", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={raised} />, as);
  const dialog = await deciding();
  fireEvent.change(within(dialog).getByLabelText(/^Quantity accepted/), { target: { value: "1" } });
  fireEvent.change(within(dialog).getByLabelText(/^Why not the rest/), {
    target: { value: "One was used" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  const ask = await screen.findByRole("alertdialog");
  assert.match(ask.textContent!, /1 of 2 are accepted/);
  assert.equal(writes(sent).length, 0);
  await save();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/claims/clm_2041/decide",
    body: {
      claimItemId: "it_1",
      outcome: "ACCEPTED",
      acceptedQty: 1,
      rejectedReason: "One was used",
    },
  });
});

test("rejecting an item without a reason is not sent", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={raised} />, as);
  const dialog = await deciding();
  fireEvent.click(within(dialog).getByRole("radio", { name: /^Reject/ }));
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok((await screen.findAllByText("Rejecting needs a reason.")).length > 0);
  assert.equal(writes(sent).length, 0);
});

test("an item a colleague decided first says so, and offers nothing to send", async () => {
  renderScreen(<ClaimsScreen view="detail" params={raised} />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "claim.item_already_decided",
                message: "Sara decided this item.",
              },
            },
          }
        : null,
  });
  const dialog = await deciding();
  fireEvent.submit(dialog.querySelector("form")!);
  await save();
  assert.ok(await screen.findByText("Sara decided this item."));
  assert.equal(screen.getByRole("dialog").querySelector("form"), null);
});

test("a decision with no answer is sent again under the same key", async () => {
  let posts = 0;
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={raised} />, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(504, "UNAVAILABLE", "No answer.") : null,
  });
  const dialog = await deciding();
  fireEvent.submit(dialog.querySelector("form")!);
  const ask = await save();
  assert.ok(await within(ask).findByText(/asks about this same decision/));
  await save();
  await waitFor(() => assert.equal(posted(sent).length, 2));
  const [first, second] = posted(sent);
  assert.ok(first!.idempotencyKey && first!.idempotencyKey.length >= 16);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
});

test("what accepting would give back stands beside the decision, until the return is over", async () => {
  renderScreen(<ClaimsScreen view="detail" params={inspected} />, as);
  const total = await screen.findByText("Total back, at most");
  assert.match(total.parentElement!.textContent!, /1,590,000/);
  assert.ok(screen.getByText(/1 of 2 accepted; reason for the rest: One of the two had been used/));
  assert.ok(screen.getByText(/rejected; reason: Worn/));
});

test("a customer's photos are named and never shown", async () => {
  renderScreen(<ClaimsScreen view="detail" params={raised} />, {
    permissions: [...as.permissions, "private_links.create"],
  });
  assert.ok(await screen.findByText("Photo 1"));
  assert.ok(screen.getByText("Photo 2"));
  assert.equal(document.querySelector("main img, article img"), null);
});

test("rejecting a whole return sends the reason its customer reads", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /RT-2041/ });
  assert.match(row.textContent!, /Negar Rezaei/);
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Reject" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Reason for rejecting/), {
    target: { value: "The window had passed" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    toStateKey: "rejected",
    notifyUser: true,
    note: "The window had passed",
  });
});

test("editing a reason keeps its window and its switches", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="reasons" />, as);
  const table = await screen.findByRole("table", { name: "Reasons" });
  const own = within(table).getByText("Damaged").closest("tr")!;
  fireEvent.click(within(own).getByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: "Broken" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Broken",
    deadlineDays: 30,
    requiresEvidence: true,
    restocks: false,
    isActive: true,
  });
});

test("finalising with no answer can be pressed again, and asks about the same request", async () => {
  let posts = 0;
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={inspected} />, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(504, "UNAVAILABLE", "No answer.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Finalise and refund" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Finalise" }));
  assert.ok(await within(dialog).findByText(/it asks about this same request/));
  assert.equal((within(dialog).getByRole("switch") as HTMLButtonElement).disabled, true);
  fireEvent.click(within(dialog).getByRole("button", { name: "Finalise" }));
  await waitFor(() => assert.equal(posted(sent).length, 2));
  const [first, second] = posted(sent);
  assert.equal(first!.path, "/admin/claims/clm_2039/transition");
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
  assert.deepEqual(second!.body, first!.body);
});

test("calling off a return sends the confirmation the server asks for", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /RT-2041/ });
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Call off" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Call off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/claims/clm_2041/transition",
    body: { toStateKey: "cancelled", confirm: true },
  });
});

test("finalising is not offered before the return is inspected", async () => {
  renderScreen(<ClaimsScreen view="detail" params={raised} />, as);
  await screen.findByRole("heading", { level: 1 });
  assert.ok(screen.queryByRole("button", { name: "Finalise and refund" }) === null);
});

test("the reasons are listed, and a shipped one cannot be deleted", async () => {
  renderScreen(<ClaimsScreen view="reasons" />, as);
  const table = await screen.findByRole("table", { name: "Reasons" });
  assert.ok(within(table).getByText("Withdrawal"));
  const shipped = within(table).getByText("Withdrawal").closest("tr")!;
  assert.ok(within(shipped).queryByRole("button", { name: "Delete" }) === null);
  const own = within(table).getByText("Damaged").closest("tr")!;
  assert.ok(within(own).getByRole("button", { name: "Delete" }));
});

test("nobody without the permission is offered to change anything", async () => {
  renderScreen(<ClaimsScreen view="reasons" />, { permissions: ["claims.list"] });
  const table = await screen.findByRole("table", { name: "Reasons" });
  assert.ok(within(table).queryByRole("button", { name: "Edit" }) === null);
});

test("the queue is Persian for a Persian reader", async () => {
  renderScreen(<ClaimsScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "مرجوعی‌ها و شکایت‌ها" }));
});

test("a shipped reason and state are in Persian, and a renamed one keeps its name", async () => {
  renderScreen(<ClaimsScreen view="list" />, {
    ...as,
    locale: "fa",
    answer: (spec) =>
      spec.path.startsWith("/admin/claims/reasons")
        ? {
            ok: true,
            status: 200,
            body: {
              reasons: [
                {
                  id: "r1",
                  key: "damaged",
                  name: "Arrived damaged",
                  nameKey: "claim.reason.damaged",
                  isActive: true,
                  isSystem: true,
                  sortOrder: 1,
                },
                {
                  id: "r2",
                  key: "wrong_item",
                  name: "Our mistake",
                  nameKey: null,
                  isActive: true,
                  isSystem: true,
                  sortOrder: 2,
                },
              ],
            },
          }
        : null,
  });
  // The fixture's returns: one named "Damaged" by its shop, which is kept.
  assert.ok((await screen.findAllByText("Damaged")).length > 0);
  assert.ok(screen.getAllByText("ثبت‌شده").length > 0);
});

const staff = { permissions: ["claims.*", "orders.*"] };
const raiseOn = (order: string) => <ClaimsScreen view="raise" params={{ order }} />;

test("a return for a customer starts by finding the order, and opens on it", async () => {
  const { pushed } = renderScreen(<ClaimsScreen view="list" />, staff);
  fireEvent.click(await screen.findByRole("button", { name: "Open a return for a customer" }));
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("combobox", { name: /^Order/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "QK-10377" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^QK-10377/ }));
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/commerce/claims/raise/ord_4"]));
});

test("a draft is never offered for a return", async () => {
  renderScreen(<ClaimsScreen view="list" />, staff);
  fireEvent.click(await screen.findByRole("button", { name: "Open a return for a customer" }));
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("combobox", { name: /^Order/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "QK-10" } });
  await screen.findByRole("option", { name: /^QK-10377/ });
  assert.equal(screen.queryByRole("option", { name: /^DRAFT-2041/ }), null);
});

test("the order's lines fill the return, and it is sent with the reason and opened", async () => {
  const { sent, pushed } = renderScreen(raiseOn("ord_4"), staff);
  assert.ok(await screen.findByDisplayValue(/^QK-10377/));
  const reason = await screen.findByLabelText(/^Reason/);
  await waitFor(() =>
    assert.ok(within(reason).queryByRole("option", { name: "Damaged · 30 days" })),
  );
  fireEvent.change(reason, { target: { value: "damaged" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/claims/",
    body: {
      orderId: "ord_4",
      reasonKey: "damaged",
      items: [{ orderLineId: "line_8", quantity: 1 }],
      note: null,
    },
  });
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.match(pushed[0]!, /^\/commerce\/claims\/clm_/);
});

test("a reason whose window has passed is refused on the reason", async () => {
  renderScreen(raiseOn("ord_4"), staff);
  const reason = await screen.findByLabelText(/^Reason/);
  await waitFor(() =>
    assert.ok(within(reason).queryByRole("option", { name: "Withdrawal · 14 days" })),
  );
  fireEvent.change(reason, { target: { value: "withdrawal" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(
    (await screen.findAllByText("This reason's window has passed for this order.")).length > 0,
  );
});

test("the return's reasons say their windows in Persian", async () => {
  renderScreen(raiseOn("ord_4"), { ...staff, locale: "fa" });
  const reason = await screen.findByLabelText(/^دلیل/);
  await waitFor(() => assert.match(reason.textContent!, /۳۰ روز/));
});
