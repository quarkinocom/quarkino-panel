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

const empty = ({ path }: RequestSpec) =>
  path === "/admin/organizations"
    ? {
        ok: true as const,
        status: 200,
        body: { organizations: [], total: 0, page: 1, pageSize: 25 },
      }
    : null;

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
  // The roles are read first: with none to give, the dialog is another one.
  fireEvent.change(await screen.findByLabelText(/^Email/), {
    target: { value: "maryam@example.test" },
  });
  dialog = screen.getByRole("dialog");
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

test("an active organisation is suspended from its page, and has no deletion to offer", async () => {
  const { sent } = renderScreen(detail("org_north"), as);
  await screen.findByRole("heading", { level: 1, name: "North branch" });
  openPageMenu();
  const suspend = await screen.findByRole("menuitem", { name: "Suspend" });
  assert.equal(screen.queryByRole("menuitem", { name: "Delete" }), null);
  fireEvent.click(suspend);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "SUSPENDED" });
});

test("deleting a suspended organisation asks first, sends one call, and goes back to the list", async () => {
  const { sent, pushed } = renderScreen(list, as);
  await openRowMenu("South branch");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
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
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("Sample Store");
  await screen.findByRole("menuitem", { name: "Edit" });
  assert.ok(screen.queryByRole("menuitem", { name: "Suspend" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Delete" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "سازمان‌ها" }));
});

/** Where the operator acts, for whoever is not the instance's own. */
const acting =
  (organization: object, level = 60) =>
  ({ path }: RequestSpec) =>
    path === "/admin/me"
      ? { ok: true as const, status: 200, body: { id: "usr_1", level, organization } }
      : null;
const teams = { permissions: [...as.permissions, "departments.*"] };

test("an organisation's own administrator reads its key and its status, and changes neither", async () => {
  const { sent } = renderScreen(<OrganizationsScreen view="edit" params={{ id: "org_north" }} />, {
    ...as,
    answer: acting({ id: "org_north", isRoot: false }),
  });
  assert.ok(await screen.findByText("Key and status belong to the platform administrator"));
  const name = await screen.findByLabelText(/^Name/);
  assert.equal(screen.queryByLabelText(/^Key/), null);
  fireEvent.change(name, { target: { value: "North" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.name, "North");
  assert.ok(!("key" in body) && !("status" in body));
});

test("a member of the operator's own rank or above is only read", async () => {
  renderScreen(detail("org_north"), {
    ...as,
    answer: (spec) =>
      spec.path === "/admin/roles"
        ? {
            ok: true,
            status: 200,
            body: {
              roles: [
                { id: "role_support", key: "support", level: 40, capabilities: ["orders:view"] },
                { id: "role_content_editor", key: "content_editor", level: 60, capabilities: [] },
              ],
              total: 2,
              page: 1,
              pageSize: 100,
            },
          }
        : acting({ id: "org_north", isRoot: false })(spec),
  });
  await tab("Members");
  await openRowMenu("Amir Kazemi");
  assert.ok(await screen.findByRole("menuitem", { name: "Change role" }));
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await openRowMenu("Sara Mohammadi");
  assert.ok(await screen.findByRole("menuitem", { name: /person’s page/ }));
  assert.equal(screen.queryByRole("menuitem", { name: "Change role" }), null);
});

test("with no role to give, an invitation goes without one and says so", async () => {
  const { sent } = renderScreen(detail("org_north"), {
    ...as,
    answer: ({ path }) =>
      path.endsWith("/assignable-roles")
        ? { ok: true, status: 200, body: { roles: [], total: 0, page: 1, pageSize: 100 } }
        : null,
  });
  await screen.findByRole("heading", { level: 1, name: "North branch" });
  fireEvent.click(screen.getByRole("button", { name: "Invite" }));
  fireEvent.change(await screen.findByLabelText(/^Email/), {
    target: { value: "new@example.test" },
  });
  const dialog = screen.getByRole("dialog");
  assert.ok(within(dialog).getByText(/^There is no role you may give/));
  assert.equal(within(dialog).queryByRole("combobox"), null);
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { email: "new@example.test" });
});

test("another organisation's teams are not listed, and are never taken for its own", async () => {
  const { sent } = renderScreen(detail("org_south"), {
    ...teams,
    answer: acting({ id: "org_north", isRoot: true }),
  });
  await tab("Teams");
  assert.ok(await screen.findByText(/^Teams are listed only for the organisation/));
  assert.ok(!sent.some(({ path }) => path.startsWith("/admin/departments")));
});

test("a team with open conversations asks who takes them, in the same write", async () => {
  const { sent } = renderScreen(
    <OrganizationsScreen view="team" params={{ id: "org_north", teamId: "dep_support" }} />,
    teams,
  );
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Support" }));
  assert.ok(await screen.findByText("Not in force"));
  openPageMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate" }));
  const first = await screen.findByRole("alertdialog");
  fireEvent.click(within(first).getByRole("button", { name: "Deactivate" }));
  assert.ok(await screen.findByText(/^This department still holds 12 open/));
  const dialog = screen.getByRole("dialog");
  const other = within(dialog).getByRole<HTMLSelectElement>("combobox");
  // Neither the team itself nor one that is switched off.
  await waitFor(() =>
    assert.deepEqual(
      [...other.options].flatMap(({ value, text }) => (value ? [text] : [])),
      ["Accounts"],
    ),
  );
  fireEvent.change(other, { target: { value: "dep_accounts" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { isActive: false, reassignTo: "dep_accounts" });
});

test("a team that is still used is not deleted, and can be switched off instead", async () => {
  renderScreen(detail("org_north"), teams);
  await tab("Teams");
  await openRowMenu("Support");
  fireEvent.click(await screen.findByRole("menuitem", { name: /^Delete/ }));
  const first = await screen.findByRole("alertdialog");
  fireEvent.click(within(first).getByRole("button", { name: /^Delete/ }));
  assert.ok(await screen.findByText(/still used by 42 record/));
  fireEvent.click(screen.getByRole("button", { name: "Deactivate instead" }));
  assert.ok(await screen.findByText("Deactivate “Support”?"));
});

test("a team is made with the languages somebody wrote, and its page opens", async () => {
  const { sent, pushed } = renderScreen(
    <OrganizationsScreen view="teamForm" params={{ id: "org_north" }} />,
    teams,
  );
  await screen.findByLabelText(/^Key/);
  const names = screen.getAllByRole("textbox");
  fireEvent.change(names[0]!, { target: { value: "Returns" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "returns" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { name, ...rest } = writes(sent)[0]!.body as { name: Record<string, string> };
  assert.deepEqual(Object.values(name), ["Returns"]);
  assert.deepEqual(rest, { key: "returns", isActive: true });
  await waitFor(() =>
    assert.deepEqual(pushed, ["/people/organizations/org_north/teams/dep_returns"]),
  );
});
