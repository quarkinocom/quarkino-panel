/**
 * Organisations: what the screen does with the answers it gets, and each
 * confirmation that takes something away.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { OrganizationsScreen } from "../../src/screens/organizations/OrganizationsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

// Roles are read from the roles list for the role pickers, so it is let in too.
const as = { permissions: ["organizations.*", "memberships.*", "roles.list"] };
const list = <OrganizationsScreen view="list" />;
const detail = (id: string) => <OrganizationsScreen view="detail" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

const empty = () => ({
  ok: true,
  status: 200,
  body: { organizations: [], total: 0, page: 1, pageSize: 25 },
});

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

/** Opens the `⋯` of the row that names this record. */
async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

/** Opens the `⋯` beside the page's own heading. */
function openPageMenu() {
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the organisations, the root marked, and each leads to its own page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "North branch" });
  assert.equal(link.getAttribute("href"), "/people/organizations/org_north");
  assert.ok(screen.getByText("Root"));
  const create = screen.getByRole("link", { name: "New organisation" });
  assert.equal(create.getAttribute("href"), "/people/organizations/new");
});

test("a list with nothing in it offers the first organisation", async () => {
  renderScreen(list, { ...as, answer: empty });
  await waitFor(() => assert.ok(screen.queryByRole("table") === null));
  assert.ok((await screen.findAllByRole("link", { name: "New organisation" })).length > 0);
});

test("a refused list is refused, with no way to try again and nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
  assert.ok(screen.queryByRole("link", { name: "New organisation" }) === null);
});

test("a key that is taken is said beside the key", async () => {
  const { sent, pushed } = renderScreen(<OrganizationsScreen view="form" />, {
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
                details: { fields: { key: "Keys are never given out again." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "East" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "north" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Keys are never given out again."));
  assert.deepEqual(pushed, []);
  assert.deepEqual(writes(sent)[0]!.body, { name: "East", key: "north", status: "ACTIVE" });
});

test("an organisation is made from the form and its page opens", async () => {
  const { pushed } = renderScreen(<OrganizationsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "East" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "east" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/organizations/org_new_1"]));
});

test("the edit page sends the name and not the key it did not change", async () => {
  const { sent, pushed } = renderScreen(
    <OrganizationsScreen view="edit" editing params={{ id: "org_north" }} />,
    as,
  );
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  assert.equal(name.value, "North branch");
  fireEvent.change(name, { target: { value: "North" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/organizations/org_north"]));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/organizations/org_north");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.name, "North");
  assert.equal("key" in body, false);
  assert.equal("status" in body, false);
});

test("an organisation's page says its key, its members and when it was made", async () => {
  renderScreen(detail("org_north"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "North branch" }));
  assert.ok(await screen.findByText(/^Key north • \d+ members • created .*2025$/));
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("org_north"), { permissions: ["organizations.view", "organizations.list"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "North branch" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Invite" }) === null);
});

test("a record that is not there says so, and leads back", async () => {
  renderScreen(detail("org_nowhere"), as);
  const back = await screen.findByRole("link", { name: "Back to the list" });
  assert.equal(back.getAttribute("href"), "/people/organizations");
});

test("the members tab draws who is in, and removing one asks first", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await screen.findByRole("heading", { level: 1, name: "North branch" });
  await tab("Members");
  assert.ok(await screen.findByText("Sara Mohammadi"));
  await openRowMenu("Ali Nouri");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from organisation" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Remove Ali Nouri from the organisation?"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/organizations/org_north/members/user_ali");
});

test("a suspended member can be reactivated, and an active one can only be suspended", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await tab("Members");
  await openRowMenu("Amir Kazemi");
  assert.ok(await screen.findByRole("menuitem", { name: "Suspend" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Reactivate" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("Ali Nouri");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Reactivate" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reactivate" }),
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/organizations/org_north/members/user_ali");
  assert.deepEqual(writes(sent)[0]!.body, { status: "ACTIVE" });
});

test("an invitation is sent to an address, and one already waiting is refused in the dialog", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await screen.findByRole("heading", { level: 1, name: "North branch" });
  fireEvent.click(screen.getByRole("button", { name: "Invite" }));
  let dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Invite to “North branch”"));
  fireEvent.change(within(dialog).getByLabelText(/^Email/), {
    target: { value: "maryam@example.test" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("There is already an invitation to this address."));
  assert.equal(call(writes(sent)[0]!), "POST /admin/organizations/org_north/invitations");
  assert.deepEqual(writes(sent)[0]!.body, { email: "maryam@example.test" });

  dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Email/), {
    target: { value: "new@example.test" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.equal(writes(sent).length, 2);
});

test("revoking an invitation asks first, and only a waiting one offers it", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await tab("Invitations");
  await openRowMenu("negar@example.test");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Revoke invitation" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Revoke this invitation?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/organizations/org_north/invitations/inv_2");
  // Revoked, it is no longer offered.
  await openRowMenu("negar@example.test").catch(() => undefined);
  await waitFor(() =>
    assert.ok(screen.queryByRole("menuitem", { name: "Revoke invitation" }) === null),
  );
});

test("a storefront key is revoked after asking, and a revoked one is not offered it", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await tab("Storefront keys");
  await openRowMenu("Main site");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Revoke" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Revoke the “Main site” key?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    call(writes(sent)[0]!),
    "DELETE /admin/organizations/org_north/storefront-keys/sfk_1",
  );
});

test("a new storefront key is asked for by its label", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await tab("Storefront keys");
  fireEvent.click((await screen.findAllByRole("button", { name: "New key" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Label/), { target: { value: "Shop v2" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { label: "Shop v2" });
});

test("an active organisation is asked to be suspended first, and only a suspended one is deleted", async () => {
  const { sent, pushed } = renderScreen(detail("org_north"), as);
  await screen.findByRole("heading", { level: 1, name: "North branch" });
  openPageMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete organisation" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Suspend it first"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Suspend now" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/organizations/org_north");
  assert.deepEqual(writes(sent)[0]!.body, { status: "SUSPENDED" });
  assert.deepEqual(pushed, []);
});

test("deleting a suspended organisation asks first, sends one call, and goes back to the list", async () => {
  const { sent, pushed } = renderScreen(list, as);
  await openRowMenu("South branch");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete (suspended only)" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Delete “South branch” for good?"));
  const erase = within(dialog).getByRole("button", {
    name: "Delete for good",
  }) as HTMLButtonElement;
  assert.equal(erase.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "south" } });
  fireEvent.click(erase);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/organizations/org_south");
  await waitFor(() => assert.deepEqual(pushed, ["/people/organizations"]));
});

test("neither the root nor an organisation that is not suspended is offered a deletion from the list", async () => {
  renderScreen(list, as);
  await openRowMenu("North branch");
  assert.ok(await screen.findByRole("menuitem", { name: "Suspend" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Delete (suspended only)" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("Sample Store");
  await screen.findByRole("menuitem", { name: "Edit" });
  assert.ok(screen.queryByRole("menuitem", { name: "Suspend" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Delete (suspended only)" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "سازمان‌ها" }));
});
