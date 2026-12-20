/**
 * The bottom bar's four slots, and what happens when nothing declares them.
 *
 * `primaryNavItems` was resolved against the manifest at module scope and
 * then intersected with the tree actually being drawn, so a fork whose
 * navigation comes from `GET /admin/navigation/` shared no paths with it and
 * got a bar containing the More button and nothing else. Silent, because a
 * narrower bar looks exactly like a fork that wanted a narrower bar.
 *
 * The import-time `throw` that guarded a declared path against the manifest is
 * the first test here. It moved because resolution had to move to render time —
 * the icon has to come from the tree, since a server can only name one — and an
 * import-time throw in a fork whose tree is the server's takes the whole panel
 * down rather than one tab.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";

import { repoRoot } from "../support/files.ts";
import {
  fromServerNavigation,
  navLeaves,
  primaryDestinations,
  type NavSection,
} from "../../src/lib/navigation/registry.ts";

/**
 * `src/config/navigation.tsx` read as **source text**, not imported.
 *
 * It imports `.svg` files, which the loader this repo runs tests under cannot
 * compile — the same reason `check-messages.mjs` follows a key it cannot
 * execute and `state-union-parity.test.ts` takes a union out of `types.ts` as
 * text. The split is by position: the `primaryNav` block declares the bar's
 * four slots, and every other `path:` in the file belongs to the manifest.
 *
 * Both extractors **throw** rather than return an empty list. A parity check
 * that finds one side missing and reports nothing is the same failure wearing a
 * different hat.
 */
const CONFIG = readFileSync(`${repoRoot}/src/config/navigation.tsx`, "utf8");

function paths(region: string, what: string): string[] {
  const found = [...region.matchAll(/\bpath:\s*"([^"]+)"/g)].map((match) => match[1]);
  if (found.length === 0) {
    throw new Error(
      `No paths found for ${what} in src/config/navigation.tsx. The file's shape moved and ` +
        `this check is now reading nothing, which would pass for ever.`,
    );
  }
  return found;
}

const declarationStart = CONFIG.indexOf("export const primaryNav = [");
if (declarationStart === -1) {
  throw new Error("`export const primaryNav = [` is gone from src/config/navigation.tsx");
}
const declarationEnd = CONFIG.indexOf("] as const;", declarationStart);

const primaryNavPaths = paths(CONFIG.slice(declarationStart, declarationEnd), "primaryNav");
const manifestPaths = new Set(
  paths(CONFIG.slice(0, declarationStart) + CONFIG.slice(declarationEnd), "the manifest"),
);

test("every declared slot is a destination the manifest actually has", () => {
  const missing = primaryNavPaths.filter((path) => !manifestPaths.has(path));

  assert.deepEqual(
    missing,
    [],
    `${missing.join(", ")} named by primaryNav but not in navSections.\n\n` +
      `The bar would draw a tab that goes nowhere. This used to throw at import\n` +
      `time; it is a test now so that a fork serving its navigation from a\n` +
      `backend does not take the whole panel down over a manifest entry.`,
  );
});

test("a leaf is a destination, and a group is not", () => {
  // A bottom-bar tap has to land somewhere rather than expand something.
  const sections: NavSection[] = [
    {
      key: "main",
      items: [
        { key: "home", path: "/" },
        { key: "settings", items: [{ key: "billing", path: "/billing" }] },
      ],
    },
  ];
  assert.deepEqual(
    navLeaves(sections).map((leaf) => leaf.key),
    ["home", "billing"],
  );
});

/**
 * A server tree, built the way a fork's actually is: the JSON
 * `GET /admin/navigation/` returns, through the adapter that reads it.
 *
 * Not a hand-shaped `NavSection[]`, because the two differ in exactly the place
 * this bug lived. The response carries `label` where a manifest carries
 * `labelKey`, `icon` as a *name* where a manifest carries a component, and one
 * level of items with no nesting anywhere — so every entry in it is a leaf, and
 * the manifest's paths appear in it nowhere at all.
 */
const server = (): NavSection[] =>
  fromServerNavigation({
    groups: [
      {
        key: "content",
        label: "Content",
        items: [
          { key: "a", label: "Articles", path: "/admin/articles", icon: "file" },
          { key: "b", label: "Pages", path: "/admin/pages", icon: "layout" },
          { key: "c", label: "Media", path: "/admin/media", icon: "image" },
        ],
      },
      {
        key: "commerce",
        label: "Commerce",
        items: [
          { key: "d", label: "Catalogue", path: "/admin/catalogue", icon: "grid" },
          { key: "e", label: "Baskets", path: "/admin/baskets", icon: "basket" },
        ],
      },
    ],
  });

test("a server tree shares no path with the manifest and still fills the bar", () => {
  // The defect, stated as a test: the intersection is empty.
  const paths = new Set(navLeaves(server()).map((leaf) => leaf.path));
  assert.deepEqual(
    primaryNavPaths.filter((path) => paths.has(path)),
    [],
  );

  const bar = primaryDestinations(server(), primaryNavPaths);
  assert.deepEqual(
    bar.map((entry) => entry.key),
    ["a", "b", "c", "d"],
  );
});

test("the declaration wins where the tree has it, in the order it was declared", () => {
  const manifest: NavSection[] = [
    {
      key: "main",
      items: [
        { key: "forms", path: "/form-elements" },
        { key: "home", path: "/" },
        { key: "other", path: "/somewhere" },
      ],
    },
  ];
  // Declared order, not tree order: the bar's order is a decision about thumbs
  // and the tree's is a decision about hierarchy.
  assert.deepEqual(
    primaryDestinations(manifest, primaryNavPaths).map((entry) => entry.path),
    ["/", "/form-elements"],
  );
});

test("a declared path the session cannot reach simply drops", () => {
  // Which is the behaviour the old filter was right about, and the only part of
  // it that survived.
  const manifest: NavSection[] = [{ key: "main", items: [{ key: "home", path: "/" }] }];
  assert.deepEqual(
    primaryDestinations(manifest, primaryNavPaths).map((entry) => entry.path),
    ["/"],
  );
});

test("the cap is four, whatever the tree holds", () => {
  // `responsive`: a bar with seven items is a menu somebody moved to the bottom.
  assert.equal(primaryDestinations(server(), []).length, 4);
  assert.equal(primaryDestinations(server(), [], 2).length, 2);
});

test("an empty tree is the only thing that empties the bar", () => {
  assert.deepEqual(primaryDestinations([], primaryNavPaths), []);
  // And a tree of nothing but groups, which have nowhere to land.
  assert.deepEqual(
    primaryDestinations([{ key: "s", items: [{ key: "g", items: [] }] }], primaryNavPaths),
    [],
  );
});

test("the fallback inherits the operator's pins for free", () => {
  // `applyNavigationPreferences` raises pinned entries to the top of their
  // section before this ever sees the tree, so "the first four" is already
  // "the ones this operator pinned, then the declared order" — which is why a
  // `primary` flag on NavEntry was refused as a third spelling of a choice two
  // sources already express.
  const pinnedFirst: NavSection[] = [
    {
      key: "content",
      items: [
        { key: "e", label: "Baskets", path: "/admin/baskets" },
        { key: "a", label: "Articles", path: "/admin/articles" },
      ],
    },
  ];
  assert.deepEqual(
    primaryDestinations(pinnedFirst, primaryNavPaths).map((entry) => entry.key),
    ["e", "a"],
  );
});

test("primaryNav declares a short word for each of its own slots", () => {
  const region = CONFIG.slice(declarationStart, declarationEnd);
  const keys = [...region.matchAll(/\blabelKey:\s*"([^"]+)"/g)].map((match) => match[1]);

  assert.equal(keys.length, primaryNavPaths.length, "every slot needs its own short word");
  for (const key of keys) {
    // `bar.profile` is "Profile" where the sidebar says "User profile". A fifth
    // of a 375px bar is not a sidebar row, and clamping one to "پروفای…" is not
    // a label.
    assert.match(key, /^bar\./, `${key} is not a bar-specific label key`);
  }
});
