/**
 * Service clients: what the screen does with the answers it gets, and the one
 * key that is shown once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ServiceClientsScreen } from "../../src/screens/service-clients/ServiceClientsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["service_clients.*"] };

const list = <ServiceClientsScreen view="list" />;
const detail = (id: string) => <ServiceClientsScreen view="detail" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

const empty = () => ({
  ok: true,
  status: 200,
  body: { serviceClients: [], availableScopes: [], total: 0, page: 1, pageSize: 25 },
});

const SECRET = /example-key-not-a-secret/;

test("the list draws the clients, and each leads to its own page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Partner warehouse/ });
  assert.equal(link.getAttribute("href"), "/system/service-clients/sc_1");
  assert.ok(screen.getByText("Disabled"));
  const create = screen.getByRole("link", { name: "New client" });
  assert.equal(create.getAttribute("href"), "/system/service-clients/new");
});

test("a list with nothing in it offers the first client", async () => {
  renderScreen(list, { ...as, answer: empty });
  await waitFor(() => assert.ok(screen.queryByRole("table") === null));
  assert.ok((await screen.findAllByRole("link", { name: "New client" })).length > 0);
});

test("a refused list is refused, with no way to try again and nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
  assert.ok(screen.queryByRole("link", { name: "New client" }) === null);
});

test("a slug the server refuses is said beside the slug", async () => {
  const { sent, pushed } = renderScreen(<ServiceClientsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_FAILED",
                message: "Check the form.",
                details: { fields: { key: "Another client has this slug." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Billing" } });
  fireEvent.change(screen.getByLabelText(/^Slug/), { target: { value: "accounting" } });
  // The server's own scopes, each by its name.
  fireEvent.click(await screen.findByRole("checkbox", { name: "Read orders" }));
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Another client has this slug."));
  assert.deepEqual(pushed, []);
  const [attempt] = writes(sent);
  assert.deepEqual(attempt!.body, {
    key: "accounting",
    name: "Billing",
    scopes: ["orders:read"],
    allowedIps: [],
    ratePerMinute: null,
  });
});

test("a client is created from the form and its page opens", async () => {
  const { pushed } = renderScreen(<ServiceClientsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Billing" } });
  fireEvent.change(screen.getByLabelText(/^Slug/), { target: { value: "billing" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.match(pushed[0]!, /^\/system\/service-clients\/sc_/);
});

test("the key is shown once, kept off every other surface, and closed only by saying it was copied", async () => {
  const { sent, pushed } = renderScreen(detail("sc_2"), as);
  await screen.findByRole("heading", { level: 1, name: "Accounting" });
  fireEvent.click((await screen.findAllByRole("button", { name: "Issue a key" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Label/), { target: { value: "Second" } });
  fireEvent.submit(dialog.querySelector("form")!);

  const shown = await screen.findByText(SECRET);
  assert.equal(shown.getAttribute("dir"), "ltr");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  assert.ok(screen.getByText(SECRET), "Escape does not close it");

  // It was sent nowhere and written nowhere but this dialog.
  assert.deepEqual(pushed, []);
  assert.ok(!JSON.stringify(writes(sent)).match(SECRET));
  assert.ok(screen.queryAllByRole("status").every((one) => !SECRET.test(one.textContent ?? "")));

  fireEvent.click(screen.getByRole("button", { name: "I have copied it" }));
  await waitFor(() => assert.ok(screen.queryByText(SECRET) === null));
  assert.equal(writes(sent)[0]!.path, "/admin/service-clients/sc_2/keys");
  assert.deepEqual(writes(sent)[0]!.body, { label: "Second" });
});

test("a key that cannot be issued says why, and shows nothing", async () => {
  renderScreen(detail("sc_1"), as);
  await screen.findByRole("heading", { level: 1, name: "Partner warehouse" });
  fireEvent.click((await screen.findAllByRole("button", { name: "Issue a key" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Two keys are live already."));
  assert.ok(screen.queryByText(SECRET) === null);
});

test("revoking a key asks first, then sends the key's own address", async () => {
  const { sent } = renderScreen(detail("sc_1"), as);
  const row = await screen.findByRole("row", { name: /qsk_f101/ });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Revoke" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Revoke key qsk_f101?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    `${writes(sent)[0]!.method} ${writes(sent)[0]!.path}`,
    "DELETE /admin/service-clients/sc_1/keys/sck_1",
  );
});

test("disabling a client asks first, and a disabled one offers neither it nor a key", async () => {
  const { sent } = renderScreen(detail("sc_2"), as);
  await screen.findByRole("heading", { level: 1, name: "Accounting" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Disable the client" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Disable" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "DISABLED" });
  assert.equal(writes(sent)[0]!.path, "/admin/service-clients/sc_2");
});

test("a disabled client is not offered a key", async () => {
  renderScreen(detail("sc_3"), as);
  await screen.findByRole("heading", { level: 1, name: "Old app" });
  assert.ok(screen.queryByRole("button", { name: "Issue a key" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "کلاینت‌های سرویس" }));
});

test("a scope is said by the server's name, and one whose module is off is still held", async () => {
  const { sent } = renderScreen(detail("sc_1"), as);
  assert.ok(await screen.findByText("Update stock"));
  assert.ok(screen.getByText("loyalty:read · its module is off"));
  assert.ok(screen.getByText("2 live keys (the limit)"));
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]!);
  const dialog = await screen.findByRole("dialog");
  const off = await within(dialog).findByRole("checkbox", { name: /^loyalty:read/ });
  assert.equal(
    off.getAttribute("aria-checked") ?? String((off as HTMLInputElement).checked),
    "true",
  );
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { scopes: string[] }).scopes, [
    "inventory:write",
    "loyalty:read",
  ]);
});

test("a live key close to its end says so", async () => {
  renderScreen(detail("sc_2"), as);
  assert.ok(await screen.findByText("Live · ends soon"));
});
