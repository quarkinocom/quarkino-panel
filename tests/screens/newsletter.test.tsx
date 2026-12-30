/**
 * Newsletter: a list the panel only reads, and the one dialog that says more of a row.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { NewsletterScreen } from "../../src/screens/newsletter/NewsletterScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["newsletter.*"] };
const list = <NewsletterScreen view="list" />;

async function openConsent(address: RegExp) {
  const row = await screen.findByRole("row", { name: address });
  // The name of the row is the button that opens its consent.
  fireEvent.click(
    within(row)
      .getAllByRole("button")
      .find((one) => one.getAttribute("aria-haspopup") === "dialog")!,
  );
}

test("the list draws each address with its consent and where it came from", async () => {
  const { sent } = renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /negar@example\.test/ });
  assert.ok(within(row).getByText("Subscribed"));
  assert.ok(within(row).getByText("Checkout"));
  assert.ok(within(row).getByText("Negar Rezaei"));
  // An address is read as words, not drawn as an identifier.
  assert.equal(within(row).getByText("negar@example.test").closest(".font-mono"), null);
  const left = await screen.findByRole("row", { name: /reza@example\.test/ });
  assert.ok(within(left).getByText("Unsubscribed"));
  assert.deepEqual(
    sent.filter(({ method }) => method !== "GET"),
    [],
  );
});

test("whoever asked in another way is taken off with a reason, and it says there is no way back", async () => {
  const { sent } = renderScreen(list, as);
  await menuOf(/reader\.one@example\.test/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Unsubscribe on request" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(dialog.getByText("Unsubscribe reader.one@example.test on request"));
  assert.ok(dialog.getByText(/It cannot be undone here/));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "Asked by phone." } });
  fireEvent.click(dialog.getByRole("button", { name: "Unsubscribe" }));
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "POST")));
  const [asked] = sent.filter(({ method }) => method === "POST");
  assert.equal(asked!.path, "/admin/newsletter/subscribers/nl_2/unsubscribe");
  assert.deepEqual(asked!.body, { reason: "Asked by phone." });
});

test("whoever has left is offered no second leaving, and nobody is offered a way in", async () => {
  renderScreen(list, as);
  await menuOf(/reza@example\.test/);
  await screen.findByRole("menuitem", { name: "Open the person" });
  assert.equal(screen.queryByRole("menuitem", { name: "Unsubscribe on request" }), null);
  assert.equal(screen.queryByText(/^Subscribe$/), null);
});

test("the drawer leads to the same dialog, for whoever may take somebody off", async () => {
  const first = renderScreen(list, as);
  await openConsent(/negar@example\.test/);
  fireEvent.click(await screen.findByRole("button", { name: "Unsubscribe…" }));
  assert.ok(await screen.findByText("Unsubscribe negar@example.test on request"));
  first.unmount();
  renderScreen(list, { permissions: ["newsletter.list"] });
  await openConsent(/negar@example\.test/);
  await screen.findByRole("dialog");
  assert.equal(screen.queryByRole("button", { name: "Unsubscribe…" }), null);
});

test("the export asks for what the list shows, and is saved under the server's name", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const { sent } = renderScreen(list, { ...as, search: "?f.consentStatus=SUBSCRIBED&q=amir" });
  fireEvent.click(await screen.findByRole("button", { name: "Export CSV" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Download CSV" }));
  await waitFor(() => assert.deepEqual(saved, ["newsletter-subscribers.csv"]));
  const asked = sent.find(({ path }) => path === "/admin/newsletter/subscribers/export");
  assert.deepEqual(asked?.query, { q: "amir", consentStatus: "SUBSCRIBED" });
});

test("the list and its export ask for the days a subscriber joined between", async (t) => {
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", () => undefined);
  const { sent } = renderScreen(list, { ...as, search: "from=2026-11-01&to=2026-11-30" });
  assert.ok((await screen.findAllByRole("button", { name: /Joined/ })).length > 0);
  const listed = sent.find(
    ({ path, query }) => path === "/admin/newsletter/subscribers" && query?.pageSize !== "1",
  );
  assert.equal(listed?.query?.createdFrom, "2026-11-01");
  assert.equal(listed?.query?.createdTo, "2026-11-30");
  fireEvent.click(await screen.findByRole("button", { name: "Export CSV" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Download CSV" }));
  await waitFor(() =>
    assert.ok(sent.some(({ path }) => path === "/admin/newsletter/subscribers/export")),
  );
  const asked = sent.find(({ path }) => path === "/admin/newsletter/subscribers/export");
  assert.equal(asked?.query?.createdFrom, "2026-11-01");
  assert.equal(asked?.query?.createdTo, "2026-11-30");
});

test("whoever may not export is not offered it", async () => {
  renderScreen(list, { permissions: ["newsletter.list"] });
  await screen.findByRole("row", { name: /negar@example\.test/ });
  assert.ok(screen.queryByRole("button", { name: "Export CSV" }) === null);
});

test("an email typed in the search is sent as the backend's own search", async () => {
  const { sent } = renderScreen(list, as);
  const box = await screen.findByRole("searchbox");
  fireEvent.change(box, { target: { value: "amir" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.q === "amir")));
});

test("an address opens its consent, with a way to its account", async () => {
  renderScreen(list, as);
  await openConsent(/reza@example\.test/);
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Left"));
  assert.ok(within(dialog).getByText("Reza Akbari"));
  const link = within(dialog).getByRole("link", { name: "Open the account" });
  assert.equal(link.getAttribute("href"), "/people/users/usr_reza");
});

test("an address whose account was erased has no account to open", async () => {
  renderScreen(list, as);
  await openConsent(/zahra@example\.test/);
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Erased account"));
  assert.ok(within(dialog).queryByRole("link", { name: "Open the account" }) === null);
});

const menuOf = async (address: RegExp) => {
  const row = await screen.findByRole("row", { name: address });
  fireEvent.keyDown(
    within(row)
      .getAllByRole("button")
      .find((one) => one.getAttribute("aria-haspopup") === "menu")!,
    { key: "Enter" },
  );
};

test("the person's page is offered for an account that exists, and not for an erased one", async () => {
  renderScreen(list, as);
  await menuOf(/reza@example\.test/);
  assert.ok(await screen.findByRole("menuitem", { name: "Open the person" }));
  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => assert.equal(screen.queryAllByRole("menuitem").length, 0));
  await menuOf(/zahra@example\.test/);
  await screen.findAllByRole("menuitem");
  assert.ok(screen.queryByRole("menuitem", { name: "Open the person" }) === null);
});

test("a refused list says so", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "خبرنامه" }));
});
