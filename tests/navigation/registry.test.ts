/**
 * One registry, two sources that do not agree.
 *
 * Quarkino serves a capability-filtered tree with labels it has already
 * localised and badges already resolved. A backend that serves nothing ships a
 * manifest carrying keys and capabilities instead. The failures worth
 * testing are the ones where those two get confused — a server label looked up
 * as a translation key, a stored order that swallows a newly added item, an
 * empty section left behind with its heading.
 */
import test from "node:test";
import type * as React from "react";
import assert from "node:assert/strict";

import {
  applyNavigationIcons,
  applyNavigationPreferences,
  filterByCapability,
  fromServerNavigation,
  navLabel,
  navLeaves,
  navSectionTitle,
  primaryDestinations,
  quickCreateFrom,
  resolveNavigation,
  unnamedIcons,
  type NavSection,
} from "../../src/lib/navigation/registry.ts";

const manifest = (): NavSection[] => [
  {
    key: "main",
    titleKey: "menu",
    items: [
      { key: "dashboard", labelKey: "nav.dashboard", path: "/" },
      { key: "records", labelKey: "nav.records", path: "/records", capability: "records.read" },
      {
        key: "settings",
        labelKey: "nav.settings",
        capability: "settings.read",
        items: [{ key: "billing", labelKey: "nav.billing", path: "/billing" }],
      },
    ],
  },
  {
    key: "admin",
    titleKey: "admin",
    items: [{ key: "audit", labelKey: "nav.audit", path: "/audit", capability: "audit.read" }],
  },
];

test("a server response carries labels, never keys", () => {
  const sections = fromServerNavigation({
    groups: [
      {
        key: "content",
        label: "Content",
        icon: "file",
        items: [{ key: "entries", label: "Entries", icon: "list", path: "/entries", badge: 4 }],
      },
    ],
  });
  // `label`, not `labelKey`. Translating a sentence as if it were a key renders
  // nothing; the server localised it per request already.
  assert.equal(sections[0].title, "Content");
  assert.equal(sections[0].items[0].label, "Entries");
  assert.equal(sections[0].items[0].labelKey, undefined);
  // The badge arrives *with* the tree, which is why refreshing every badge is
  // one request rather than one per item.
  assert.equal(sections[0].items[0].badge, 4);
});

test("a navigation response that lost its shape costs the sidebar, not the page", () => {
  assert.deepEqual(fromServerNavigation(undefined), []);
  assert.deepEqual(fromServerNavigation({}), []);
  assert.deepEqual(fromServerNavigation({ groups: "nope" }), []);
  assert.deepEqual(fromServerNavigation({ groups: [{ key: "a" }] }), []);
});

test("what the session cannot reach is not drawn", () => {
  const can = (capability: string) => capability === "records.read";
  const filtered = filterByCapability(manifest(), can);
  assert.deepEqual(
    filtered.map((section) => section.items.map((item) => item.key)),
    [["dashboard", "records"]],
  );
  // The admin section had one item and the session lacks it, so the section
  // goes with its heading: a titled empty region tells an operator something
  // is missing rather than that it was never theirs.
  assert.equal(
    filtered.some((section) => section.key === "admin"),
    false,
  );
});

test("a group whose children are all forbidden goes too", () => {
  const sections: NavSection[] = [
    {
      key: "main",
      items: [
        {
          key: "settings",
          labelKey: "nav.settings",
          items: [{ key: "billing", labelKey: "nav.billing", path: "/b", capability: "billing" }],
        },
      ],
    },
  ];
  // The group itself carried no capability, but there is nothing behind it.
  assert.deepEqual(
    filterByCapability(sections, () => false),
    [],
  );
});

test("hidden wins over an order that still names the entry", () => {
  const result = applyNavigationPreferences(manifest(), {
    hidden: ["records"],
    order: { main: ["records", "settings", "dashboard"] },
  });
  assert.deepEqual(
    result[0].items.map((item) => item.key),
    ["settings", "dashboard"],
  );
});

test("pinned entries rise, in the order they were pinned", () => {
  const result = applyNavigationPreferences(manifest(), { pinned: ["settings", "dashboard"] });
  assert.deepEqual(
    result[0].items.map((item) => item.key),
    ["settings", "dashboard", "records"],
  );
});

test("an item the preferences never heard of still appears", () => {
  // Written when the sidebar had two entries, read when it has three. The new
  // one must show up rather than vanish into a gap in a stored order — the
  // same rule the column preferences follow, and the same failure if it does
  // not: an operator upgrades and a feature is simply gone.
  const result = applyNavigationPreferences(manifest(), {
    order: { main: ["settings", "dashboard"] },
  });
  assert.deepEqual(
    result[0].items.map((item) => item.key),
    ["settings", "dashboard", "records"],
  );
});

test("capability is applied before preferences", () => {
  // An operator cannot pin something they may not see, and an order naming a
  // forbidden entry would otherwise put a hole in the list.
  const result = resolveNavigation(manifest(), {
    can: () => false,
    preferences: { pinned: ["audit"], order: { admin: ["audit"] } },
  });
  assert.deepEqual(
    result.map((section) => section.items.map((item) => item.key)),
    [["dashboard"]],
  );
});

test("no preferences and no session leave the manifest alone", () => {
  assert.deepEqual(resolveNavigation(manifest()), manifest());
});

/* ---- Icons: the half a server can only name --------------------------- */

/**
 * A tree the way `fromServerNavigation` leaves one: names, no nodes.
 *
 * A string is a legal `ReactNode`, which is what lets this run without a DOM —
 * the resolving is a lookup and a walk, and nothing here renders.
 */
const named = (): NavSection[] => [
  {
    key: "main",
    title: "Main",
    items: [
      { key: "dashboard", label: "Dashboard", path: "/", iconName: "gauge" },
      {
        key: "records",
        label: "Records",
        iconName: "table",
        items: [{ key: "drafts", label: "Drafts", path: "/drafts", iconName: "file" }],
      },
      { key: "plain", label: "Plain", path: "/plain" },
    ],
  },
];

test("a name becomes a node, one level down as well", () => {
  const resolved = applyNavigationIcons(named(), (name) => `<${name}>`);
  assert.deepEqual(
    resolved[0].items.map((item) => item.icon),
    ["<gauge>", "<table>", undefined],
  );
  assert.equal(resolved[0].items[1].items?.[0].icon, "<file>");
});

test("a manifest's own node wins over a name", () => {
  // A fork that put a component in the tree meant that component. Both halves
  // are set here on purpose: the type allows it and a real manifest merged
  // with a response could produce it.
  const sections: NavSection[] = [
    { key: "s", items: [{ key: "a", iconName: "gauge", icon: "<manifest>" }] },
  ];
  assert.equal(applyNavigationIcons(sections, () => "<resolver>")[0].items[0].icon, "<manifest>");
});

test("a name the resolver does not know draws nothing, not a placeholder", () => {
  const resolved = applyNavigationIcons(named(), (name) => (name === "gauge" ? "<gauge>" : null));
  assert.deepEqual(
    resolved[0].items.map((item) => item.icon),
    ["<gauge>", undefined, undefined],
  );
});

test("the unresolved names are reportable, and each is named once", () => {
  assert.deepEqual(unnamedIcons(named()).sort(), ["file", "gauge", "table"]);

  const resolved = applyNavigationIcons(named(), (name) => (name === "gauge" ? "<gauge>" : null));
  assert.deepEqual(unnamedIcons(resolved).sort(), ["file", "table"]);

  assert.deepEqual(unnamedIcons(applyNavigationIcons(named(), (name) => `<${name}>`)), []);
});

test("no resolver leaves the tree exactly as it was", () => {
  // The default a fork with no icon map gets, and it must not invent an `icon`
  // key on every entry: `deepEqual` here is the assertion.
  assert.deepEqual(resolveNavigation(named()), named());
});

test("icons are resolved after capability and preferences", () => {
  // Nothing is spent resolving an icon for a row this session cannot see, and
  // the report below therefore names only what is actually drawn.
  const asked: string[] = [];
  const resolved = resolveNavigation(named(), {
    can: (capability) => capability !== "hidden",
    preferences: { hidden: ["records"] },
    icons: (name) => {
      asked.push(name);
      return `<${name}>`;
    },
  });
  assert.deepEqual(asked.sort(), ["gauge"]);
  assert.deepEqual(
    resolved[0].items.map((item) => item.key),
    ["dashboard", "plain"],
  );
});

/**
 * The word drawn for an entry, from whichever source supplied it — the crux of
 * holding two sources in one tree, and silent when it goes wrong in either
 * direction. A server label is drawn as itself; a manifest key is translated;
 * and an entry with neither falls back to its key, so it is reachable and
 * visibly wrong rather than an empty row.
 */
test("a label is drawn as itself, a key is translated, and neither falls back to the key", () => {
  const t = (key: string) => `«${key}»`;
  assert.equal(navLabel({ key: "a", label: "Inbox" }, t), "Inbox");
  assert.equal(navLabel({ key: "a", labelKey: "nav.inbox" }, t), "«nav.inbox»");
  assert.equal(navLabel({ key: "orphan" }, t), "orphan");
  assert.equal(navSectionTitle({ key: "s", title: "Work", items: [] }, t), "Work");
  assert.equal(navSectionTitle({ key: "s", titleKey: "menu", items: [] }, t), "«menu»");
  assert.equal(navSectionTitle({ key: "untitled", items: [] }, t), "untitled");
});

test("a leaf takes its group's icon only when it has none of its own", () => {
  const own = "own" as unknown as React.ReactNode;
  const group = "group" as unknown as React.ReactNode;
  const leaves = navLeaves([
    {
      key: "s",
      items: [
        {
          key: "g",
          icon: group,
          items: [
            { key: "plain", path: "/plain" },
            { key: "drawn", path: "/drawn", icon: own },
          ],
        },
        { key: "top", path: "/top" },
      ],
    },
  ]);
  assert.deepEqual(
    leaves.map((leaf) => [leaf.key, leaf.icon]),
    [
      ["plain", group],
      ["drawn", own],
      ["top", undefined],
    ],
  );
});

/**
 * The phone's bar names its destinations by path. A path the tree does not
 * reach — forbidden, renamed, deleted by a fork — is dropped rather than drawn
 * as a dead tab, and the tree's own first leaves take what is left.
 */
test("the bar takes the declared paths the tree reaches, then its first leaves", () => {
  const tree = manifest();
  assert.deepEqual(
    primaryDestinations(tree, ["/billing", "/gone", "/"]).map((entry) => entry.key),
    ["billing", "dashboard", "records", "audit"],
  );
  assert.deepEqual(
    primaryDestinations(tree, ["/gone"], 2).map((entry) => entry.key),
    ["dashboard", "records"],
  );
});

test("a server item with no key is dropped, and a badge that is not a number is none", () => {
  const sections = fromServerNavigation({
    groups: [
      {
        key: "g",
        label: "Group",
        items: [
          { key: "a", label: "A", path: "/a", badge: "3" },
          null,
          { label: "No key", path: "/b" },
        ],
      },
    ],
  });
  assert.deepEqual(
    sections[0].items.map((item) => [item.key, item.badge]),
    [["a", undefined]],
  );
});

test("a group that is also a destination stays when all its children are forbidden", () => {
  const filtered = filterByCapability(
    [
      {
        key: "s",
        items: [
          {
            key: "overview",
            path: "/overview",
            items: [{ key: "child", path: "/child", capability: "no" }],
          },
        ],
      },
    ],
    () => false,
  );
  assert.deepEqual(filtered[0].items, [{ key: "overview", path: "/overview", items: [] }]);
});

test("an icon already drawn is kept, and a name the set cannot draw is none", () => {
  const drawn = "drawn" as unknown as React.ReactNode;
  const sections = applyNavigationIcons(
    [
      {
        key: "s",
        items: [
          { key: "kept", iconName: "gauge", icon: drawn },
          { key: "unknown", iconName: "nope" },
          { key: "bare" },
        ],
      },
    ],
    () => null,
  );
  assert.deepEqual(
    sections[0].items.map((item) => item.icon),
    [drawn, undefined, undefined],
  );
});

test("with nothing to apply, the tree is handed back as it came", () => {
  const tree = manifest();
  assert.equal(resolveNavigation(tree), tree);
});

test("a section's own icon is resolved, and reported when it is not", () => {
  const sections = fromServerNavigation({
    groups: [
      { key: "a", label: "A", icon: "box", items: [] },
      { key: "b", label: "B", icon: "nope", items: [] },
    ],
  });
  const drawn = applyNavigationIcons(sections, (name) => (name === "box" ? "<box>" : null));
  assert.equal(drawn[0].icon, "<box>");
  assert.deepEqual(unnamedIcons(drawn), ["nope"]);
});

test("only the server's pinned group is the operator's shortlist", () => {
  const sections = fromServerNavigation({
    groups: [
      { key: "pinned", label: "Pinned", items: [] },
      { key: "content", label: "Content", items: [] },
    ],
  });
  assert.deepEqual(
    sections.map((section) => section.pinned),
    [true, undefined],
  );
});

test("what may be created comes with the tree, and a response without it offers nothing", () => {
  const response = {
    groups: [],
    quickCreate: [{ key: "entries", label: "Entries", icon: "file", path: "/entries" }],
  };
  assert.deepEqual(
    quickCreateFrom(response).map((entry) => [entry.key, entry.path, entry.iconName]),
    [["entries", "/entries", "file"]],
  );
  assert.deepEqual(quickCreateFrom({ groups: [] }), []);
  assert.deepEqual(quickCreateFrom(undefined), []);
});
