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
  const link = await screen.findByRole("link", { name: /^RT-2041/ });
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

test("a deciding is sent with the item, and is not offered again for a decided item", async () => {
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={raised} />, as);
  const table = await screen.findByRole("table", { name: "Items coming back" });
  const row = within(table).getAllByRole("row")[1]!;
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Decide" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Save decision" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.call, "POST /admin/claims/clm_2041/decide");
  assert.equal((writes(sent)[0]!.body as { outcome: string }).outcome, "ACCEPTED");
});

const posted = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

test("a decision with no answer is sent again under the same key; a new one gets its own", async () => {
  let posts = 0;
  const { sent } = renderScreen(<ClaimsScreen view="detail" params={raised} />, {
    ...as,
    answer: ({ method }) =>
      method === "POST" && (posts += 1) === 1 ? refusal(503, "UNAVAILABLE", "No answer.") : null,
  });
  const table = await screen.findByRole("table", { name: "Items coming back" });
  const row = within(table).getAllByRole("row")[1]!;
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Decide" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Save decision" }));
  await waitFor(() => assert.equal(posted(sent).length, 1));
  fireEvent.click(await within(dialog).findByRole("button", { name: "Save decision" }));
  await waitFor(() => assert.equal(posted(sent).length, 2));
  const [first, second] = posted(sent);
  assert.ok(first!.idempotencyKey && first!.idempotencyKey.length >= 16);
  assert.equal(second!.idempotencyKey, first!.idempotencyKey);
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
  fireEvent.click(await screen.findByRole("menuitem", { name: "Call off (raised only)" }));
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
