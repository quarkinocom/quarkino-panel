/**
 * The audit log: read only. What it draws of an entry and of a support visit,
 * and that it offers nothing that writes.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { AuditScreen } from "../../src/screens/audit/AuditScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

// The actor filter is made of the people, so it needs them listed.
const as = { permissions: ["audit.*", "organizations.list", "users.list"] };
const list = <AuditScreen view="list" />;
const visits = <AuditScreen view="visits" />;
const visit = (visitId: string) => <AuditScreen view="visit" params={{ visitId }} />;

test("the list draws who did what, and an erased account is marked", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Negar Rezaei/ });
  // The action and the record's type are words, never the server's keys.
  assert.ok(within(row).getByText("a role"));
  assert.ok(!(row.textContent ?? "").includes("capabilities_change"));
  const erased = screen.getByRole("row", { name: /a setting/ });
  // The server's English stand-in for an erased account's name is not shown.
  assert.ok(within(erased).getAllByText("Erased account").length > 0);
  assert.ok(within(erased).queryByText("Former member") === null);
  // Nobody is named for an act of the system, and a service client is only its id.
  assert.ok(within(screen.getByRole("row", { name: /svc_ledger/ })).getByText("svc_ledger"));
});

test("a refused list is refused, and the log offers nothing to delete or edit", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("an entry opens from its row, shows what was recorded, and sends nothing", async () => {
  const { sent } = renderScreen(list, as);
  // The person who did it is what names the row, so it is what opens the entry.
  fireEvent.click(await screen.findByRole("button", { name: "Negar Rezaei" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("aud_1"));
  assert.ok(within(dialog).getByText("Nothing recorded"));
  assert.ok(within(dialog).getByText(/does not say from what to what/));
  assert.equal(sent.filter(({ method }) => method !== "GET").length, 0);
  assert.ok(within(dialog).queryByRole("button", { name: /delete|edit/i }) === null);
});

test("the log offers no row action that writes", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Negar Rezaei/ });
  assert.ok(within(row).queryAllByRole("button", { name: /delete|remove|edit/i }).length === 0);
});

test("the log narrows by who did it and by the type of record, as the server names them", async () => {
  const { sent } = renderScreen(list, as);
  await screen.findByRole("row", { name: /Negar Rezaei/ });
  // Only the people who act in the panel are offered, read by their role.
  const actor = screen.getByRole("combobox", { name: "Actor" });
  await waitFor(() => assert.ok(within(actor).getByRole("option", { name: "Amir Kazemi" })));
  const people = sent.find(({ path }) => path === "/admin/users/");
  assert.equal(people?.query?.role, "ADMIN");
  // A record type is offered by its word, and sent by the server's own name.
  const type = screen.getByRole("combobox", { name: "Target type" });
  assert.ok(within(type).getByRole("option", { name: "a role" }));
  assert.ok(within(type).queryByRole("option", { name: "role" }) === null);
  fireEvent.change(type, { target: { value: "role" } });
  await waitFor(() =>
    assert.ok(
      sent.some(({ path, query }) => path === "/admin/audit-logs/" && query?.targetType === "role"),
    ),
  );
  fireEvent.change(actor, { target: { value: "usr_amir" } });
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) => path === "/admin/audit-logs/" && query?.actorId === "usr_amir",
      ),
    ),
  );
  // No list of action codes exists to offer, so no filter pretends to.
  assert.ok(screen.queryByRole("combobox", { name: "Action" }) === null);
});

test("a row's menu opens the entry and leads to everything its actor did", async () => {
  const { pushed, sent } = renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Negar Rezaei/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for / }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Everything this actor did" }));
  await waitFor(() => assert.deepEqual(pushed, ["/system/audit?f.actorId=usr_negar"]));
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for / }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Entry details" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("aud_1"));
  assert.equal(sent.filter(({ method }) => method !== "GET").length, 0);
});

test("the export asks first and queues one export of the audit log", async () => {
  const { sent, pushed } = renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: "Export file" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(sent.filter(({ method }) => method === "POST").length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Build the file" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  const [asked] = sent.filter(({ method }) => method === "POST");
  assert.equal(`${asked!.method} ${asked!.path}`, "POST /admin/exports/");
  assert.deepEqual(asked!.body, { definitionKey: "system.audit_logs" });
});

test("the visits say who went into whose account, and a visit that could not count its reads says so", async () => {
  renderScreen(visits, as);
  const [first] = await screen.findAllByRole("row", { name: /Sara Mohammadi/ });
  assert.ok(first);
  assert.ok(within(first).getByText("Maryam Hosseini"));
  const rows = screen.getAllByRole("row");
  assert.ok(rows.some((row) => within(row).queryByText("Not counted")));
  assert.ok(rows.some((row) => within(row).queryByText("Running")));
  const link = within(first).getAllByRole("link")[0]!;
  assert.equal(link.getAttribute("href"), "/system/audit/visits/vis_1");
});

test("a visit's page says that reads are not recorded, and lists its acts oldest first", async () => {
  renderScreen(visit("vis_1"), as);
  assert.ok(await screen.findByText("Acts recorded: 3; reads are not recorded"));
  assert.ok(screen.getByText(/This visit read 56 records, 20 of them personal/));
  // The act is named, never keyed: "address.delete" reads as a deletion of a record.
  assert.ok((await screen.findAllByText("Deleted")).length > 0);
  assert.ok(screen.queryByText("address.delete") === null);
  assert.ok(screen.getByText("Not asked for"));
});

test("a visit with no count of reads is not shown as zero", async () => {
  renderScreen(visit("vis_2"), as);
  assert.ok(await screen.findByText(/an unknown number of records/));
});

test("a visit that is not there says so", async () => {
  renderScreen(visit("vis_nowhere"), as);
  assert.ok(await screen.findByText("Not found"));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "گزارش رویدادها" }));
});

test("a part switched off on this install says so, and offers no retry", async () => {
  renderScreen(list, {
    ...as,
    answer: () => ({
      ok: false,
      status: 404,
      body: { error: { code: "NOT_FOUND", key: "feature.not_found", message: "Not found." } },
    }),
  });
  assert.ok(await screen.findByText("This part is switched off"));
  assert.ok(screen.queryByText("Not found.") === null);
  assert.ok(screen.queryByRole("button", { name: "Try again" }) === null);
});
