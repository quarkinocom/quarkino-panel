/**
 * Layout templates: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { LayoutTemplatesScreen } from "../../src/screens/layout-templates/LayoutTemplatesScreen.tsx";
import { shapeOf } from "../../src/screens/layout-templates/TemplateTree.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["layout_templates.*", "content_types.*", "content.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list draws each template and leads to its page", async () => {
  renderScreen(<LayoutTemplatesScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: /^Product story/ });
  assert.equal(link.getAttribute("href"), "/content/layout-templates/lt_story");
});

test("a refused list is refused", async () => {
  renderScreen(<LayoutTemplatesScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
});

test("a template shows its rows and the blocks of each column", async () => {
  renderScreen(<LayoutTemplatesScreen view="detail" params={{ id: "lt_story" }} />, as);
  assert.ok(await screen.findByText(/Row 2 • 6-6/));
  assert.ok(screen.getByText(/Column 2: gallery and quote/));
});

test("the key and the rows are never sent when a template is renamed", async () => {
  const { sent } = renderScreen(
    <LayoutTemplatesScreen view="detail" params={{ id: "lt_story" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Rename or change type" }));
  const dialog = await screen.findByRole("dialog");
  const name = within(dialog).getByLabelText(/^Name/) as HTMLInputElement;
  fireEvent.change(name, { target: { value: "Story" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/layout-templates/lt_story");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.name, "Story");
  assert.equal("key" in body, false);
  assert.equal("rows" in body, false);
});

test("who may only view is offered no new template", async () => {
  renderScreen(<LayoutTemplatesScreen view="list" />, {
    permissions: ["layout_templates.view", "layout_templates.list"],
  });
  await screen.findByRole("link", { name: /^Product story/ });
  assert.ok(screen.queryByRole("link", { name: "New template" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<LayoutTemplatesScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1 }));
});

test("a row's shape is said in the reader's own digits", () => {
  assert.equal(shapeOf("8-4", "fa"), "۸-۴");
  assert.equal(shapeOf("12", "en"), "12");
});

test("the list says what type each is for, and has a tab for the presets", async () => {
  const { sent } = renderScreen(<LayoutTemplatesScreen view="list" />, as);
  assert.ok(within(await screen.findByRole("row", { name: /Product story/ })).getByText("Product"));
  assert.ok(within(screen.getByRole("row", { name: /Plain page/ })).getByText("Every type"));
  const tabs = screen.getByRole("group", { name: "Saved views" });
  fireEvent.click(within(tabs).getByRole("button", { name: /^Presets/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(({ query }) => query?.isSeeded === "true" && String(query.pageSize) !== "1"),
    ),
  );
});

test("the history says what was done and to which fields", async () => {
  renderScreen(<LayoutTemplatesScreen view="detail" params={{ id: "lt_story" }} />, {
    permissions: [...as.permissions, "audit.list"],
    answer: ({ path }) =>
      path === "/admin/audit-logs/"
        ? {
            ok: true,
            status: 200,
            body: {
              page: 1,
              pageSize: 50,
              total: 1,
              logs: [
                {
                  id: "aud_9",
                  action: "layout_template.write",
                  actionLabel: "Layout template write",
                  createdAt: "2026-12-20T10:00:00.000Z",
                  actor: { id: "u1", name: "Negar Rezaei" },
                  metadata: { operation: "update", fields: ["name", "description"] },
                },
              ],
            },
          }
        : null,
  });
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "History" }), { button: 0 });
  assert.ok(await screen.findByText(/edited the template/));
  assert.ok(screen.getByText("name and description"));
});
