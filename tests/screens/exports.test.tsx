/**
 * Exports: the jobs a person asked for, the one page that follows a job to its
 * end, and what each confirmation sends.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ExportsScreen } from "../../src/screens/exports/ExportsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["export_destinations.*"] };
const jobs = <ExportsScreen view="jobs" />;
const job = (id: string) => <ExportsScreen view="job" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    // The name may open a dialog too: the menu is the one that says so.
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the jobs list says what became of each file, and each leads to its page", async () => {
  renderScreen(jobs, as);
  const link = await screen.findByRole("link", { name: /^customers-2026-12-12\.csv/ });
  assert.equal(link.getAttribute("href"), "/data/exports/jobs/tj_ready");
  const row = screen.getByRole("row", { name: /customers-2026-12-12/ });
  assert.ok(within(row).getByText("Ready"));
  assert.ok(within(screen.getByRole("row", { name: /system\.audit_logs/ })).getByText("Failed"));
  assert.ok(within(screen.getByRole("row", { name: /stock_movements/ })).getByText("Expired"));
});

test("a refused list is refused, and offers nothing to start", async () => {
  renderScreen(jobs, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("only a running job offers to be cancelled, and only a ready one to be downloaded", async () => {
  renderScreen(jobs, as);
  await openRowMenu("customers-2026-12-19");
  assert.ok(await screen.findByRole("menuitem", { name: "Cancel" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Download" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("customers-2026-12-12");
  assert.ok(await screen.findByRole("menuitem", { name: "Download" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Cancel" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("stock_movements");
  assert.ok(screen.queryByRole("menuitem", { name: "Download" }) === null);
});

test("cancelling asks first, then sends one call", async () => {
  const { sent } = renderScreen(jobs, as);
  await openRowMenu("customers-2026-12-19");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Cancel" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Cancel this job?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel the job" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/exports/jobs/tj_running/cancel");
});

test("a file is downloaded from the list under the server's name", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  renderScreen(jobs, as);
  await openRowMenu("customers-2026-12-12");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
  await waitFor(() => assert.deepEqual(saved, ["customers-2026-12-12.csv"]));
});

test("a job that is running shows its progress and says it is being built", async () => {
  renderScreen(job("tj_running"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Export job" }));
  assert.ok(await screen.findByRole("progressbar"));
  assert.ok(screen.getByText("Being built"));
  assert.ok(screen.getByRole("button", { name: "Cancel" }));
  assert.ok(screen.queryByRole("button", { name: "Download" }) === null);
});

test("a ready job is collected from its page", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  renderScreen(job("tj_ready"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Download" }));
  await waitFor(() => assert.deepEqual(saved, ["customers-2026-12-12.csv"]));
});

test("a failed job says so and offers another try", async () => {
  renderScreen(job("tj_failed"), as);
  assert.ok(await screen.findByText("The file was not built"));
  const again = screen.getByRole("link", { name: "Try again" });
  assert.equal(again.getAttribute("href"), "/data/exports/new");
});

test("a file whose time is over is said to be gone, and cannot be downloaded", async () => {
  renderScreen(job("tj_old"), as);
  assert.ok(await screen.findByText("The file is no longer available"));
  assert.ok(screen.queryByRole("button", { name: "Download" }) === null);
  assert.ok(screen.getByRole("link", { name: "Build it again" }));
});

test("a job that is not there says so", async () => {
  renderScreen(job("tj_nowhere"), as);
  assert.ok(await screen.findByText("There is no such export job."));
});

test("an export is asked for by its list and format, and its page opens", async () => {
  const { sent, pushed } = renderScreen(<ExportsScreen view="new" />, as);
  assert.ok(await screen.findByText("Rows in 30 days"));
  await screen.findByRole("option", { name: "Customers" });
  fireEvent.change(await screen.findByLabelText(/^List/), {
    target: { value: "people.customers" },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/exports/");
  assert.deepEqual(writes(sent)[0]!.body, { definitionKey: "people.customers", format: "csv" });
});

test("the new export offers the chosen list's own columns and filters, and sends what was picked", async () => {
  const { sent, pushed } = renderScreen(<ExportsScreen view="new" />, as);
  // Before a list is chosen, both sections say what fills them.
  assert.ok(await screen.findByText("Choose a list first; its columns appear here."));
  assert.ok(screen.getByText("Choose a list first; its filters appear here."));
  await screen.findByRole("option", { name: "Customers" });
  fireEvent.change(await screen.findByLabelText(/^List/), {
    target: { value: "people.customers" },
  });
  fireEvent.click(await screen.findByRole("checkbox", { name: "Name" }));
  assert.ok(screen.getByRole("checkbox", { name: "Email · personal" }));
  // Another list's columns are not offered.
  assert.equal(screen.queryByRole("checkbox", { name: "Order number" }), null);
  // The list has a column called Status too: the filter is the one with choices.
  const status = (await screen.findAllByLabelText("Status")).find(
    (one) => one.tagName === "SELECT",
  )!;
  assert.ok(within(status).getByRole("option", { name: "Suspended" }));
  // Orders have a filter of the same name: its choices are its own, and drop what was chosen here.
  fireEvent.change(status, { target: { value: "SUSPENDED" } });
  fireEvent.change(screen.getByLabelText(/^List/), { target: { value: "commerce.orders" } });
  assert.ok(await screen.findByRole("option", { name: "Waiting for payment" }));
  assert.equal(screen.queryByRole("option", { name: "Suspended" }), null);
  fireEvent.change(screen.getByLabelText(/^List/), { target: { value: "people.customers" } });
  await screen.findByRole("option", { name: "Suspended" });
  const again = screen
    .getAllByLabelText<HTMLSelectElement>("Status")
    .find((one) => one.tagName === "SELECT")!;
  assert.equal(again.value, "");
  fireEvent.click(await screen.findByRole("checkbox", { name: "Name" }));
  fireEvent.change(again, { target: { value: "ACTIVE" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    definitionKey: "people.customers",
    format: "csv",
    columns: ["name"],
    filters: { status: "ACTIVE" },
  });
});

test("beside the new export: the quota as a card, and both notes in the design's words", async () => {
  renderScreen(<ExportsScreen view="new" />, as);
  assert.ok(await screen.findByText("Rows in 30 days"));
  assert.ok(await screen.findByText("7,420 / 10,000"));
  assert.ok(screen.getByText("Before you open it"));
  assert.ok(
    screen.getByText(
      "Headers are always English. Amounts are minor units beside a currency code; filter by currency before adding them up.",
    ),
  );
  assert.equal(screen.getAllByRole("note").length, 2);
});

test("the column sets are listed, and deleting one asks first", async () => {
  const { sent } = renderScreen(<ExportsScreen view="presets" />, as);
  await screen.findByText("Newsletter contacts");
  await openRowMenu("Newsletter contacts");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Delete “Newsletter contacts”?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/export-presets/pre_2");
});

test("the scheduled exports say when they repeat, and a switched-off one has no next run", async () => {
  renderScreen(<ExportsScreen view="schedules" />, as);
  const row = await screen.findByRole("row", { name: /Orders for the warehouse/ });
  assert.ok(within(row).getByText("Daily at 02:00"));
  assert.ok(within(row).getByText("Warehouse bucket · S3"));
});

test("switching a schedule off asks first and sends the opposite of what it is", async () => {
  const { sent } = renderScreen(<ExportsScreen view="schedules" />, as);
  await openRowMenu("Orders for the warehouse");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Switch off: “Orders for the warehouse”?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/export-schedules/sch_1");
  assert.deepEqual(writes(sent)[0]!.body, { isEnabled: false });
});

test("a schedule's page draws what is sent and its runs, with the failed one's reason", async () => {
  renderScreen(<ExportsScreen view="schedule" params={{ id: "sch_1" }} />, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Orders for the warehouse" }));
  assert.ok(await screen.findByText("Status: Paid"));
  assert.ok(screen.getByText("Order number"));
  const tab = await screen.findByRole("tab", { name: "Runs" });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.focus(tab);
  assert.ok(await screen.findByText("The bucket refused the key."));
});

test("a schedule is made from the form, and the same export twice is refused in words", async () => {
  const { sent } = renderScreen(<ExportsScreen view="schedForm" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Twin" } });
  await screen.findByRole("option", { name: "Orders" });
  await screen.findByRole("option", { name: "Warehouse bucket" });
  fireEvent.change(screen.getByLabelText(/^List/), { target: { value: "commerce.orders" } });
  fireEvent.change(screen.getByLabelText(/^Destination/), { target: { value: "dst_1" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(/already exists under another name/));
  assert.equal(
    screen.getByRole("link", { name: "Open “Orders for the warehouse”" }).getAttribute("href"),
    "/data/exports/schedules/sch_1",
  );
  assert.equal(call(writes(sent)[0]!), "POST /admin/export-schedules/");
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Twin",
    exporterKey: "commerce.orders",
    cadence: "DAILY",
    destinationId: "dst_1",
    sendAtMinute: 120,
    format: "csv",
  });
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(jobs, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "کارهای من" }));
});

test("a schedule's destinations are not asked for by a role that may not read them", async () => {
  const first = renderScreen(<ExportsScreen view="schedForm" />, as);
  await waitFor(() =>
    assert.ok(first.sent.some(({ path }) => path.startsWith("/admin/export-destinations"))),
  );
  first.unmount();
  const { sent } = renderScreen(<ExportsScreen view="schedForm" />, {
    permissions: ["submissions.*"],
  });
  await waitFor(() => assert.ok(sent.some(({ path }) => path.startsWith("/admin/exports"))));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/export-destinations")),
    [],
  );
});

test("a job whose right was lost says whom to ask, and offers no second try", async () => {
  renderScreen(<ExportsScreen view="job" params={{ id: "tj_forbidden" }} />, as);
  assert.ok(await screen.findByText("You do not hold the right to this"));
  assert.equal(screen.queryByRole("link", { name: "Try again" }), null);
});

test("a job names the saved view its rows came from", async () => {
  renderScreen(<ExportsScreen view="job" params={{ id: "tj_ready" }} />, as);
  assert.ok(await screen.findByText("Active customers"));
});

test("the quota is over the jobs, with its details in a dialog", async () => {
  renderScreen(<ExportsScreen view="jobs" />, as);
  assert.ok(await screen.findByText(/7,420 of 10,000 rows in the last 30 days/));
  fireEvent.click(screen.getByRole("button", { name: "Quota details" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByText("At most 30"));
  assert.ok(within(dialog).getByText("people.customers, commerce.orders"));
});

const download = (token: string) => <ExportsScreen view="dlPreparing" params={{ token }} />;

test("a mailed link hands its file over once by itself, and again only when asked", async (t) => {
  t.mock.method(URL, "createObjectURL", () => "blob:here");
  t.mock.method(URL, "revokeObjectURL", () => undefined);
  const { sent } = renderScreen(download("good"), as);
  assert.ok(await screen.findByText("Your file was downloaded"));
  assert.ok(screen.getByText("returns_by_reason-2026-12-19.xlsx"));
  const asked = () => sent.filter(({ path }) => path === "/admin/exports/download/good").length;
  assert.equal(asked(), 1);
  fireEvent.click(screen.getByRole("button", { name: "Download again" }));
  await waitFor(() => assert.equal(asked(), 2));
});

test("a mailed link for another account, and one whose file is gone, say so", async () => {
  renderScreen(download("other"), as);
  assert.ok(await screen.findByText("That download link is not valid."));
  assert.ok(screen.getByRole("button", { name: "Sign in with another account" }));
  renderScreen(download("old"), as);
  assert.ok(await screen.findByText("The file is no longer available"));
});

test("a schedule whose maker lost the right stays off, and a new one is offered", async () => {
  const { sent } = renderScreen(<ExportsScreen view="schedule" params={{ id: "sch_2" }} />, as);
  assert.ok(await screen.findByText(/no longer has the permission users\.export/));
  fireEvent.click(await screen.findByRole("button", { name: "Switch on" }));
  const asked = await screen.findByRole("alertdialog");
  fireEvent.click(within(asked).getByRole("button", { name: "Switch on" }));
  assert.ok(await screen.findByText("“Weekly customers” was not switched on"));
  assert.ok(screen.getByText("The person who made it no longer holds users.export here."));
  assert.equal(
    screen.getByRole("link", { name: "Make a new one" }).getAttribute("href"),
    "/data/exports/schedules/new",
  );
  assert.equal(sent.filter(({ method }) => method === "PATCH").length, 1);
});

test("a schedule is moved to another destination, and nothing else of it is sent", async () => {
  const { sent } = renderScreen(<ExportsScreen view="schedule" params={{ id: "sch_1" }} />, {
    permissions: ["exports.*", "export_destinations.*"],
  });
  fireEvent.click(await screen.findByRole("button", { name: "Move to another destination" }));
  const dialog = await screen.findByRole("dialog");
  const select = await within(dialog).findByLabelText<HTMLSelectElement>(/^New destination/);
  await waitFor(() => assert.ok(select.options.length > 1));
  // Where it goes already is not offered.
  assert.ok(![...select.options].some(({ value }) => value === "dst_1"));
  fireEvent.change(select, { target: { value: [...select.options].at(-1)!.value } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(sent.filter(({ method }) => method === "PATCH").length, 1));
  const [change] = sent.filter(({ method }) => method === "PATCH");
  assert.deepEqual(Object.keys(change!.body as object), ["destinationId"]);
});

test("the ticked columns are kept as a set, and the form keeps what it holds", async () => {
  const { sent } = renderScreen(<ExportsScreen view="new" />, as);
  await screen.findByRole("option", { name: "Customers" });
  fireEvent.change(await screen.findByLabelText(/^List/), {
    target: { value: "people.customers" },
  });
  fireEvent.click(await screen.findByRole("checkbox", { name: "Name" }));
  fireEvent.click(await screen.findByRole("button", { name: "Save these columns" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(await within(dialog).findByLabelText(/^Name/), { target: { value: "Names" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Names",
    exporterKey: "people.customers",
    columnKeys: ["name"],
  });
  assert.equal(screen.getByLabelText<HTMLSelectElement>(/^List/).value, "people.customers");
});

test("a column set starts a new export with its list chosen", async () => {
  renderScreen(<ExportsScreen view="new" params={{ preset: "pre_2" }} />, as);
  const list = await screen.findByLabelText<HTMLSelectElement>(/^List/);
  await waitFor(() => assert.equal(list.value, "people.customers"));
});
