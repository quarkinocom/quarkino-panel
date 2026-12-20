import assert from "node:assert/strict";
import { test } from "node:test";

import type { NavSection } from "../../src/lib/navigation/registry.ts";
import { navigationItems } from "../../src/lib/palette/navigation.ts";
import { rankItems, type PaletteItem } from "../../src/lib/palette/types.ts";

/**
 * The palette's destinations, taken from the same tree the sidebar draws.
 *
 * It had no test of its own, and an earlier issue gave it a clause worth holding: a leaf
 * under a group has no glyph of its own, so it takes the group's — the one the
 * sidebar showed beside it — and a leaf with its own keeps it.
 */
const own = "own-glyph" as unknown as PaletteItem["icon"];
const group = "group-glyph" as unknown as PaletteItem["icon"];

const tree: NavSection[] = [
  {
    key: "work",
    title: "Work",
    items: [
      { key: "home", label: "Home", path: "/" },
      {
        key: "records",
        label: "Records",
        icon: group,
        items: [
          { key: "drafts", label: "Drafts", path: "/drafts", capability: "drafts.read" },
          { key: "archive", label: "Archive", path: "/archive", icon: own },
        ],
      },
      // A heading with nowhere to go is not a destination.
      { key: "nowhere", label: "Nowhere" },
    ],
  },
];

const items = () =>
  navigationItems(
    tree,
    (entry) => entry.label ?? entry.key,
    (section) => section.title ?? section.key,
  );

test("every leaf with a path is a destination, under its section's name", () => {
  assert.deepEqual(
    items().map((item) => [item.id, item.href, item.group]),
    [
      ["nav:home", "/", "Work"],
      ["nav:drafts", "/drafts", "Work"],
      ["nav:archive", "/archive", "Work"],
    ],
  );
});

test("a leaf under a group is described by the group, and a top-level one is not", () => {
  const [home, drafts] = items();
  assert.equal(home?.description, undefined);
  assert.equal(drafts?.description, "Records");
  assert.equal(drafts?.capability, "drafts.read");
});

test("a leaf takes its group's glyph only when it has none of its own", () => {
  const byId = Object.fromEntries(items().map((item) => [item.id, item.icon]));
  assert.equal(byId["nav:drafts"], group);
  assert.equal(byId["nav:archive"], own);
  assert.equal(byId["nav:home"], undefined);
});

test("with nothing else to tell two rows apart, the order is still the same every time", () => {
  const twins: PaletteItem[] = [
    { id: "b", kind: "destination", label: "Beta", group: "g" },
    { id: "a", kind: "destination", label: "Alfa", group: "g" },
  ];
  // Same score, no use, same length: the last rule is the label's own order.
  assert.deepEqual(
    rankItems(twins, "").map((item) => item.id),
    ["a", "b"],
  );
  assert.deepEqual(
    rankItems([...twins].reverse(), "").map((item) => item.id),
    ["a", "b"],
  );
});
