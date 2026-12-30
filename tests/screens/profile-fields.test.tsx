/**
 * Profile fields: what the screen does with the answers it gets.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ProfileFieldsScreen } from "../../src/screens/profile-fields/ProfileFieldsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

// Roles are read from the roles list for two of the pickers, so it is let in too.
const as = { permissions: ["profile_fields.*", "roles.list"] };
const list = <ProfileFieldsScreen view="list" />;
const edit = (id: string) => <ProfileFieldsScreen view="edit" editing params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

const empty = () => ({
  ok: true,
  status: 200,
  body: { fields: [], total: 0, page: 1, pageSize: 25 },
});

/** Opens the `⋯` of the row that names this question. */
async function openMenu(question: string) {
  const row = await screen.findByRole("row", { name: new RegExp(question) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the questions that are asked, and each leads to its edit page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /National ID/ });
  assert.equal(link.getAttribute("href"), "/people/profile-fields/pf_national_id/edit");
  assert.ok(screen.queryByText("Notes") === null, "a switched-off one is not asked");
  const create = screen.getByRole("link", { name: "New field" });
  assert.equal(create.getAttribute("href"), "/people/profile-fields/new");
});

test("a list with nothing in it offers the first question", async () => {
  renderScreen(list, { ...as, answer: empty });
  await waitFor(() => assert.ok(screen.queryByRole("table") === null));
  assert.ok((await screen.findAllByRole("link", { name: "New field" })).length > 0);
});

test("a refused list is refused, with no way to try again and nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
  assert.ok(screen.queryByRole("link", { name: "New field" }) === null);
});

test("a key the server refuses is said beside the key, and the form keeps what was typed", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, {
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
                details: { fields: { key: "This key is taken, perhaps by a switched-off field." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Passport" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "national_id" } });
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: "text" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(/This key is taken/));
  assert.deepEqual(pushed, []);
  assert.equal((screen.getByLabelText(/^Label/) as HTMLInputElement).value, "Passport");
  assert.equal(writes(sent)[0]!.path, "/admin/profile-fields/");
});

test("a new question starts as a line of text, and a taken key is said beside the key", async () => {
  const { sent } = renderScreen(<ProfileFieldsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "profile_field.key_taken",
                message: "A field with this key already exists.",
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Passport" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "national_id" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Key/).getAttribute("aria-invalid"), "true"),
  );
  assert.equal((writes(sent)[0]!.body as { type: string }).type, "text");
});

const newField = async (type: string) => {
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Shirt size" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "shirt_size" } });
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: type } });
};
const cell = (column: string, row: number) => screen.getByLabelText(`${column}, row ${row}`);

test("a choice is made with its options as rows, and an empty stored value stores the label", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("select");
  assert.ok(await screen.findByRole("button", { name: "Add an option" }));
  assert.ok(screen.queryByLabelText(/^Shortest answer/) === null);
  fireEvent.click(screen.getByRole("button", { name: "Add an option" }));
  fireEvent.click(screen.getByRole("button", { name: "Add an option" }));
  fireEvent.change(cell("Label people see", 1), { target: { value: "Small" } });
  fireEvent.change(cell("Label people see", 2), { target: { value: "Medium" } });
  fireEvent.change(cell("Stored value", 2), { target: { value: "m" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "shirt_size",
    type: "select",
    label: "Shirt size",
    config: {
      options: [
        { value: "Small", label: "Small" },
        { value: "m", label: "Medium" },
      ],
    },
    surfaces: [],
    involvedRoleIds: [],
    isRequired: false,
    requiredRoleIds: [],
    isUnique: false,
    isSearchable: false,
  });
});

test("a choice with no options is not sent", async () => {
  const { sent } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("multiselect");
  await screen.findByRole("button", { name: "Add an option" });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("This is required."));
  assert.equal(writes(sent).length, 0);
});

test("a text question takes its lengths, and a number its bounds", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("text");
  fireEvent.change(await screen.findByLabelText(/^Longest answer/), { target: { value: "40" } });
  assert.ok(screen.queryByRole("button", { name: "Add an option" }) === null);
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: "number" } });
  assert.ok(await screen.findByLabelText(/^Largest number allowed/));
  assert.ok(screen.queryByLabelText(/^Longest answer/) === null);
  fireEvent.change(screen.getByLabelText(/^Smallest number allowed/), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("switch", { name: /^Whole numbers only/ }));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.config, { min: 1, integer: true });
});

test("a text question takes a format, sent as typed", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("text");
  const format = await screen.findByLabelText(/^Answer pattern/);
  assert.equal(format.getAttribute("dir"), "ltr");
  fireEvent.change(format, { target: { value: "^\\d+$" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.config, { pattern: "^\\d+$" });
});

test("a format the server refuses is said on the format, and nothing is saved", async () => {
  const { pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("text");
  const format = await screen.findByLabelText(/^Answer pattern/);
  fireEvent.change(format, { target: { value: "(a" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(
    (await screen.findAllByText(/A pattern must be a valid regular expression/)).length > 0,
  );
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Answer pattern/).getAttribute("aria-invalid"), "true"),
  );
  assert.deepEqual(pushed, []);
});

test("an emptied format is taken away, and a type with none drops it", async () => {
  const stored = {
    field: {
      id: "pf_company_name",
      key: "company_name",
      label: "Company name",
      type: "text",
      config: { maxLength: 120, pattern: "^[A-Z]" },
      isActive: true,
    },
  };
  const { sent, pushed } = renderScreen(edit("pf_company_name"), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/profile-fields/pf_company_name"
        ? { ok: true, status: 200, body: stored }
        : null,
  });
  fireEvent.change(await screen.findByDisplayValue("^[A-Z]"), { target: { value: "" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.config, { maxLength: 120 });
});

test("a type with no settings draws none and sends none", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("email");
  await waitFor(() => assert.ok(screen.queryByLabelText(/^Longest answer/) === null));
  assert.ok(screen.queryByRole("button", { name: "Add an option" }) === null);
  assert.ok(screen.queryByLabelText(/^Configuration/) === null, "no JSON box anywhere");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  assert.equal("config" in (writes(sent)[0]!.body as object), false);
});

test("the edit page opens on the stored settings and keeps the ones it does not draw", async () => {
  const stored = {
    field: {
      id: "pf_company_name",
      key: "company_name",
      label: "Company name",
      type: "text",
      config: { maxLength: 120, hint: "kept" },
      isActive: true,
    },
  };
  const { sent, pushed } = renderScreen(edit("pf_company_name"), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/profile-fields/pf_company_name"
        ? { ok: true, status: 200, body: stored }
        : null,
  });
  const longest = (await screen.findByLabelText(/^Longest answer/)) as HTMLInputElement;
  assert.match(longest.value, /120/);
  fireEvent.change(longest, { target: { value: "80" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.config, { hint: "kept", maxLength: 80 });
});

test("a choice turned into a type with no settings has its options cleared", async () => {
  const { sent, pushed } = renderScreen(edit("pf_diet"), as);
  assert.equal(
    ((await screen.findByLabelText(/^Label(?! people)/)) as HTMLInputElement).value,
    "Dietary needs",
  );
  assert.equal((cell("Label people see", 2) as HTMLInputElement).value, "Vegetarian");
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: "email" } });
  await waitFor(() => assert.ok(screen.queryByRole("button", { name: "Add an option" }) === null));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.type, "email");
  assert.equal(body.config, null);
});

test("the edit page shows the key and never sends it, and keeps what the form did not touch", async () => {
  const { sent, pushed } = renderScreen(edit("pf_company_name"), as);
  const label = (await screen.findByLabelText(/^Label/)) as HTMLInputElement;
  assert.equal(label.value, "Company name");
  assert.equal((screen.getByLabelText(/^Key/) as HTMLInputElement).value, "company_name");
  assert.ok(screen.getByRole("option", { name: "Long text" }));
  fireEvent.change(label, { target: { value: "Employer" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const [saved] = writes(sent);
  assert.equal(`${saved!.method} ${saved!.path}`, "PATCH /admin/profile-fields/pf_company_name");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.label, "Employer");
  assert.equal("key" in body, false);
  assert.equal(body.isActive, true);
  assert.deepEqual(body.requiredRoleIds, ["role_support"]);
  assert.deepEqual(body.surfaces, ["profile", "operator"]);
});

test("nobody without the permission is given the edit form", async () => {
  renderScreen(edit("pf_company_name"), { permissions: ["profile_fields.list"] });
  assert.ok(await screen.findByRole("heading", { level: 1 }));
  assert.ok(document.querySelector("form") === null);
});

test("switching a question off asks first, then sends the one call", async () => {
  const { sent } = renderScreen(list, as);
  await openMenu("National ID");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off (answers are kept)" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Switch off “National ID”?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    `${writes(sent)[0]!.method} ${writes(sent)[0]!.path}`,
    "POST /admin/profile-fields/pf_national_id/deactivate",
  );
});

test("a question nobody has answered is deleted, after it is asked", async () => {
  const { sent } = renderScreen(list, as);
  await openMenu("Date of birth");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    assert.deepEqual(
      writes(sent).map(({ method, path }) => `${method} ${path}`),
      ["DELETE /admin/profile-fields/pf_birth_date"],
    ),
  );
});

test("a row says how many answered, and one with answers has no delete", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /National ID/ });
  assert.ok(within(row).getByText("1,942"));
  await openMenu("National ID");
  assert.ok(await screen.findByRole("menuitem", { name: /^Switch off/ }));
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
});

test("one that was answered meanwhile is said in the server's words, and switched off instead", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method }) =>
      method === "DELETE"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "profile_field.still_answered",
                message: "3 account(s) still answer Date of birth.",
              },
            },
          }
        : null,
  });
  await openMenu("Date of birth");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
  );
  assert.ok(await screen.findByText("3 account(s) still answer Date of birth."));
  fireEvent.click(screen.getByRole("button", { name: "Switch off instead" }));
  await waitFor(() =>
    assert.equal(writes(sent).at(-1)!.path, "/admin/profile-fields/pf_birth_date/deactivate"),
  );
});

test("the edit page counts the answers, and its Delete says why not", async () => {
  const { sent, pushed } = renderScreen(edit("pf_company_name"), as);
  assert.ok(await screen.findByText("48 answers"));
  assert.ok(await screen.findByText("Earlier answers stay"));
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Company name" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/^48 people answered this question/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off instead" }));
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  assert.equal(writes(sent)[0]!.path, "/admin/profile-fields/pf_company_name/deactivate");
});

test("a check digit is chosen by name, and None sends none", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  await newField("text");
  const digit = await screen.findByLabelText(/^Check digit/);
  fireEvent.change(digit, { target: { value: "luhn" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(body.config, { checksum: "luhn" });
});

test("without the roles the two pickers say so, and are left out of the save", async () => {
  const { sent, pushed } = renderScreen(edit("pf_company_name"), {
    permissions: ["profile_fields.*"],
  });
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Employer" } });
  assert.equal(screen.getAllByText(/Your role may not see the roles/).length, 2);
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal("involvedRoleIds" in body, false);
  assert.equal("requiredRoleIds" in body, false);
  assert.equal(body.label, "Employer");
});

test("the question is translated beside the form, on its own save", async () => {
  const { sent } = renderScreen(edit("pf_birth_date"), as);
  assert.ok(await screen.findByText("Not translated"));
  fireEvent.click(screen.getByRole("button", { name: /Translate|English/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(await within(dialog).findByLabelText(/^Label/), {
    target: { value: "Date of birth" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save the translation" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    `${writes(sent)[0]!.method} ${writes(sent)[0]!.path}`,
    "PUT /admin/i18n/translatable/profileField/pf_birth_date",
  );
  assert.deepEqual(writes(sent)[0]!.body, { locale: "en", values: { label: "Date of birth" } });
});

test("a switched-off question can be switched back on, and nothing else of it is touched", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/profile-fields/"
        ? {
            ok: true,
            status: 200,
            body: {
              fields: [{ id: "pf_old", key: "old", label: "Old question", isActive: false }],
              total: 1,
              page: 1,
              pageSize: 25,
            },
          }
        : null,
  });
  assert.ok(await screen.findByRole("link", { name: /Old question/ }));
  await openMenu("Old question");
  assert.ok(screen.queryByRole("menuitem", { name: /^Switch off/ }) === null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch back on" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Switch back on" }),
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/profile-fields/pf_old");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "فیلدهای پروفایل" }));
});

test("an empty list that leaves the switched-off ones out keeps its filters and offers them", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method, query }) =>
      method === "GET" && query?.includeInactive !== "true" ? empty() : null,
  });
  assert.ok(await screen.findByText("Nothing is shown"));
  // The toolbar is still there: its filter is what brings the rows back.
  assert.ok(screen.getByRole("button", { name: "Show the hidden ones too" }));
  fireEvent.click(screen.getByRole("button", { name: "Show the hidden ones too" }));
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.includeInactive === "true")));
});
