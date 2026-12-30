/** Webhooks: what each page does with the answers, what it sends, and the secret shown once. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { WebhooksScreen } from "../../src/screens/webhooks/WebhooksScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["webhooks.*"] };
const one = { id: "wh_1" };
const SECRET = /example-rotated-not-a-secret/;
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

/** Opens the page's own menu and chooses an entry. */
const choose = async (entry: string, id = one.id, options = as) => {
  const view = renderScreen(<WebhooksScreen view="detail" params={{ id }} />, options);
  await screen.findByRole("heading", { level: 1 });
  fireEvent.keyDown(await screen.findByRole("button", { name: /more|actions/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
  return view;
};

test("the list draws each subscription, says which is failing, and leads to it", async () => {
  renderScreen(<WebhooksScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: /^https:\/\/receiver-wh_1/ });
  assert.equal(link.getAttribute("href"), "/system/webhooks/wh_1");
  const table = within(screen.getByRole("table"));
  assert.ok(table.getByText("Failing"));
  assert.ok(table.getByText("Off"));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(<WebhooksScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New subscription" }) === null);
});

test("a subscription shows what was sent to it", async () => {
  renderScreen(<WebhooksScreen view="detail" params={one} />, as);
  await screen.findByRole("heading", { level: 1 });
  const tab = await screen.findByRole("tab", { name: "Deliveries" });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.focus(tab);
  const table = await screen.findByRole("table", { name: "What was sent" });
  assert.ok((await within(table).findAllByText("user.created")).length > 0);
});

test("rotating shows the new secret once, and it is nowhere in the address or the page after", async () => {
  const { sent, pushed } = await choose("Rotate signing secret");
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Rotate and show" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/webhooks/wh_1/rotate-secret",
    body: { expirePrevious: false },
  });
  const secret = await screen.findByText(SECRET);
  assert.ok(secret);
  // Escape does not lose it, and saying it was stored does close it.
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  assert.ok(screen.queryByText(SECRET));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => assert.ok(screen.queryByText(SECRET) === null));
  assert.deepEqual(pushed, []);
  assert.ok(!document.body.innerHTML.includes("example-rotated"));
});

test("switching off sends only that, and asks first", async () => {
  const { sent } = await choose("Switch off");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "PATCH /admin/webhooks/wh_1",
    body: { enabled: false },
  });
});

test("deleting asks for the word, then leaves the page", async () => {
  const { sent, pushed } = await choose("Delete subscription");
  const dialog = await screen.findByRole("alertdialog");
  const go = within(dialog).getByRole("button", { name: "Delete forever" }) as HTMLButtonElement;
  assert.equal(go.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "DELETE" } });
  fireEvent.click(go);
  await waitFor(() => assert.deepEqual(pushed, ["/system/webhooks"]));
  assert.deepEqual(writes(sent), [{ call: "DELETE /admin/webhooks/wh_1", body: undefined }]);
});

test("a switched-off subscription is not offered a test", async () => {
  renderScreen(<WebhooksScreen view="detail" params={{ id: "wh_3" }} />, as);
  await screen.findByRole("heading", { level: 1 });
  assert.ok(screen.queryByRole("button", { name: "Test event" }) === null);
});

test("nobody without the permission is offered to change anything", async () => {
  renderScreen(<WebhooksScreen view="detail" params={one} />, {
    permissions: ["webhooks.view", "webhooks.list"],
  });
  await screen.findByRole("heading", { level: 1 });
  assert.ok(screen.queryByRole("button", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: /more|actions/i }) === null);
});

test("the events are listed, each with its schema", async () => {
  renderScreen(<WebhooksScreen view="events" />, as);
  const table = await screen.findByRole("table", { name: "Events" });
  assert.ok(within(table).getByText("order.placed"));
  fireEvent.click(within(table).getAllByRole("button", { name: "Payload schema" })[0]!);
  assert.ok(await screen.findByRole("dialog"));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<WebhooksScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "وب‌هوک‌ها" }));
});

test("the list's title carries the experimental badge, which the subtitle says aloud", async () => {
  renderScreen(<WebhooksScreen view="list" />, { ...as, locale: "fa" });
  const heading = await screen.findByRole("heading", { level: 1, name: "وب‌هوک‌ها" });
  const badge = within(heading).getByText("آزمایشی");
  assert.ok(badge.closest("[aria-hidden='true']"));
  assert.ok(screen.getAllByText(/آزمایشی\.$/).length > 0);
});

test("an event's sentence is isolated in its own direction, so its full stop stays at its end", async () => {
  renderScreen(<WebhooksScreen view="events" />, { ...as, locale: "fa" });
  const table = await screen.findByRole("table");
  const row = within(table).getByText("order.placed").closest("tr")!;
  const sentence = row.querySelector("bdi");
  assert.ok(sentence && sentence.textContent!.length > 0, "the description is not isolated");
});

test("a failing subscription says since when, and its events are in the server's own words", async () => {
  renderScreen(<WebhooksScreen view="detail" params={{ id: "wh_2" }} />, as);
  assert.ok(await screen.findByText(/^The receiver has not answered since/));
  const tab = screen.getByRole("tab", { name: "Events" });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  assert.ok(await screen.findByText(/^An account was created/));
});

test("what was sent is narrowed to one status, by the server", async () => {
  const { sent } = renderScreen(<WebhooksScreen view="detail" params={one} />, as);
  const tab = await screen.findByRole("tab", { name: /^Deliveries/ });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  const status = await screen.findByRole("combobox", { name: "Status" });
  await waitFor(() => assert.ok(within(status).getByRole("option", { name: "Failed" })));
  fireEvent.change(status, { target: { value: "FAILED" } });
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.status === "FAILED")));
});
