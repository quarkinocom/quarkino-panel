/**
 * Export destinations: what the screen sends, what it never shows back, and
 * what a refusal looks like.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ExportDestinationsScreen } from "../../src/screens/export-destinations/ExportDestinationsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["export_destinations.*"] };
const everything = { permissions: ["export_destinations.*", "exports.*", "audit_logs.*"] };
const list = <ExportDestinationsScreen view="list" />;
const detail = (id: string) => <ExportDestinationsScreen view="detail" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws each destination with its key fingerprint, and each leads to its page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Warehouse bucket/ });
  assert.equal(link.getAttribute("href"), "/data/export-destinations/dst_1");
  assert.ok(screen.getByText("warehouse-feed"));
  assert.ok(screen.getByText("13f1…9c2e"));
  const create = screen.getByRole("link", { name: "New destination" });
  assert.equal(create.getAttribute("href"), "/data/export-destinations/new");
});

test("a refused list is refused, and offers nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New destination" }) === null);
});

test("the page says the secret is sealed and never shows a credential", async () => {
  renderScreen(detail("dst_1"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Warehouse bucket" }));
  assert.ok(screen.getByText("Stored sealed; never shown again"));
  assert.ok(
    screen.getByText(
      "There is no connection test. A wrong key or bucket shows itself at the first nightly run. After 3 failures in a row, a notice comes.",
    ),
  );
  assert.ok(!document.body.textContent!.includes("secretAccessKey"));
});

test("a destination is made with the whole key, and its page opens", async () => {
  const { sent, pushed } = renderScreen(<ExportDestinationsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Cold storage" } });
  fireEvent.change(screen.getByLabelText(/^Endpoint/), {
    target: { value: "https://s3.example.test" },
  });
  fireEvent.change(screen.getByLabelText(/^Bucket/), { target: { value: "cold" } });
  fireEvent.change(screen.getByLabelText(/^Access key id/), { target: { value: "AKIA1" } });
  fireEvent.change(screen.getByLabelText(/^Secret key/), { target: { value: "s3cret" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/export-destinations/");
  assert.deepEqual(writes(sent)[0]!.body, {
    label: "Cold storage",
    endpoint: "https://s3.example.test",
    bucket: "cold",
    accessKeyId: "AKIA1",
    secretAccessKey: "s3cret",
  });
});

test("an address that is not https is said beside the address", async () => {
  const { pushed } = renderScreen(<ExportDestinationsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Plain" } });
  fireEvent.change(screen.getByLabelText(/^Endpoint/), {
    target: { value: "http://s3.example.test" },
  });
  fireEvent.change(screen.getByLabelText(/^Bucket/), { target: { value: "cold" } });
  fireEvent.change(screen.getByLabelText(/^Access key id/), { target: { value: "AKIA1" } });
  fireEvent.change(screen.getByLabelText(/^Secret key/), { target: { value: "s3cret" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("The address must use https."));
  assert.deepEqual(pushed, []);
});

test("the edit page sends only what changed and leaves the key alone", async () => {
  const { sent, pushed } = renderScreen(
    <ExportDestinationsScreen view="edit" editing params={{ id: "dst_1" }} />,
    as,
  );
  const bucket = (await screen.findByLabelText(/^Bucket/)) as HTMLInputElement;
  assert.equal(bucket.value, "warehouse-feed");
  // The secret is never filled in.
  assert.equal((screen.getByLabelText(/^New secret key/) as HTMLInputElement).value, "");
  fireEvent.change(bucket, { target: { value: "warehouse-2" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/export-destinations/dst_1");
  assert.deepEqual(writes(sent)[0]!.body, { bucket: "warehouse-2" });
});

test("half a key is sent as it is, and the server's refusal lands on the secret", async () => {
  renderScreen(<ExportDestinationsScreen view="edit" editing params={{ id: "dst_1" }} />, as);
  fireEvent.change(await screen.findByLabelText(/^New access key id/), {
    target: { value: "AKIA2" },
  });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("The key changes with both halves together."));
});

test("deleting from the list asks first, and one in use is refused with the server's words", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Warehouse bucket");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Delete “Warehouse bucket”?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/export-destinations/dst_1");
  assert.ok(await screen.findByText("2 scheduled exports still deliver to this destination."));
});

test("deleting from the page goes back to the list once it is gone", async () => {
  const { sent, pushed } = renderScreen(detail("dst_2"), as);
  await screen.findByRole("heading", { level: 1, name: "Accounting archive" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/export-destinations/dst_2");
  await waitFor(() => assert.deepEqual(pushed, ["/data/export-destinations"]));
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("dst_1"), { permissions: ["export_destinations.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Warehouse bucket" }));
  assert.ok(screen.queryByRole("link", { name: "Change address or key" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "مقصدهای خروجی" }));
});

test("the list counts the schedules one can see, and the page names them with their history", async () => {
  renderScreen(list, everything);
  const row = await screen.findByRole("row", { name: /Warehouse bucket/ });
  assert.ok(await within(row).findByText("1"));
  renderScreen(detail("dst_2"), everything);
  const schedule = await screen.findByRole("link", { name: "Weekly customers" });
  assert.equal(schedule.getAttribute("href"), "/data/exports/schedules/sch_2");
});

test("one in use says what delivers there, and a schedule is moved away from it", async () => {
  const { sent } = renderScreen(list, everything);
  await openRowMenu("Warehouse bucket");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
  );
  assert.ok(await screen.findByText("“Warehouse bucket” was not deleted"));
  assert.ok(screen.getByText("1 more schedule"));
  fireEvent.click(screen.getByRole("button", { name: "Move to another destination" }));
  const move = await screen.findByRole("alertdialog");
  const button = within(move).getByRole("button", { name: "Move" });
  assert.equal(button.hasAttribute("disabled"), true);
  const select = within(move).getByLabelText<HTMLSelectElement>(/^New destination/);
  await waitFor(() => assert.equal(select.options.length, 2));
  fireEvent.change(select, { target: { value: "dst_2" } });
  fireEvent.click(button);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(call(writes(sent)[1]!), "PATCH /admin/export-schedules/sch_1");
  assert.deepEqual(writes(sent)[1]!.body, { destinationId: "dst_2" });
  // What a colleague must change still holds the destination.
  await waitFor(() => assert.equal(screen.queryByText("Orders for the warehouse"), null));
  assert.ok(screen.getByText("1 more schedule"));
});
