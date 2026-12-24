/** Cases: what each page does with the server's answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CasesScreen } from "../../src/screens/cases/CasesScreen.tsx";
import { CaseDocumentsNote } from "../../src/screens/cases/CaseDocumentsNote.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["cases.*", "users.*", "content_types.*"] };
const one = { id: "case_1" };
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

test("the list draws each case and leads to its own page", async () => {
  renderScreen(<CasesScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: /Scholarship programme/ });
  assert.equal(link.getAttribute("href"), "/engagement/cases/case_1");
  assert.ok(screen.getByText("maryam@example.com"));
});

test("a refused list is refused", async () => {
  renderScreen(<CasesScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
});

test("a case shows its documents and what happened to it", async () => {
  renderScreen(<CasesScreen view="detail" params={one} />, as);
  await screen.findByRole("heading", { level: 1, name: "CASE-9HB4ZQ2N" });
  const table = await screen.findByRole("table", { name: "Documents" });
  assert.ok(within(table).getByText("The second page is missing"));
  assert.ok(screen.getByText("Editable by the applicant"));
});

test("a case leads to the account of the person it is about", async () => {
  const { pushed } = renderScreen(<CasesScreen view="detail" params={one} />, as);
  await screen.findByRole("heading", { level: 1, name: "CASE-9HB4ZQ2N" });
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Open the applicant’s account" }));
  assert.deepEqual(pushed, ["/people/users/usr_maryam"]);
});

test("a case is moved to one of the statuses of its own type, and only that is sent", async () => {
  const { sent } = renderScreen(<CasesScreen view="detail" params={one} />, as);
  fireEvent.click(await screen.findByRole("button", { name: "Move to a status" }));
  const dialog = await screen.findByRole("dialog");
  // Where it already is is not offered.
  assert.ok((await within(dialog).findAllByRole("radio")).length > 0);
  assert.ok(within(dialog).queryByRole("radio", { name: "needs_info" }) === null);
  fireEvent.click(within(dialog).getByRole("radio", { name: "in_review" }));
  fireEvent.click(within(dialog).getByRole("button", { name: /^Move$/ }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "PATCH /admin/cases/case_1/status",
    body: { status: "in_review" },
  });
});

test("a move the server refuses is said in the dialog", async () => {
  renderScreen(<CasesScreen view="detail" params={one} />, {
    ...as,
    answer: ({ method }) =>
      method === "PATCH" ? refusal(409, "CONFLICT", "It cannot move from here.") : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to a status" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("radio", { name: "approved" }));
  fireEvent.click(within(dialog).getByRole("button", { name: /^Move$/ }));
  assert.ok(await screen.findByText("It cannot move from here."));
});

test("nobody without the permission is offered a move", async () => {
  renderScreen(<CasesScreen view="detail" params={one} />, {
    permissions: ["cases.view", "cases.list"],
  });
  await screen.findByRole("heading", { level: 1, name: "CASE-9HB4ZQ2N" });
  assert.ok(screen.queryByRole("button", { name: "Move to a status" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<CasesScreen view="detail" params={one} />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("button", { name: "تغییر وضعیت" }));
});

test("cases are set to a status of their type many at once, with a note", async () => {
  const { sent } = renderScreen(<CasesScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /CASE-9HB4ZQ2N/ });
  fireEvent.click(within(row).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Set the status" }));
  const dialog = await screen.findByRole("dialog");
  // The statuses are those of the first case ticked, read from it.
  await within(dialog).findByRole("option", { name: "closed" });
  fireEvent.change(within(dialog).getByLabelText(/^New status/), { target: { value: "closed" } });
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Batch closed" } });
  fireEvent.submit(
    within(dialog)
      .getByLabelText(/^New status/)
      .closest("form")!,
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/bulk/cases",
    body: {
      action: "set_status",
      ids: ["case_1"],
      params: { status: "closed", note: "Batch closed" },
    },
  });
});

test("the note on case documents leads to the cases only for a role that may open them", async () => {
  const first = renderScreen(<CaseDocumentsNote />, { permissions: ["cases.*"] });
  assert.ok(await screen.findByRole("link", { name: "Open the cases" }));
  first.unmount();
  renderScreen(<CaseDocumentsNote />, { permissions: ["content.*"] });
  assert.ok(await screen.findByText("Documents are reviewed inside each case"));
  assert.equal(screen.queryByRole("link", { name: "Open the cases" }), null);
});
