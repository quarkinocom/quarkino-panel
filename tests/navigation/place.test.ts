import assert from "node:assert/strict";
import test from "node:test";

import { findPlace, sectionBadge } from "../../src/lib/navigation/place.ts";
import type { NavSection } from "../../src/lib/navigation/registry.ts";

/** Which row a page belongs to, where the tree's addresses nest and its entries do not. */
const tree: NavSection[] = [
  { key: "main", items: [{ key: "home", path: "/" }] },
  {
    key: "work",
    items: [
      { key: "cases", path: "/cases", badge: 4 },
      { key: "documents", path: "/cases/documents", badge: 2 },
      { key: "reviews", path: "/reviews" },
      { key: "reported", path: "/reviews?reported=true" },
      { key: "group", items: [{ key: "leaf", path: "/leaf", badge: 1 }] },
    ],
  },
];

const at = (address: string) => {
  const url = new URL(address, "http://panel.test");
  const place = findPlace(tree, url.pathname, url.searchParams);
  return place && [place.section.key, place.entry.key, place.exact];
};

test("the most specific entry wins, not the first", () => {
  assert.deepEqual(at("/cases"), ["work", "cases", true]);
  assert.deepEqual(at("/cases/documents"), ["work", "documents", true]);
  assert.deepEqual(at("/cases/documents/7"), ["work", "documents", false]);
  assert.deepEqual(at("/cases/7"), ["work", "cases", false]);
});

test("an entry's own query has to be in the address, and any other says nothing", () => {
  assert.deepEqual(at("/reviews?page=2&workspace=w"), ["work", "reviews", true]);
  assert.deepEqual(at("/reviews?page=2&reported=true"), ["work", "reported", true]);
  assert.deepEqual(at("/reviews?reported=false"), ["work", "reviews", true]);
});

test("the root covers only itself, and a shared prefix is not a parent", () => {
  assert.deepEqual(at("/"), ["main", "home", true]);
  assert.equal(at("/nowhere"), null);
  assert.equal(at("/cases-archive"), null);
});

test("an entry inside a group is found, and counted with its section", () => {
  assert.deepEqual(at("/leaf"), ["work", "leaf", true]);
  assert.equal(sectionBadge(tree[1]), 7);
  assert.equal(sectionBadge(tree[0]), 0);
});
