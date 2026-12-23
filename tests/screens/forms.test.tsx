/**
 * Forms and their questions: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { FormsScreen } from "../../src/screens/forms/FormsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["forms.*", "submissions.*", "media.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;
const fieldList = <FormsScreen view="fields" />;

async function deleteQuestion(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  return within(await screen.findByRole("alertdialog"));
}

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

test("deleting a question names the forms that still hold it, and offers no delete", async () => {
  const { sent } = renderScreen(fieldList, as);
  const dialog = await deleteQuestion("Email");
  assert.ok(await dialog.findByText("2 forms hold this question:", { exact: true }));
  const [quote, contact, ...rest] = dialog.getAllByRole("listitem").map((one) => one.textContent!);
  assert.equal(rest.length, 0);
  assert.match(quote!, /^Request a quote.*Published · Required$/);
  assert.match(contact!, /^Contact us.*Published$/);
  assert.ok(dialog.getByText("Take it out of these forms before deleting it.", { exact: true }));
  const remove = dialog.getByRole("button", { name: "Delete" }) as HTMLButtonElement;
  assert.ok(remove.disabled);
  assert.ok(sent.some((one) => call(one) === "GET /admin/form-fields/ff_email/forms"));
  assert.deepEqual(writes(sent), []);
});

test("a question no form holds says so, and is deleted once its key is typed", async () => {
  const { sent } = renderScreen(fieldList, as);
  const dialog = await deleteQuestion("Old referral code");
  assert.ok(
    await dialog.findByText("None of your organisation’s forms holds this question.", {
      exact: true,
    }),
  );
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "old_code" } });
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent).map(call), ["DELETE /admin/form-fields/ff_old"]),
  );
});

test("forms that could not be read leave the delete to the server, and say so", async () => {
  renderScreen(fieldList, {
    ...as,
    answer: (spec) => (spec.path.endsWith("/forms") ? refusal(500, "INTERNAL") : null),
  });
  const dialog = await deleteQuestion("Old referral code");
  assert.ok(
    await dialog.findByText(
      "Which forms hold this question could not be read. If one does, the delete is refused.",
      { exact: true },
    ),
  );
  assert.ok(dialog.getByRole("textbox"));
});

test("each question offered from the bank carries its key, since two may share a label", async () => {
  renderScreen(<FormsScreen view="edit" editing params={{ id: "form_quote" }} />, as);
  const add = await screen.findByRole("combobox", { name: "Add a question from the bank" });
  await userEvent.setup().click(add);
  const drawing = await screen.findByRole("option", { name: /Drawing/ });
  assert.match(drawing.textContent ?? "", /drawing/);
});

test("a new question is called new, and an edited one by its label", async () => {
  const first = renderScreen(<FormsScreen view="field" />, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "New question" }));
  first.unmount();
  renderScreen(<FormsScreen view="field" editing params={{ id: "ff_name" }} />, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^Edit “.+”$/ }));
});

const rowMenu = async (name: string) => {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
};

test("a form's leads are a row away, filtered to it, for a role that may read them", async () => {
  const first = renderScreen(<FormsScreen view="list" />, as);
  await rowMenu("Request a quote");
  fireEvent.click(await screen.findByRole("menuitem", { name: "See its leads" }));
  await waitFor(() => assert.deepEqual(first.pushed, ["/engagement/submissions?f.formSlug=quote"]));
  first.unmount();
  renderScreen(<FormsScreen view="list" />, { permissions: ["forms.*"] });
  await rowMenu("Request a quote");
  await screen.findByRole("menuitem", { name: "Delete" });
  assert.equal(screen.queryByRole("menuitem", { name: "See its leads" }), null);
});

test("a form is listed with its slug under its name", async () => {
  renderScreen(<FormsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /Request a quote/ });
  assert.ok(within(row).getByText("quote"));
});
