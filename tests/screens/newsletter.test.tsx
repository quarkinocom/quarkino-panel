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

test("nothing offers a file, a removal or an unsubscribe", async () => {
  renderScreen(list, as);
  await screen.findByRole("row", { name: /negar@example\.test/ });
  assert.ok(screen.queryByRole("button", { name: /export|csv|download/i }) === null);
  assert.ok(screen.queryByText(/unsubscribe on request/i) === null);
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
  fireEvent.click(await screen.findByRole("button", { name: "reza@example.test" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Left"));
  assert.ok(within(dialog).getByText("Reza Akbari"));
  const link = within(dialog).getByRole("link", { name: "Open the account" });
  assert.equal(link.getAttribute("href"), "/people/users/usr_reza");
});

test("an address whose account was erased has no account to open", async () => {
  renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: "zahra@example.test" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Erased account"));
  assert.ok(within(dialog).queryByRole("link", { name: "Open the account" }) === null);
});

test("a refused list says so", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "خبرنامه" }));
});
