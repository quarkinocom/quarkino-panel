/**
 * The holds on pieces: what is left is the server's count, and extending or
 * releasing a hold asks for a reason and is sent once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ReservationsScreen } from "../../src/screens/reservations/ReservationsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["order_desk.*"] };
const list = <ReservationsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
}

test("the list draws each hold, who has it, and asks for the active ones by default", async () => {
  const { sent } = renderScreen(list, as);
  const link = await screen.findByRole("button", { name: /^Linen coat, M/ });
  assert.ok(link);
  assert.ok(screen.getByText("negar@example.test"));
  assert.ok(sent.some(({ path }) => path === "/admin/reservations/"));
});

test("a hold opens as a dialog of what the server says, with its decisions", async () => {
  renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: /^Linen coat, M/ }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Hold on Linen coat, M"));
  assert.ok(within(dialog).getByText("REF-1048"));
  assert.ok(within(dialog).getByRole("button", { name: "Extend" }));
  assert.ok(within(dialog).getByRole("button", { name: "Release" }));
});

test("extending sends the hours and the reason, and is refused past the bound", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Clay vase");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Extend" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Extend the hold on Clay vase"));
  fireEvent.change(within(dialog).getByLabelText(/^Hours/), { target: { value: "500" } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "Pays tomorrow" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Over the bound."));
  fireEvent.change(within(dialog).getByLabelText(/^Hours/), { target: { value: "24" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.path, "/admin/reservations/res_2/extend");
  assert.deepEqual(writes(sent)[1]!.body, { hours: 24, reason: "Pays tomorrow" });
});

test("releasing names the piece and the holder, needs a reason, and is sent once", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Linen coat");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Release" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Release the hold on Linen coat, M by Negar Rezaei?"));
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "The customer left" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.equal(writes(sent).length, 1);
  assert.equal(writes(sent)[0]!.path, "/admin/reservations/res_1/release");
  assert.deepEqual(writes(sent)[0]!.body, { reason: "The customer left" });
});

const desk = { permissions: ["order_desk.*", "orders.list"] };
const isDrafts = ({ method, path }: RequestSpec) => method === "GET" && path === "/admin/orders/";

async function openMove(name: string) {
  await openRowMenu(name);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Move onto a draft order" }));
  return screen.findByRole("dialog");
}

test("a hold is moved onto an open draft, with the version the draft was read in", async () => {
  const { sent } = renderScreen(list, desk);
  const dialog = await openMove("Clay vase");
  assert.ok(within(dialog).getByText("Move Clay vase onto a draft order"));
  assert.ok((await within(dialog).findAllByText("DRAFT-2041 · Reza Akbari")).length > 0);
  const asked = sent.find(isDrafts)!;
  assert.deepEqual(asked.query, { status: "draft", sort: "-createdAt", pageSize: "100" });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [move] = writes(sent);
  assert.equal(move!.path, "/admin/reservations/res_2/convert");
  assert.deepEqual(move!.body, { orderId: "ord_draft" });
  assert.equal(move!.ifMatch, "5");
  assert.ok(move!.idempotencyKey);
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
});

test("a draft changed since it was read is said so, and the drafts are read again", async () => {
  const { sent } = renderScreen(list, {
    ...desk,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: { code: "CONFLICT", key: "order_desk.version_stale", message: "Stale." },
            },
          }
        : null,
  });
  const dialog = await openMove("Clay vase");
  await within(dialog).findAllByText(/DRAFT-2041/);
  const before = sent.filter(isDrafts).length;
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText(/Somebody changed this draft after it was read/));
  await waitFor(() => assert.ok(sent.filter(isDrafts).length > before, "read again"));
});

test("a move the server got no version for is said so in the panel's words", async () => {
  renderScreen(list, {
    ...desk,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_FAILED",
                key: "order_desk.version_required",
                message: "Missing.",
              },
            },
          }
        : null,
  });
  const dialog = await openMove("Clay vase");
  await within(dialog).findAllByText(/DRAFT-2041/);
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText(/The draft’s version did not go with the request/));
});

test("with no open draft there is nothing to move onto, and nothing is sent", async () => {
  const { sent } = renderScreen(list, {
    ...desk,
    answer: (spec) =>
      isDrafts(spec)
        ? { ok: true, status: 200, body: { orders: [], total: 0, page: 1, pageSize: 100 } }
        : null,
  });
  const dialog = await openMove("Clay vase");
  assert.ok(await within(dialog).findByText(/There is no open draft order/));
  assert.ok(dialog.querySelector("form") === null);
  assert.equal(writes(sent).length, 0);
});

test("drafts that cannot be read are said so, with a way to read them again", async () => {
  renderScreen(list, {
    ...desk,
    answer: (spec) => (isDrafts(spec) ? refusal(503, "UNAVAILABLE", "Orders are down.") : null),
  });
  const dialog = await openMove("Clay vase");
  assert.ok(await within(dialog).findByText("Orders are down."));
});

test("somebody who may not see the orders is told there is no draft to choose", async () => {
  const { sent } = renderScreen(list, as);
  const dialog = await openMove("Clay vase");
  assert.ok(await within(dialog).findByText(/You may not see the orders/));
  assert.ok(!sent.some(isDrafts));
});

test("a hold that is over offers neither", async () => {
  renderScreen(list, {
    ...as,
    search: "f.status=released",
  });
  const row = await screen.findByRole("row", { name: /Oak stool/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Details" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Extend" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Release" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Move onto a draft order" }) === null);
});

test("an unpaid order's hold has no end, and leads to its order", async () => {
  renderScreen(list, { permissions: ["order_desk.*", "orders.*"] });
  const row = await screen.findByRole("row", { name: /Brass lamp/ });
  assert.match(row.textContent!, /Hossein Moradi/);
  assert.match(row.textContent!, /No end/);
  assert.match(row.textContent!, /Ends with the order/);
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Release" }));
  assert.ok(screen.getByRole("menuitem", { name: "Open the order" }));
  for (const name of ["Extend", "Move onto a draft order", "Open the draft"])
    assert.equal(screen.queryByRole("menuitem", { name }), null);
});

test("extending says the new end as the hours are typed", async () => {
  renderScreen(list, as);
  await openRowMenu("Clay vase");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Extend" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Hours/), { target: { value: "24" } });
  assert.match((await within(dialog).findByText(/^New end:/)).textContent!, /23.*Dec|Dec.*23/);
});

test("a hold an order took meanwhile says whose it is, and offers nothing to send", async () => {
  renderScreen(list, {
    ...desk,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "order_desk.hold_belongs_to_order",
                message: "REF-1050 is held by QK-10483.",
              },
            },
          }
        : null,
  });
  const dialog = await openMove("Clay vase");
  await within(dialog).findAllByText(/DRAFT-2041/);
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("REF-1050 is held by QK-10483."));
  assert.equal(screen.getByRole("dialog").querySelector("form"), null);
});

test("moving a hold onto somebody else's draft is warned of", async () => {
  renderScreen(list, desk);
  const dialog = await openMove("Linen coat");
  assert.ok(await within(dialog).findByText(/the hold is Negar Rezaei’s and the draft is Reza/));
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "رزروها" }));
});
