/** Roles: what each page does with the server's answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { read, scopesOf, write } from "../../src/screens/roles/capabilities.ts";
import { RolesScreen } from "../../src/screens/roles/RolesScreen.tsx";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (ui: React.ReactElement, options: ScreenOptions = {}) =>
  renderScreen(ui, { permissions: ["roles.*"], ...options });
const at = (id: string) => ({ id: `role_${id}` });
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

test("a capability is read into its key and its reach, and written back the same", () => {
  for (const one of ["content:manage", "content:manage@own", "content:manage@all_orgs"]) {
    const { key, scope } = read(one);
    assert.equal(key, "content:manage");
    assert.equal(write(key, scope), one);
  }
  assert.equal(scopesOf(["media:read@own"]).get("media:read"), "own");
});

test("the list names every role, and leads to each", async () => {
  show(<RolesScreen view="list" />);
  const link = await screen.findByRole("link", { name: /^Content editor/ });
  assert.equal(link.getAttribute("href"), "/people/roles/role_content_editor");
  assert.equal(within(screen.getByRole("table")).getAllByText("Custom").length, 3);
});

test("a refused list is refused", async () => {
  show(<RolesScreen view="list" />, { answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New role" }) === null);
});

test("a role's page says how far each capability reaches", async () => {
  show(<RolesScreen view="detail" params={at("content_editor")} />);
  const row = await screen.findByRole("row", { name: /Manage content/ });
  assert.ok(within(row).getByText("Own rows only"));
  // The key reads left to right in either language, and is held to the start of its cell.
  const key = within(row).getByText("content:manage");
  assert.equal(key.getAttribute("dir"), "ltr");
  assert.ok(key.className.includes("self-start"));
  assert.ok(screen.getAllByRole("link", { name: "Change capabilities" }).length > 0);
});

test("a system role says what of it can change, and its capabilities are not offered", async () => {
  show(<RolesScreen view="detail" params={at("support")} />);
  assert.ok(await screen.findByText("Only this role’s name and description change"));
  assert.ok(screen.queryByRole("link", { name: "Change capabilities" }) === null);
});

test("a new role leads to what it may do", async () => {
  const { pushed } = show(<RolesScreen view="form" />);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Coupons" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "coupon_team" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/roles/role_coupon_team/capabilities"]));
});

test("the server's complaint about a field is said on it", async () => {
  show(<RolesScreen view="form" />, {
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 422,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                message: "Invalid.",
                details: { fields: { level: "Must be below your own." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Coupons" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "coupon_team" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Must be below your own."));
});

test("saving capabilities sends the whole set, untouched ones as they were", async () => {
  const { sent, pushed } = show(<RolesScreen view="grants" params={at("content_editor")} />);
  const media = await screen.findByRole("radiogroup", { name: /Manage media/ });
  fireEvent.click(within(media).getByRole("radio", { name: "This organisation" }));
  const menus = screen.getByRole("radiogroup", { name: /Menus/ });
  fireEvent.click(within(menus).getByRole("radio", { name: "None" }));
  fireEvent.click(screen.getByRole("button", { name: "Save capabilities" }));
  await waitFor(() => assert.deepEqual(pushed, ["/people/roles/role_content_editor"]));
  const [saved] = writes(sent);
  assert.equal(
    `${saved!.method} ${saved!.path}`,
    "PUT /admin/roles/role_content_editor/capabilities",
  );
  assert.deepEqual(saved!.body, {
    capabilities: ["content:manage@own", "media:manage"],
    version: "2026-12-01T09:00:00.000Z",
  });
});

test("a set the server refuses stays on the page, with its reason", async () => {
  const { pushed } = show(<RolesScreen view="grants" params={at("content_editor")} />);
  const instance = await screen.findByRole("radiogroup", { name: /Manage the instance/ });
  fireEvent.click(within(instance).getByRole("radio", { name: "This organisation" }));
  fireEvent.click(screen.getByRole("button", { name: "Save capabilities" }));
  assert.ok(await screen.findByText("You cannot grant a capability you do not hold."));
  assert.deepEqual(pushed, []);
  const chosen = within(instance).getByRole("radio", { name: "This organisation" });
  assert.equal(chosen.getAttribute("aria-checked"), "true");
});

test("a role a module left behind keeps its capability", async () => {
  const { sent } = show(<RolesScreen view="grants" params={at("content_editor")} />, {
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/roles/capabilities"
        ? { ok: true, status: 200, body: { capabilities: [] } }
        : null,
  });
  const menus = await screen.findByRole("radiogroup", { name: /menus:manage/ });
  assert.ok(screen.getByText("Not on this instance’s list"));
  fireEvent.click(within(menus).getByRole("radio", { name: "All organisations" }));
  fireEvent.click(screen.getByRole("button", { name: "Save capabilities" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    capabilities: ["content:manage@own", "menus:manage@all_orgs"],
    version: "2026-12-01T09:00:00.000Z",
  });
});

const openDelete = async (id: string) => {
  const view = show(<RolesScreen view="detail" params={at(id)} />, {
    capabilities: ["orders:manage"],
  });
  await screen.findByRole("heading", { level: 1 });
  const menu = await screen.findByRole("button", { name: /more|actions/i });
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete role" }));
  return { ...view, dialog: await screen.findByRole("alertdialog") };
};

test("a role nobody holds is deleted at once", async () => {
  const { sent, pushed, dialog } = await openDelete("stock_trainee");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete role" }));
  await waitFor(() => assert.deepEqual(pushed, ["/people/roles"]));
  assert.equal(writes(sent)[0]!.query, undefined);
});

test("a role people hold asks where they go, and for its key", async () => {
  const { sent, dialog } = await openDelete("content_editor");
  const go = within(dialog).getByRole("button", { name: "Move and delete" });
  assert.equal((go as HTMLButtonElement).disabled, true);
  await within(dialog).findByRole("option", { name: "Support" });
  assert.ok(within(dialog).queryByRole("option", { name: "Content editor" }) === null);
  // It carries what this operator does not hold, so they cannot give it.
  assert.equal(within(dialog).queryByRole("option", { name: "Super admin" }), null);
  fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "role_support" } });
  assert.equal((go as HTMLButtonElement).disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "content_editor" } });
  fireEvent.click(go);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.query, { reassignTo: "role_support" });
});

test("why they cannot is asked and answered in the dialog", async () => {
  const { sent } = show(<RolesScreen view="list" />);
  fireEvent.click(await screen.findByRole("button", { name: "Why can’t they?" }));
  const dialog = await screen.findByRole("dialog");
  // Nobody to choose from: this operator may not list people or organisations.
  assert.ok(within(dialog).queryByRole("combobox") === null);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "entries.publish" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Explain" }));
  assert.ok(await within(dialog).findByText("No role they hold covers it."));
  const asked = sent.find(({ path }) => path === "/admin/permissions/explain");
  assert.deepEqual(asked!.query, { permission: "entries.publish" });
});

test("the comparison puts every role beside every capability", async () => {
  show(<RolesScreen view="matrix" />);
  const [table] = await screen.findAllByRole("table");
  const row = within(table!).getByRole("row", { name: /Manage content/ });
  assert.ok(within(row).getByText("Own rows only"));
  assert.equal(within(table!).getAllByRole("columnheader").length, 7);
});

test("the permission catalogue opens on its groups", async () => {
  show(<RolesScreen view="catalog" />);
  assert.ok(await screen.findByRole("tree"));
  assert.ok(screen.getByText("Roles"));
  assert.ok(screen.getByText("Developer tools · Install tier only"));
});

test("an edit names the version its form opened on, and a newer one is read before it is gone over", async () => {
  let refused = false;
  const { sent } = show(<RolesScreen view="edit" params={at("content_editor")} />, {
    answer: ({ method }) => {
      if (method !== "PATCH" || refused) return null;
      refused = true;
      return {
        ok: false,
        status: 409,
        body: {
          error: {
            code: "CONFLICT",
            key: "common.changed_since_read",
            message: "Somebody saved this after you opened it.",
          },
        },
      };
    },
  });
  const name = await screen.findByLabelText(/^Name/);
  const was = (name as HTMLInputElement).value;
  fireEvent.change(name, { target: { value: "Mine" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Someone else saved this first"));
  assert.equal((writes(sent)[0]!.body as { version: string }).version, "2026-12-01T09:00:00.000Z");
  // What was typed stays until the operator asks for theirs.
  assert.equal((screen.getByLabelText(/^Name/) as HTMLInputElement).value, "Mine");
  const reads = () => sent.filter(({ method }) => method === "GET").length;
  const before = reads();
  fireEvent.click(screen.getByRole("button", { name: "See the new version" }));
  await waitFor(() =>
    assert.equal((screen.getByLabelText(/^Name/) as HTMLInputElement).value, was),
  );
  assert.ok(reads() > before, "the role is read again");
  assert.ok(screen.queryByText("Someone else saved this first") === null);
});

test("a role only invitations hold asks where they go once the server says so", async () => {
  const { sent, dialog } = await openDelete("night_shift");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete role" }));
  const next = await screen.findByText(/^2 people hold it or have an open invitation/);
  assert.ok(next);
  assert.ok(screen.getByRole("button", { name: "Move and delete" }));
  assert.equal(writes(sent).length, 1);
});

test("a system role is renamed, and its rank is neither asked nor sent", async () => {
  const { sent } = show(<RolesScreen view="edit" params={at("support")} />);
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  await waitFor(() => assert.equal(name.value, "Support"));
  assert.equal(screen.queryByLabelText(/^Level/), null);
  fireEvent.change(name, { target: { value: "Front desk" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(Object.keys(writes(sent)[0]!.body as object).sort(), [
    "description",
    "name",
    "version",
  ]);
});

test("a role made from another starts with its rank and what it may do", async () => {
  const { sent } = show(<RolesScreen view="form" params={{ from: "role_content_editor" }} />);
  const level = (await screen.findByLabelText(/^Level/)) as HTMLInputElement;
  await waitFor(() => assert.equal(level.value, "30"));
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Blog" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "blog_team" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { capabilities: string[] }).capabilities, [
    "content:manage@own",
    "menus:manage",
  ]);
});

test("a system role's capabilities are shown in the editor and cannot be changed", async () => {
  show(<RolesScreen view="grants" params={at("support")} />);
  const group = await screen.findByRole("radiogroup", { name: /Orders/ });
  for (const one of within(group).getAllByRole("radio")) {
    assert.equal((one as HTMLButtonElement).disabled, true);
  }
  assert.equal(screen.queryByRole("button", { name: /^Save/ }), null);
});

test("a role's history says which capabilities each change gave", async () => {
  show(<RolesScreen view="detail" params={at("content_editor")} />, {
    permissions: ["roles.*", "audit.list"],
    answer: ({ path }) =>
      path === "/admin/audit-logs/"
        ? {
            ok: true,
            status: 200,
            body: {
              logs: [
                {
                  id: "log_1",
                  action: "role.capabilities_change",
                  actionLabel: "Role capabilities changed",
                  actionLabelKey: null,
                  actor: {
                    id: "u1",
                    displayName: "Sara Mohammadi",
                    avatarUrl: null,
                    deleted: false,
                  },
                  createdAt: "2026-12-10T08:00:00.000Z",
                  targetType: "role",
                  targetId: "role_content_editor",
                  metadata: { granted: ["menus:manage"], revoked: [] },
                },
              ],
              total: 1,
              page: 1,
              pageSize: 50,
            },
          }
        : null,
  });
  const tab = await screen.findByRole("tab", { name: "History" });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  assert.ok(await screen.findByText("Sara Mohammadi: Role capabilities changed"));
  assert.ok(await screen.findByText(/^Granted: Menus/));
});
