/**
 * Where the page engine goes and what it offers: a saved edit returns to the
 * record it changed, and an empty table offers only what would fill it.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";

import { fillsTable } from "../../src/lib/pages/blocks.tsx";
import type { PageAction, PageView } from "../../src/lib/pages/schema.ts";
import { recordViewOf } from "../../src/lib/pages/views.tsx";
import { BroadcastsScreen } from "../../src/screens/broadcasts/BroadcastsScreen.tsx";
import { config as broadcasts } from "../../src/screens/broadcasts/config.ts";
import { config as divisions } from "../../src/screens/divisions/config.ts";
import { config as users } from "../../src/screens/users/config.ts";
import { renderScreen } from "../support/screen.tsx";

test("a saved edit of a form that is also the new one returns to the record, not the list", async () => {
  const { sent, pushed } = renderScreen(
    <BroadcastsScreen view="form" editing params={{ id: "bc_holiday" }} />,
    { permissions: ["broadcasts.*", "notifications.list"] },
  );
  const title = (await screen.findByLabelText(/^Title/)) as HTMLInputElement;
  await waitFor(() => assert.equal(title.value, "Holiday notice"));
  fireEvent.change(title, { target: { value: "Holiday news" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "PATCH")));
  await waitFor(() => assert.deepEqual(pushed, ["/engagement/broadcasts/bc_holiday"]));
});

test("the record an edit returns to is the view at its address without the last step", () => {
  const form = broadcasts.views.form as PageView & { editPath?: string };
  assert.equal(recordViewOf(broadcasts.views, form.editPath), "detail");
  assert.equal(recordViewOf(broadcasts.views, undefined), undefined);
  assert.equal(recordViewOf(broadcasts.views, "/engagement/broadcasts/[id]"), undefined);
});

/** Every action a view's blocks carry, by id. */
const blockActions = (view: PageView) => {
  const found = new Map<string, PageAction>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    const block = node as { type?: string; actions?: PageAction[] };
    if (block.type && block.actions)
      for (const action of block.actions) found.set(action.id, action);
    Object.values(node).forEach(walk);
  };
  walk(view);
  return found;
};

test("an empty table repeats what fills it, and not what acts on rows already there", () => {
  const sessions = blockActions(users.views.detail!).get("end-all");
  assert.ok(sessions, "the sessions table's own action");
  assert.equal(fillsTable(sessions, users), false, "ending every session has nothing to end");
  const reorder = blockActions(divisions.views.detail!).get("reorder");
  assert.ok(reorder, "the inside table's own action");
  assert.equal(fillsTable(reorder, divisions), false, "reordering has nothing to reorder");
  assert.equal(fillsTable({ id: "new", label: "x", to: "view:form" }, users), true);
  assert.equal(fillsTable({ id: "none", label: "x" }, users), false);
});
