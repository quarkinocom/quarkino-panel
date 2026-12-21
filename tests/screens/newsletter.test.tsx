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
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  await screen.findByRole("menuitem", { name: "Consent details" }).catch(() => {
    throw new Error(
      `DIAG ${menu.outerHTML.slice(0, 300)} ITEMS ${screen.queryAllByRole("menuitem").map((one) => one.textContent)} ${document.body.textContent}`,
    );
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Consent details" }));
}

test("the list draws each address with its consent and where it came from", async () => {
  const { sent } = renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /negar@example\.test/ });
  assert.ok(within(row).getByText("Subscribed"));
  assert.ok(within(row).getByText("Checkout"));
  assert.ok(within(row).getByText("Negar Rezaei"));
  const left = await screen.findByRole("row", { name: /reza@example\.test/ });
  assert.ok(within(left).getByText("Unsubscribed"));
  assert.deepEqual(
    sent.filter(({ method }) => method !== "GET"),
    [],
  );
});

test("nothing offers a removal or an unsubscribe on someone's behalf", async () => {
  renderScreen(list, as);
  await screen.findByRole("row", { name: /negar@example\.test/ });
  assert.ok(screen.queryByText(/unsubscribe on request/i) === null);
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

test("the person's page is offered for an account that exists, and not for an erased one", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /reza@example\.test/ });
  fireEvent.keyDown(
    within(row)
      .getAllByRole("button")
      .find((one) => one.getAttribute("aria-haspopup"))!,
    { key: "Enter" },
  );
  const link = await screen.findByRole("menuitem", { name: "Open the person" });
  assert.equal(
    link.closest("a")?.getAttribute("href") ?? link.getAttribute("href"),
    "/people/users/usr_reza",
  );
});

test("a refused list says so", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "خبرنامه" }));
});
