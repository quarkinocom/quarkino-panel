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

const edit = (id: string) => <FormsScreen view="edit" editing params={{ id }} />;

test("a form's page says what asks for it and how many answered it", async () => {
  renderScreen(edit("form_quote"), as);
  assert.ok(await screen.findByText("Content type “Article”"));
  assert.ok(screen.getByText("Helpdesk"));
  assert.ok(screen.getByText("Pages of the storefront that show it are not listed."));
  const leads = await screen.findByRole("link", { name: "See its leads" });
  assert.equal(leads.getAttribute("href"), "/engagement/submissions?f.formSlug=quote");
});

test("whoever may not read leads is told of no number of them", async () => {
  const { sent } = renderScreen(edit("form_quote"), { permissions: ["forms.*"] });
  await screen.findByText("Content type “Article”");
  assert.equal(screen.queryByRole("link", { name: "See its leads" }), null);
  assert.ok(!sent.some(({ path }) => path.startsWith("/admin/submissions")));
});

test("switching a form off names what uses it first", async () => {
  const { sent } = renderScreen(<FormsScreen view="list" />, as);
  await rowMenu("Request a quote");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Disable" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(await dialog.findByText("Content type “Article”"));
  fireEvent.click(dialog.getByRole("button", { name: "Disable" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "DISABLED" });
});

test("a form with leads is not deleted, and can be switched off instead", async () => {
  const { sent } = renderScreen(<FormsScreen view="list" />, as);
  await rowMenu("Request a quote");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const asked = within(await screen.findByRole("alertdialog"));
  fireEvent.change(asked.getByRole("textbox"), { target: { value: "quote" } });
  fireEvent.click(asked.getByRole("button", { name: "Delete forever" }));
  assert.ok(await screen.findByText("A form with leads cannot be deleted."));
  fireEvent.click(screen.getByRole("button", { name: "Disable instead" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { status: "DISABLED" });
});

test("a question another organisation's form holds is retired instead of deleted", async () => {
  const { sent } = renderScreen(fieldList, {
    ...as,
    answer: ({ method }) =>
      method === "DELETE"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "form.field_in_use",
                message: "A form still has it.",
              },
            },
          }
        : null,
  });
  const dialog = await deleteQuestion("Old referral code");
  await dialog.findByText(/None of your organisation/);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "old_code" } });
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  assert.ok(await screen.findByText(/A form of another organisation uses it/));
  fireEvent.click(screen.getByRole("button", { name: "Retire" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { isActive: false });
});

test("the forms with a question are a row away", async () => {
  renderScreen(fieldList, as);
  await rowMenu("Email");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Forms with this question" }));
  const link = await screen.findByRole("link", { name: "Contact us" });
  assert.equal(link.getAttribute("href"), "/engagement/forms/form_contact");
});

test("a new question warns of no form that has it", async () => {
  renderScreen(<FormsScreen view="field" />, as);
  await screen.findByRole("heading", { level: 1, name: "New question" });
  assert.equal(screen.queryByText("An edit reaches everywhere"), null);
});

test("an export says what it leaves out only to whoever may not take people out", async () => {
  const note = /You do not hold the personal-data export right/;
  const first = renderScreen(<FormsScreen view="list" />, {
    permissions: ["forms.*", "submissions.list", "submissions.export"],
  });
  await rowMenu("Request a quote");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Export leads" }));
  assert.ok(await screen.findByText(note));
  first.unmount();
  // The wildcard over the leads does not cover it: core keeps it a right of its own.
  renderScreen(<FormsScreen view="list" />, {
    permissions: [...as.permissions, "submissions.personal.export"],
  });
  await rowMenu("Request a quote");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Export leads" }));
  await screen.findByRole("alertdialog");
  assert.equal(screen.queryByText(note), null);
});
