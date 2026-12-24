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
  assert.ok(screen.getByText(/Private file/));
});

test("a reply is sent as typed and not before it is asked", async () => {
  const { sent } = renderScreen(
    <SubmissionsScreen view="detail" params={{ id: "lead_new" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Reply by email" }));
  const body = (await screen.findByRole("textbox", { name: /^Reply/ })) as HTMLTextAreaElement;
  fireEvent.change(body, { target: { value: "  Hello there  " } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/submissions/lead_new/replies");
  assert.deepEqual(made!.body, { body: "Hello there" });
});

test("the status is changed to the one picked", async () => {
  const { sent } = renderScreen(
    <SubmissionsScreen view="detail" params={{ id: "lead_new" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
  fireEvent.click(await screen.findByRole("radio", { name: /^Closed/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save status" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "PATCH /admin/submissions/lead_new/status");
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
  const asked = sent.find(({ path }) => path === "/admin/submissions/");
  assert.equal(asked?.query?.formSlug, "contact");
});

test("leads are marked read many at once through core's bulk resource for them", async () => {
  const { sent } = renderScreen(<SubmissionsScreen view="list" />, {
    ...as,
    answer: ({ method, path, body }) => {
      if (method === "GET" && /^\/admin\/bulk\/submissions\/actions\/?$/.test(path))
        return {
          ok: true,
          status: 200,
          body: {
            actions: ["mark_read", "mark_unread", "set_status"].map((action) => ({
              action,
              label: action,
            })),
          },
        };
      if (method === "POST" && /^\/admin\/bulk\/submissions\/?$/.test(path)) {
        const { ids, action } = body as { ids: string[]; action: string };
        return {
          ok: true,
          status: 200,
          body: {
            action,
            processed: ids.length,
            succeeded: ids.length,
            failed: 0,
            dryRun: false,
            results: ids.map((id) => ({ id, ok: true })),
          },
        };
      }
      return null;
    },
  });
  const rows = await screen.findAllByRole("checkbox", { name: /Select/ });
  fireEvent.click(rows.at(-1)!);
  assert.equal(screen.queryByRole("button", { name: "Set status" }), null);
  fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));
  const confirm = screen.queryByRole("alertdialog");
  if (confirm) fireEvent.click(within(confirm).getByRole("button", { name: "Mark read" }));
  await waitFor(() =>
    assert.ok(
      sent.some(({ method, path }) => method === "POST" && /\/admin\/bulk\/submissions/.test(path)),
    ),
  );
  const run = sent.find(({ method }) => method === "POST")!;
  assert.equal((run.body as { action: string }).action, "mark_read");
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
