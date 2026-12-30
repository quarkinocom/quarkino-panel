/**
 * Leads: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { SubmissionsScreen } from "../../src/screens/submissions/SubmissionsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["submissions.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list draws each lead and leads to its page", async () => {
  renderScreen(<SubmissionsScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: /^Sample Sender/ });
  assert.equal(link.getAttribute("href"), "/engagement/submissions/lead_new");
});

test("a refused list is refused", async () => {
  renderScreen(<SubmissionsScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
});

test("a lead shows each answer under the label the sender saw, and its replies", async () => {
  renderScreen(<SubmissionsScreen view="detail" params={{ id: "lead_new" }} />, as);
  assert.ok(await screen.findByText("Kind of request"));
  assert.ok(screen.getByText("Wholesale order"));
  assert.ok(screen.getAllByText("drawing.pdf").length > 0);
});

test("a reply is sent as typed and not before it is asked", async () => {
  const { sent } = renderScreen(
    <SubmissionsScreen view="detail" params={{ id: "lead_open" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Reply by email" }));
  const body = (await screen.findByRole("textbox", { name: /^Reply/ })) as HTMLTextAreaElement;
  fireEvent.change(body, { target: { value: "  Hello there  " } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/submissions/lead_open/replies");
  assert.deepEqual(made!.body, { body: "Hello there" });
});

test("the status is changed to the one picked", async () => {
  const { sent } = renderScreen(
    <SubmissionsScreen view="detail" params={{ id: "lead_open" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
  fireEvent.click(await screen.findByRole("radio", { name: /^Closed/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save status" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "PATCH /admin/submissions/lead_open/status");
  assert.deepEqual(made!.body, { status: "CLOSED" });
});

test("who may only view is offered no reply and no status change", async () => {
  renderScreen(<SubmissionsScreen view="detail" params={{ id: "lead_new" }} />, {
    permissions: ["submissions.view", "submissions.list"],
  });
  assert.ok(await screen.findByText("Kind of request"));
  assert.ok(screen.queryByRole("button", { name: "Reply by email" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Change status" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<SubmissionsScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "پیام‌های دریافتی" }));
});

test("the export asks for the form picked and is saved under the server's name", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  // The forms to pick from are read with their own permission.
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, {
    permissions: [...as.permissions, "forms.list"],
  });
  fireEvent.click(await screen.findByRole("button", { name: "Export a form’s leads" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("option", { name: "Request a quote" });
  fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "form_quote" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Build the file" }));
  await waitFor(() => assert.deepEqual(saved, ["leads.csv"]));
  assert.ok(sent.some(({ path }) => path === "/admin/forms/form_quote/submissions/export"));
});

test("the list is asked for a form by its slug", async () => {
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, {
    ...as,
    search: "?f.formSlug=contact",
  });
  await screen.findByRole("link", { name: /^Old Sender/ });
  // The tabs count their own rows beside it.
  const lists = sent.filter(({ path }) => path === "/admin/submissions/");
  assert.ok(lists.some(({ query }) => query?.formSlug === "contact"));
});

test("a lead sent while signed in leads to the sender's account", async () => {
  renderScreen(<SubmissionsScreen view="detail" params={{ id: "lead_open" }} />, {
    permissions: [...as.permissions, "users.view"],
  });
  const account = await screen.findByRole("link", { name: "Open the account" });
  assert.equal(account.getAttribute("href"), "/people/users/u_1");
});

test("a lead sent without an account, or to a role that may not read accounts, offers none", async () => {
  const first = renderScreen(<SubmissionsScreen view="detail" params={{ id: "lead_new" }} />, {
    permissions: [...as.permissions, "users.view"],
  });
  await screen.findByText("Sender");
  assert.equal(screen.queryByText("Open the account"), null);
  first.unmount();
  renderScreen(<SubmissionsScreen view="detail" params={{ id: "lead_open" }} />, as);
  await screen.findByText("Sender");
  assert.equal(screen.queryByText("Open the account"), null);
});

test("leads are set to a status many at once, the status asked for first and sent as params", async () => {
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /Sample Sender/ });
  fireEvent.click(within(row).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Set status" }));
  const dialog = await screen.findByRole("dialog");
  const status = within(dialog).getByLabelText(/^New status/) as HTMLSelectElement;
  assert.deepEqual(
    [...status.options].slice(1).map((option) => option.value),
    ["NEW", "IN_PROGRESS", "CLOSED", "ARCHIVED"],
  );
  fireEvent.change(status, { target: { value: "CLOSED" } });
  fireEvent.submit(status.closest("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/bulk/submissions");
  assert.deepEqual(writes(sent)[0]!.body, {
    action: "set_status",
    ids: ["lead_new"],
    params: { status: "CLOSED" },
  });
});

test("marking leads read asks nothing, and sends no params", async () => {
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /Sample Sender/ });
  fireEvent.click(within(row).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { action: "mark_read", ids: ["lead_new"] });
});

test("the form filter is offered only to a role that may read the forms", async () => {
  const first = renderScreen(<SubmissionsScreen view="list" />, {
    permissions: ["submissions.*", "forms.list"],
  });
  await waitFor(() => assert.ok(first.sent.some(({ path }) => path.startsWith("/admin/forms"))));
  first.unmount();
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, as);
  await waitFor(() => assert.ok(sent.some(({ path }) => path.startsWith("/admin/submissions"))));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/forms")),
    [],
  );
});

const opened = (id: string) => <SubmissionsScreen view="detail" params={{ id }} />;

test("opening a lead marks it read once, and marking it unread there stays", async () => {
  const { sent } = renderScreen(opened("lead_new"), as);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/submissions/lead_new");
  assert.deepEqual(writes(sent)[0]!.body, { isRead: true });
  await screen.findByText("Read");
  const menu = screen
    .getAllByRole("button", { name: /^Actions/ })
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Mark as unread" }));
  const question = await screen.findByRole("alertdialog");
  fireEvent.click(within(question).getByRole("button", { name: "Mark as unread" }));
  assert.ok(await screen.findByText("Unread"));
  assert.equal(writes(sent).length, 2);
});

test("whoever may only read opens a lead without marking it", async () => {
  const { sent } = renderScreen(opened("lead_new"), { permissions: ["submissions.view"] });
  await screen.findByText("Kind of request");
  assert.deepEqual(writes(sent), []);
});

test("a file is handed over only once the scanner has let it go", async (t) => {
  const saved: string[] = [];
  t.mock.method(URL, "createObjectURL", () => "blob:test");
  t.mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  renderScreen(opened("lead_new"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Download Drawing" }));
  await waitFor(() => assert.deepEqual(saved, ["drawing.pdf"]));
  assert.ok(screen.getByText("Being checked"));
  assert.ok(screen.getByText("Infected"));
  assert.ok(screen.getByText("This file is no longer on the instance."));
  assert.equal(screen.queryByRole("button", { name: /Download (Site plan|Price list)/ }), null);
});

test("a lead with a phone only shows it in the email's place and is offered no reply", async () => {
  const first = renderScreen(<SubmissionsScreen view="list" />, as);
  assert.ok(await screen.findByRole("link", { name: /\+10000000001/ }));
  first.unmount();
  renderScreen(opened("lead_phone"), as);
  await screen.findByRole("heading", { level: 1, name: "+10000000001" });
  assert.ok(await screen.findByText("Answer on this number"));
  assert.ok(screen.getByText("Phone only"));
  assert.equal(screen.queryByRole("button", { name: "Reply by email" }), null);
  assert.equal(screen.queryByRole("button", { name: "New reply" }), null);
});

test("a reply whose answer never came is looked for before it is sent again", async () => {
  let posts = 0;
  const reply = {
    id: "r_kept",
    body: "Hello there",
    adminEmail: "admin@example.test",
    createdAt: "2026-12-21T09:00:00.000Z",
    queuedAt: null,
    deliveredAt: null,
    deliveryError: null,
    deliveryState: "queued",
  };
  const { sent } = renderScreen(opened("lead_done"), {
    ...as,
    answer: ({ method, path }) => {
      if (method === "POST") {
        posts += 1;
        return refusal(504, "UPSTREAM_TIMEOUT", "No answer came.");
      }
      return path === "/admin/submissions/lead_done" && posts > 0
        ? {
            ok: true,
            status: 200,
            body: {
              submission: {
                id: "lead_done",
                contactEmail: "old@example.test",
                isRead: true,
                status: "CLOSED",
                values: [],
                replies: [reply],
              },
            },
          }
        : null;
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Reply by email" }));
  fireEvent.change(await screen.findByRole("textbox", { name: /^Reply/ }), {
    target: { value: "Hello there" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(writes(sent).length, 1);
  assert.equal(screen.queryByText("No answer came."), null);
});

test("the last reply that failed is said above the lead", async () => {
  renderScreen(opened("lead_open"), as);
  await screen.findByText("A second note.");
  const failed = screen.queryByText("The last reply did not arrive");
  assert.ok(failed);
});
