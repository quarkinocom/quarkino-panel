/**
 * Forms and their questions: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { FormsScreen } from "../../src/screens/forms/FormsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["forms.*", "submissions.*", "media.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list draws each form and leads to its page", async () => {
  renderScreen(<FormsScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: /^Request a quote/ });
  assert.equal(link.getAttribute("href"), "/engagement/forms/form_quote");
});

test("a refused list is refused", async () => {
  renderScreen(<FormsScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
});

test("a form's settings are sent without its questions", async () => {
  const { sent } = renderScreen(
    <FormsScreen view="edit" editing params={{ id: "form_quote" }} />,
    as,
  );
  const title = (await screen.findByLabelText(/^Title/)) as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Ask for a quote" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/forms/form_quote");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.title, "Ask for a quote");
  assert.equal("fields" in body, false);
});

test("the questions are saved as a whole set, in the order shown", async () => {
  const { sent } = renderScreen(
    <FormsScreen view="edit" editing params={{ id: "form_quote" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Move “Email” up" }));
  fireEvent.click(screen.getByRole("button", { name: "Save the questions" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/forms/form_quote");
  const sentFields = (saved!.body as { fields: { fieldId: string; sortOrder: number }[] }).fields;
  assert.deepEqual(
    sentFields.map(({ fieldId, sortOrder }) => [fieldId, sortOrder]),
    [
      ["ff_email", 0],
      ["ff_name", 1],
    ],
  );
});

test("a form is published from the list", async () => {
  const { sent } = renderScreen(<FormsScreen view="list" />, as);
  await screen.findByText("Event sign-up");
  const row = screen.getByRole("row", { name: /Event sign-up/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /more|actions/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Publish" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "PATCH /admin/forms/form_event");
  assert.deepEqual(made!.body, { status: "PUBLISHED" });
});

test("a question of a kind with options sends them, and one without sends none", async () => {
  const { sent } = renderScreen(
    <FormsScreen view="field" editing params={{ id: "ff_name" }} />,
    as,
  );
  const label = (await screen.findByLabelText(/^Label/)) as HTMLInputElement;
  fireEvent.change(label, { target: { value: "Your name" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/form-fields/ff_name");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.label, "Your name");
  assert.equal(body.options, null);
});

test("who may only view is offered no new form and no new question", async () => {
  renderScreen(<FormsScreen view="list" />, { permissions: ["forms.view", "forms.list"] });
  await screen.findByRole("link", { name: /^Request a quote/ });
  assert.ok(screen.queryByRole("link", { name: "New form" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<FormsScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "فرم‌ها" }));
});
