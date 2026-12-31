/**
 * Every icon name the backend's menu can send has something to draw.
 *
 * An unresolved name fails nowhere: the row is drawn with its word and no
 * glyph, which looks like a decision. So the names are written down here, from
 * the `*.nav.ts` files in quarkino-core's `src/services/admin-nav`, and a name
 * that stops resolving fails by name. The spec types `icon` as a plain string,
 * so a new one in core has to be added to both lists by hand.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { NAVIGATION_ICON_NAMES, navigationIcons } from "../../src/config/navigation-icons.tsx";

const CORE_NAMES = [
  "activity",
  "archive",
  "badge",
  "bar-chart",
  "bell",
  "boxes",
  "building",
  "clipboard-list",
  "clock",
  "cloud",
  "coins",
  "credit-card",
  "database",
  "download",
  "file-check",
  "file-text",
  "flag",
  "folder-open",
  "gauge",
  "grid",
  "history",
  "id-card",
  "image",
  "inbox",
  "key",
  "languages",
  "layers",
  "layout",
  "layout-dashboard",
  "link",
  "mail",
  "map",
  "megaphone",
  "menu",
  "message-square",
  "percent",
  "receipt",
  "refresh",
  "send",
  "settings",
  "shield",
  "shield-check",
  "shopping-bag",
  "sparkles",
  "star",
  "table",
  "tags",
  "ticket",
  "toggle",
  "truck",
  "undo",
  "upload",
  "users",
  "wallet",
  "wallet-cards",
  "webhook",
  "workflow",
];

test("every name core sends draws an icon", () => {
  assert.deepEqual(
    CORE_NAMES.filter((name) => navigationIcons(name) === null),
    [],
  );
});

test("a name nothing knows draws nothing, and an object's own members are not icons", () => {
  assert.equal(navigationIcons("no-such-icon"), null);
  assert.equal(navigationIcons("constructor"), null);
});

test("no name is listed twice under two spellings of itself", () => {
  assert.deepEqual(
    NAVIGATION_ICON_NAMES.filter((name) => /[A-Z_]/.test(name)),
    [],
    "the names are kebab-case, the way core spells them",
  );
});
