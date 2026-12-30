/**
 * The system's own sentences: one language at a time, the state of each, and an
 * editor that keeps the placeholders in reach.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { inserted } from "../../src/screens/messages/messages.ts";
import { MessagesScreen } from "../../src/screens/messages/MessagesScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const all = {
  permissions: ["audit.view"],
  capabilities: ["messages:manage", "locales:manage"],
};
const PATH = "/admin/i18n/messages";
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const lists = (sent: readonly RequestSpec[]) => sent.filter(({ path }) => path.endsWith(PATH));

test("a placeholder goes where the cursor stands", () => {
  assert.equal(inserted("At least  characters", "min", 9, 9), "At least {min} characters");
  assert.equal(inserted("abc", "min", 1, 2), "a{min}c");
});

test("every read asks for one language, the counts of the tabs too", async () => {
  const { sent } = renderScreen(<MessagesScreen view="list" />, all);
  assert.ok(await screen.findByText("You already have this piece in your cart."));
  assert.ok(
    await screen.findByText(/6 overridden in every language: 1 outdated, 1 orphaned, 2 invalid/),
  );
  await waitFor(() => assert.ok(lists(sent).length >= 5));
  for (const { query } of lists(sent)) assert.equal(query?.locale, "en");
  assert.ok(screen.getAllByText("Shown nowhere").length > 0);
});

test("the address names another language, and a sentence it lacks says what is answered", async () => {
  const { sent } = renderScreen(<MessagesScreen view="list" />, { ...all, search: "lang=fa" });
  assert.ok((await screen.findAllByText("None; falls back to English")).length > 0);
  for (const { query } of lists(sent)) assert.equal(query?.locale, "fa");
});

test("one who may not read the languages still picks among the panel's own", async () => {
  const { sent } = renderScreen(<MessagesScreen view="list" />, {
    ...all,
    capabilities: ["messages:manage"],
  });
  assert.ok(await screen.findByRole("combobox", { name: /Language/ }));
  assert.equal(
    sent.some(({ path }) => path.endsWith("/admin/i18n/locales")),
    false,
  );
});

test("a missing placeholder is named, put back by one press, and the save goes through", async () => {
  const { sent } = renderScreen(
    <MessagesScreen view="message" params={{ locale: "en", key: "order_desk.query_too_short" }} />,
    all,
  );
  const box = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: /^Text/ });
  assert.equal(box.value, "Type a few more characters to search.");
  assert.ok(await screen.findByText("Readers are seeing the base"));
  assert.ok(screen.getByText("{min} is not in the text"));

  fireEvent.click(screen.getByRole("button", { name: "Save the sentence" }));
  assert.ok((await screen.findAllByText(/exactly these placeholders/)).length > 0);

  box.setSelectionRange(0, 0);
  fireEvent.click(screen.getByRole("button", { name: "Insert {min}" }));
  assert.equal(screen.queryByText("{min} is not in the text"), null);
  fireEvent.click(screen.getByRole("button", { name: "Save the sentence" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, {
    message: "{min}Type a few more characters to search.",
  });
});

test("a sentence whose key is gone is only removed", async () => {
  const { sent, pushed } = renderScreen(
    <MessagesScreen view="message" params={{ locale: "en", key: "retired.key" }} />,
    all,
  );
  const box = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: /^Text/ });
  assert.ok(box.readOnly);
  assert.ok(await screen.findByText("This sentence is said nowhere any more"));

  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for retired.key" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Use the system’s" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Use the system’s" }));
  await waitFor(() => assert.equal(writes(sent)[0]?.method, "DELETE"));
  assert.ok(writes(sent)[0]!.path.endsWith("/en/retired.key"));
  await waitFor(() => assert.deepEqual(pushed, ["/system/messages"]));
});
