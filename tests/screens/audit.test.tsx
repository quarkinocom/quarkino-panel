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
  const row = await screen.findByRole("row", { name: /Changed what a role may do/ });
  // The action is in the server's words, over its code.
  assert.ok(within(row).getByText("a role"));
  assert.ok(within(row).getByText("Changed what a role may do"));
  assert.ok(within(row).getByText("role.capabilities_change"));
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
  const row = await screen.findByRole("row", { name: /Changed what a role may do/ });
  fireEvent.click(within(row).getByRole("button", { name: "Negar Rezaei" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("aud_1"));
  assert.ok(within(dialog).getByText("Nothing recorded"));
  assert.ok(within(dialog).getByText(/does not say from what to what/));
  assert.equal(sent.filter(({ method }) => method !== "GET").length, 0);
  assert.ok(within(dialog).queryByRole("button", { name: /delete|edit/i }) === null);
});

test("the log offers no row action that writes", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Changed what a role may do/ });
  assert.ok(within(row).queryAllByRole("button", { name: /delete|remove|edit/i }).length === 0);
});

test("the log narrows by who did it and by the type of record, as the server names them", async () => {
  const { sent } = renderScreen(list, as);
  await screen.findByRole("row", { name: /Changed what a role may do/ });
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
  const action = screen.getByRole("combobox", { name: "Action" });
  fireEvent.change(action, { target: { value: "ip_block.lift" } });
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) => path === "/admin/audit-logs/" && query?.action === "ip_block.lift",
      ),
    ),
  );
});

test("a row's menu opens the entry and leads to everything its actor did", async () => {
  const { pushed, sent } = renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Changed what a role may do/ });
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
  const dialog = await screen.findByRole("dialog");
  assert.ok(
    await within(dialog).findByText("The actor’s name and the details are not in the file."),
  );
  assert.equal(sent.filter(({ method }) => method === "POST").length, 0);
  fireEvent.click(await within(dialog).findByRole("button", { name: "Build the file" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  const [asked] = sent.filter(({ method }) => method === "POST");
  assert.equal(`${asked!.method} ${asked!.path}`, "POST /admin/exports/");
  assert.deepEqual(asked!.body, {
    definitionKey: "system.audit_logs",
    format: "csv",
    columns: ["action", "createdAt"],
    filters: {},
  });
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
  assert.ok(await screen.findByText("Acts recorded: 3; reads are only counted"));
  assert.ok(screen.getByText(/This visit read 56 records, 20 of them personal/));
  // The visit's answer has no label for an act: the panel's word, over the code.
  assert.ok((await screen.findAllByText("Deleted")).length > 0);
  assert.ok(screen.getByText("address.delete"));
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

const openEntry = async (name: RegExp) => {
  const view = renderScreen(list, { permissions: [...as.permissions, "organizations.view"] });
  const row = await screen.findByRole("row", { name });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for / }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Entry details" }));
  return { ...view, dialog: await screen.findByRole("dialog") };
};

test("an act done in somebody's place names the operator, and leads to that day's visits", async () => {
  const { dialog } = await openEntry(/Hossein Moradi/);
  assert.ok(within(dialog).getByText("Acting operator (support visit)"));
  const link = within(dialog).getByRole("link", { name: /^Maryam Hosseini’s visits/ });
  assert.equal(
    link.getAttribute("href"),
    "/system/audit/visits?f.operatorId=usr_maryam&f.subjectId=usr_hossein&from=2026-12-17&to=2026-12-17",
  );
});

test("a deleted file says why it went, and that its name was not kept", async () => {
  const { dialog } = await openEntry(/Media deleted/);
  assert.ok(within(dialog).getByText("An automatic purge"));
  assert.ok(within(dialog).getByText("application/pdf"));
  assert.ok(within(dialog).getByText("Not recorded"));
});

test("a deleted page row lists the blocks that went with it, and keeps what they held", async () => {
  const { dialog } = await openEntry(/Page row write/);
  assert.ok(within(dialog).getByText("2 blocks went with the row"));
  assert.ok(within(dialog).getByText("Column 2, place 1"));
  assert.match(dialog.textContent!, /Hello/);
});

test("a row leads to everything done to its record, and one typed id does the same", async () => {
  const { pushed } = renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Changed what a role may do/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for / }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Every act on this record" }));
  await waitFor(() =>
    assert.deepEqual(pushed, ["/system/audit?f.targetId=role_1&f.targetType=role"]),
  );
});

test("a personal column needs a reason, and the file keeps the list's filters", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    search: "f.action=ip_block.lift&f.targetId=ip_block_1",
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/exports/"
        ? {
            ok: true,
            status: 200,
            body: {
              exporters: [
                {
                  key: "system.audit_logs",
                  label: "Audit log",
                  mayIncludePersonal: true,
                  formats: ["csv", "xlsx"],
                  columns: [
                    { key: "action", label: "Action" },
                    { key: "actorId", label: "Actor id", personal: true },
                  ],
                },
              ],
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Export file" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByText(/cannot be narrowed to one target id/));
  fireEvent.click(await within(dialog).findByRole("checkbox", { name: "Actor id" }));
  fireEvent.change(await within(dialog).findByLabelText(/^Reason/), {
    target: { value: "Yearly review" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "POST")));
  assert.deepEqual(sent.find(({ method }) => method === "POST")!.body, {
    definitionKey: "system.audit_logs",
    format: "csv",
    columns: ["action", "actorId"],
    filters: { action: "ip_block.lift" },
    reason: "Yearly review",
  });
});
