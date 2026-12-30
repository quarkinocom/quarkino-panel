/** Users: what each page does with the server's answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { nameOf } from "../../src/screens/users/users.ts";
import { UsersScreen } from "../../src/screens/users/UsersScreen.tsx";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (ui: React.ReactElement, options: ScreenOptions = {}) =>
  renderScreen(ui, {
    permissions: ["users.*", "users.*.*", "user_merges.*", "roles.*"],
    ...options,
  });
const negar = { id: "usr_negar" };
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

/** Opens the page's own menu and chooses an entry. */
const choose = async (entry: string, id = negar.id) => {
  const view = show(<UsersScreen view="detail" params={{ id }} />);
  await screen.findByRole("heading", { level: 1 });
  fireEvent.keyDown(await screen.findByRole("button", { name: /more|actions/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
  return view;
};

test("somebody is called by the first thing they gave", () => {
  assert.equal(nameOf({ firstName: "Negar", lastName: null }), "Negar");
  assert.equal(nameOf({ email: "a@example.com", phone: "+98" }), "a@example.com");
  assert.equal(nameOf({}), "");
});

test("the list names people, leads to each, and flags an unverified email", async () => {
  show(<UsersScreen view="list" />);
  const link = await screen.findByRole("link", { name: "Negar Rezaei" });
  assert.equal(link.getAttribute("href"), "/people/users/usr_negar");
  const maryam = screen.getByRole("row", { name: /Maryam Hosseini/ });
  assert.ok(within(maryam).getByText("Email not verified"));
  // An email is read as words, as the board draws it; ids and keys are code.
  const email = within(screen.getByRole("row", { name: /Negar Rezaei/ })).getByText(
    "negar@example.com",
  );
  assert.equal(email.closest(".font-mono"), null);
  assert.equal(email.getAttribute("dir"), "auto");
});

test("a refused list is refused", async () => {
  show(<UsersScreen view="list" />, { answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("no support visit is offered: its session cannot reach the panel", async () => {
  show(<UsersScreen view="detail" params={negar} />, {
    permissions: ["users.*", "impersonation.*"],
  });
  await screen.findByRole("heading", { level: 1, name: "Negar Rezaei" });
  assert.ok(screen.queryByRole("button", { name: /impersonate/i }) === null);
});

test("a new person is sent as the server wants them", async () => {
  const { sent, pushed } = show(<UsersScreen view="form" />);
  const type = (name: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  await screen.findByLabelText(/^First name/);
  type(/^First name/, "Ali");
  type(/^Last name/, "Nouri");
  type(/^Email/, "ali@example.com");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/people/users/usr_new"]));
  assert.deepEqual(writes(sent), [
    {
      call: "POST /admin/users/",
      body: {
        firstName: "Ali",
        lastName: "Nouri",
        email: "ali@example.com",
        phone: null,
        marketingConsent: false,
      },
    },
  ]);
});

test("an address somebody else has is said on the email field", async () => {
  show(<UsersScreen view="form" />, {
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "account.email_in_use",
                message: "This email address is already in use.",
              },
            },
          }
        : null,
  });
  const type = (name: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  await screen.findByLabelText(/^First name/);
  type(/^First name/, "Ali");
  type(/^Last name/, "Nouri");
  type(/^Email/, "taken@example.com");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Email/).getAttribute("aria-invalid"), "true"),
  );
  assert.ok(screen.getByText("This email address is already in use."));
});

test("an edit shows the email and does not send it", async () => {
  const { sent } = show(<UsersScreen view="edit" params={negar} />);
  await screen.findByDisplayValue("negar@example.com");
  fireEvent.change(screen.getByLabelText(/^First name/), { target: { value: "Negin" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "PATCH /admin/users/usr_negar",
    body: {
      firstName: "Negin",
      lastName: "Rezaei",
      phone: "+989120000000",
      marketingConsent: true,
    },
  });
});

test("making an admin needs a password", async () => {
  const { sent } = await choose("Make admin");
  const dialog = await screen.findByRole("alertdialog");
  const go = within(dialog).getByRole("button", { name: "Make admin" }) as HTMLButtonElement;
  assert.equal(go.disabled, true);
  fireEvent.change(within(dialog).getByLabelText(/^First password/), {
    target: { value: "long enough" },
  });
  fireEvent.click(go);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "PATCH /admin/users/usr_negar/role",
    body: { role: "ADMIN", password: "long enough" },
  });
});

test("erasing somebody asks for the word, then leaves their page", async () => {
  const { sent, pushed } = await choose("Delete and erase");
  const dialog = await screen.findByRole("alertdialog");
  const go = within(dialog).getByRole("button", { name: "Delete forever" }) as HTMLButtonElement;
  assert.equal(go.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "DELETE" } });
  fireEvent.click(go);
  await waitFor(() => assert.deepEqual(pushed, ["/people/users"]));
  assert.equal(writes(sent)[0]!.call, "DELETE /admin/users/usr_negar");
});

test("only a disabled account can be reactivated", async () => {
  const { sent } = await choose("Reactivate", "usr_reza");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Reactivate" }));
  await waitFor(() => assert.equal(writes(sent)[0]?.call, "POST /admin/users/usr_reza/activate"));
});

test("one role is given an end date, and only that one", async () => {
  const { sent } = show(<UsersScreen view="detail" params={negar} />);
  fireEvent.click(await screen.findByRole("button", { name: "End date of Support" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.call, "PATCH /admin/users/usr_negar/roles/role_support");
});

test("an address is deleted by name", async () => {
  const { sent } = show(<UsersScreen view="detail" params={negar} />);
  await screen.findByRole("heading", { level: 1, name: "Negar Rezaei" });
  const tab = screen.getByRole("tab", { name: "Addresses" });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  fireEvent.click(await screen.findByRole("button", { name: "Delete the Work address" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Delete the “Work” address?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    assert.equal(writes(sent)[0]?.call, "DELETE /admin/users/usr_negar/addresses/adr_2"),
  );
});

test("an erased person's request still has a row", async () => {
  show(<UsersScreen view="privacy" />);
  const row = await screen.findByRole("row", { name: /Erased person/ });
  assert.ok(within(row).getByText("Overdue"));
});

test("the export asks for what the list shows, and is saved under the server's name", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const { sent } = show(<UsersScreen view="list" />, { search: "?f.role=ADMIN&q=neg" });
  fireEvent.click(await screen.findByRole("button", { name: "Export CSV" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Download the file" }));
  await waitFor(() => assert.deepEqual(saved, ["users.csv"]));
  const asked = sent.find(({ path }) => path === "/admin/users/export");
  assert.deepEqual(asked?.query, { q: "neg", role: "ADMIN" });
});

test("the list and its export ask for the days a person joined between", async (t) => {
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", () => undefined);
  const { sent } = show(<UsersScreen view="list" />, { search: "from=2026-11-01&to=2026-11-30" });
  assert.ok((await screen.findAllByRole("button", { name: /Joined/ })).length > 0);
  const listed = sent.find(({ method, path }) => method === "GET" && path === "/admin/users/");
  assert.equal(listed?.query?.createdFrom, "2026-11-01");
  fireEvent.click(await screen.findByRole("button", { name: "Export CSV" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Download the file" }));
  await waitFor(() => assert.ok(sent.some(({ path }) => path === "/admin/users/export")));
  const asked = sent.find(({ path }) => path === "/admin/users/export");
  assert.equal(asked?.query?.createdFrom, "2026-11-01");
  assert.equal(asked?.query?.createdTo, "2026-11-30");
});

test("a new person can be given the language they are written to in", async () => {
  const { sent } = show(<UsersScreen view="form" />);
  const type = (name: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  await screen.findByLabelText(/^First name/);
  type(/^First name/, "Ali");
  type(/^Last name/, "Nouri");
  type(/^Email/, "ali@example.com");
  await screen.findByRole("option", { name: "فارسی" });
  type(/^Language/, "fa");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { locale?: string }).locale, "fa");
});

test("a person's language is sent only when it is changed", async () => {
  const { sent } = show(<UsersScreen view="edit" params={negar} />);
  const language = (await screen.findByLabelText(/^Language/)) as HTMLSelectElement;
  const other = language.value === "en" ? "fa" : "en";
  fireEvent.change(language, { target: { value: other } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { preferredLocale?: string }).preferredLocale, other);
});

test("a role that may not read people is refused the list once, not its saved views too", async () => {
  const { sent } = renderScreen(<UsersScreen view="list" />, {
    permissions: ["cases.*"],
    answer: ({ path }) =>
      path.startsWith("/admin/users") || path.startsWith("/admin/saved-views")
        ? refusal(403, "FORBIDDEN")
        : null,
  });
  await waitFor(() => assert.ok(sent.some(({ path }) => path.startsWith("/admin/users"))));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/saved-views")),
    [],
  );
});

test("a Persian reader erases somebody with the Persian word, and the Latin one still works", async () => {
  for (const word of ["حذف", "DELETE"]) {
    const view = show(<UsersScreen view="detail" params={negar} />, { locale: "fa" });
    await screen.findByRole("heading", { level: 1 });
    fireEvent.keyDown(await screen.findByRole("button", { name: /کنش|more|actions/i }), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("menuitem", { name: "حذف و پاک کردن داده" }));
    const dialog = await screen.findByRole("alertdialog");
    const go = within(dialog).getByRole("button", { name: "حذف برای همیشه" }) as HTMLButtonElement;
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: word } });
    assert.equal(go.disabled, false, word);
    view.unmount();
  }
});

test("the list says the day somebody joined, not how long ago", async () => {
  show(<UsersScreen view="list" />);
  const row = await screen.findByRole("row", { name: /Negar/ });
  // The last sign-in stays relative; the day joined is a date with its year.
  assert.match(row.textContent ?? "", /[A-Z][a-z]{2} \d{1,2}, 20\d\d/);
});

test("a person's page lists their latest orders, and leads to the rest", async () => {
  const { sent } = show(<UsersScreen view="detail" params={negar} />, {
    permissions: ["users.*", "roles.*", "orders.list"],
  });
  assert.ok((await screen.findAllByText("Recent orders")).length > 0);
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ method, path, query }) =>
          method === "GET" && /^\/admin\/orders\/?$/.test(path) && query?.ownerId === "usr_negar",
      ),
    ),
  );
  const all = await screen.findByRole("link", { name: "All in Orders" });
  assert.match(all.getAttribute("href") ?? "", /^\/commerce\/orders\?q=negar%40example\.com/);
});

test("a person's page names the customer groups they are in, each leading to its own", async () => {
  show(<UsersScreen view="detail" params={negar} />);
  // The commerce fixture's answer: the same one its customer page reads.
  const group = await screen.findByRole("link", { name: "Wholesale" });
  assert.equal(group.getAttribute("href"), "/commerce/customer-groups/grp_wholesale");
  const gold = screen.getByRole("link", { name: "Gold members" });
  assert.equal(gold.getAttribute("href"), "/commerce/customer-groups/grp_gold");
});

test("a person in no customer group is said to be in none", async () => {
  show(<UsersScreen view="detail" params={{ id: "usr_reza" }} />);
  assert.ok(await screen.findByText("In no customer group"));
});

test("a customer with no role of the panel's holds the default one, and an admin says none", async () => {
  const first = show(<UsersScreen view="detail" params={{ id: "usr_reza" }} />);
  assert.ok(await screen.findByText("Default role"));
  first.unmount();
  show(<UsersScreen view="detail" params={{ id: "usr_amir" }} />);
  assert.ok(await screen.findByText("No role"));
  assert.equal(screen.queryByText("Default role"), null);
});

test("a person's subtitle keeps the page's direction, so their address comes first in Persian", async () => {
  show(<UsersScreen view="detail" params={{ id: "usr_reza" }} />, { locale: "fa" });
  const line = await screen.findByText((text, node) =>
    Boolean(node?.tagName === "SPAN" && text.includes("reza@example.com") && text.includes("•")),
  );
  assert.equal(line.getAttribute("dir"), null);
  assert.equal(line.closest("[dir='auto'], [dir='ltr']"), null);
  assert.ok(line.textContent!.indexOf("reza@example.com") < line.textContent!.indexOf("•"));
});

const refusedWith = (status: number, key: string, message: string, details = {}) => ({
  ok: false as const,
  status,
  body: { error: { code: "CONFLICT", key, message, details } },
});

test("what somebody spent and what their wallets hold are a line for each currency", async () => {
  show(<UsersScreen view="detail" params={negar} />);
  assert.ok(await screen.findByText("12,400,000 Toman"));
  assert.ok(screen.getByText("€86.00"));
  assert.ok(screen.getByText("€20.00"));
  assert.ok(screen.getByText("640,000 Toman went back"));
});

test("a person the modules say nothing of has no figures", async () => {
  show(<UsersScreen view="detail" params={{ id: "usr_amir" }} />);
  await screen.findByRole("heading", { level: 1, name: "Amir Kazemi" });
  await waitFor(() => assert.equal(screen.queryByText("Total spent"), null));
});

test("a new number waits beside the old one, and says until when", async () => {
  show(<UsersScreen view="detail" params={negar} />);
  assert.ok(await screen.findByText(/\+989120000009/));
  assert.ok(screen.getByText(/the old number stands until then/));
});

test("an account that was merged leads to the one that took its place", async () => {
  show(<UsersScreen view="detail" params={{ id: "usr_merged" }} />);
  const link = await screen.findByRole("link", { name: "Open the surviving account" });
  assert.equal(link.getAttribute("href"), "/people/users/usr_negar");
});

test("the last administrator of an organisation is not taken away, and it says of which", async () => {
  show(<UsersScreen view="detail" params={negar} />, {
    permissions: ["users.*", "roles.*", "organizations.*", "memberships.*", "organizations.*.*"],
    answer: ({ path }) =>
      path.endsWith("/deactivate")
        ? refusedWith(
            409,
            "organization.would_leave_no_administrator",
            "This would leave the organization with no administrator.",
            { organizations: [{ id: "org_1", key: "north", name: "North branch" }], total: 3 },
          )
        : null,
  });
  await screen.findByRole("heading", { level: 1 });
  fireEvent.keyDown(await screen.findByRole("button", { name: /more|actions/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate" }));
  const ask = await screen.findByRole("alertdialog");
  assert.match(ask.textContent!, /comments and reviews also leave/);
  fireEvent.click(within(ask).getByRole("button", { name: "Deactivate" }));
  const link = await screen.findByRole("link", { name: "Members of North branch" });
  assert.equal(link.getAttribute("href"), "/people/organizations/org_1");
  assert.ok(screen.getByText("and 2 more"));
});

test("a merge shows what would move before it is sent for good", async () => {
  const { sent } = await choose("Merge another account into this one");
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("combobox", { name: /^The account to merge in/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "maryam" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Maryam/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Same person" } });
  fireEvent.submit(dialog.querySelector("form")!);
  const ask = await screen.findByRole("alertdialog");
  assert.ok(within(ask).getByText("2 orders"));
  assert.ok(within(ask).getByText("1 address"));
  assert.ok(within(ask).getByText("Other: 4 records"));
  const body = { fromUserId: "usr_maryam", reason: "Same person" };
  assert.deepEqual(writes(sent), [
    { call: "POST /admin/users/usr_negar/absorb", body: { ...body, dryRun: true } },
  ]);
  fireEvent.click(within(ask).getByRole("button", { name: "Merge" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, body);
});

test("a lost phone is replaced with how the caller was verified", async () => {
  const { sent } = await choose("Replace a lost phone");
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^New number/), {
    target: { value: "+989120000010" },
  });
  fireEvent.change(within(dialog).getByLabelText(/^How did you verify/), {
    target: { value: "Called back" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/users/usr_negar/phone-override",
    body: { phone: "+989120000010", reason: "Called back" },
  });
});

test("a second step that was not there is said so, and not called removed", async () => {
  await choose("Remove a lost second step");
  const ask = await screen.findByRole("alertdialog");
  fireEvent.click(within(ask).getByRole("button", { name: "Remove" }));
  assert.ok((await screen.findAllByText("There was nothing to remove")).length > 0);
});

test("only the roles whose every capability is held are offered, beside those already given", async () => {
  show(<UsersScreen view="detail" params={negar} />, { capabilities: ["content:manage"] });
  fireEvent.click(await screen.findByRole("button", { name: "Change roles" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByLabelText(/Support/));
  assert.equal(within(dialog).queryByLabelText(/Super/), null);
});

test("a role at or above the operator's own rank is not offered", async () => {
  show(<UsersScreen view="detail" params={negar} />, {
    capabilities: ["*"],
    answer: ({ path }) =>
      path === "/admin/me"
        ? { ok: true, status: 200, body: { id: "usr_me", role: "ADMIN", level: 40 } }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Change roles" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByLabelText(/Content editor/));
  await waitFor(() => assert.equal(within(dialog).queryByLabelText(/Super/), null));
});

test("an address says its second phone, and its point only as a way to a map", async () => {
  show(<UsersScreen view="detail" params={negar} />);
  const tab = await screen.findByRole("tab", { name: "Addresses" });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
  assert.ok(await screen.findByText(/second phone \+982100000000/));
  const map = screen.getByRole("link", { name: "Show Home on the map" });
  assert.match(map.getAttribute("href")!, /mlat=35\.7/);
  assert.equal(screen.queryByText(/35\.7/), null);
  assert.equal(screen.queryByRole("link", { name: "Show Work on the map" }), null);
});
