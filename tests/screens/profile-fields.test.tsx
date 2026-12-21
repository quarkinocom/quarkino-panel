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

test("a field is made from the form, and the settings box is sent as an object", async () => {
  const { sent, pushed } = renderScreen(<ProfileFieldsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Shirt size" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "shirt_size" } });
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: "select" } });
  fireEvent.change(screen.getByLabelText(/^Configuration/), {
    target: { value: '{ "options": ["S", "M"] }' },
  });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/profile-fields"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "shirt_size",
    type: "select",
    label: "Shirt size",
    config: { options: ["S", "M"] },
    surfaces: [],
    involvedRoleIds: [],
    isRequired: false,
    requiredRoleIds: [],
    isUnique: false,
    isSearchable: false,
  });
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

test("a question is deleted for good, after it is asked", async () => {
  const { sent } = renderScreen(list, as);
  await openMenu("National ID");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete for good" }));
  await waitFor(() =>
    assert.deepEqual(
      writes(sent).map(({ method, path }) => `${method} ${path}`),
      ["DELETE /admin/profile-fields/pf_national_id"],
    ),
  );
});

test("one that has answers is refused, and the dialog says so", async () => {
  renderScreen(list, as);
  await openMenu("Company name");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete for good" }));
  assert.ok(await within(dialog).findByText("People have answered it."));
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
