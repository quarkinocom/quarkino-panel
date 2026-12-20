import React from "react";

import { authConfig } from "@/config/auth";
import type { NavEntry, NavSection } from "@/lib/navigation/registry";

import { Box, LayoutGrid, Plug } from "lucide-react";

/**
 * This fork's navigation.
 *
 * The base ships the inherited showcase tree and `scripts/fork.sh` deletes the
 * routes it points at, so this file is **replaced** rather than left to be
 * edited. Two forks found out why within a minute of forking: a fresh fork
 * with the old tree has a sidebar of 404s.
 *
 * The bottom bar used to throw at import time here when it named a path the
 * tree no longer had, taking down every route including `/signin`. That moved
 * that resolution to render time for a second reason — a fork whose tree comes
 * from `GET /admin/navigation/` has an empty tree at module scope, so the
 * intersection was empty and its bar was the More button and nothing else. The
 * guarantee is `tests/navigation/primary-nav.test.ts` now.
 *
 * Add this product's destinations here. The tree carries `labelKey`, never a
 * label, so the same shape can later come from a server that has already
 * localised its words.
 *
 * **This file's exports are a contract**, not a suggestion: `AppSidebar`,
 * `BottomNav` and `PanelCommandPalette` are inherited unchanged and import from
 * it by name. `tests/gates/fork-template.test.ts` holds the two halves
 * together — the template drifted behind that change and a fresh fork's `npm run
 * build` failed on a missing export for two days, with the `fork` CI job red
 * and nobody reading it.
 */
export type NavItem = NavEntry;

const navItems: NavItem[] = [
  {
    icon: <LayoutGrid />,
    key: "dashboard",
    labelKey: "dashboard",
    path: "/",
  },
];

const othersItems: NavItem[] = [
  {
    icon: <Plug />,
    key: "authentication",
    labelKey: "authentication",
    items: [
      { key: "sign-in", labelKey: "sign-in", path: "/signin" },
      // Absent where the fork has not switched registration on. The
      // backend's half of that question is asked on the server, by the page;
      // this tree is drawn in the browser and can only read the switch.
      ...(authConfig.selfRegistration
        ? [{ key: "sign-up", labelKey: "sign-up", path: "/signup" }]
        : []),
    ],
  },
];

/**
 * The catalogue, which a fork *ships* rather than deletes: a fork's team needs
 * to see the inventory too.
 */
const catalogItems: NavItem[] = [
  {
    icon: <Box />,
    key: "catalog",
    labelKey: "catalog",
    path: "/catalog",
  },
];

export type NavSectionKey = "main" | "others" | "catalog";

export const navSections: NavSection[] = [
  { key: "main", titleKey: "menu", items: navItems },
  { key: "catalog", titleKey: "catalog", items: catalogItems },
  { key: "others", titleKey: "others", items: othersItems },
];

/**
 * What the bottom bar shows, below `lg`.
 *
 * Four at most — `responsive` is explicit that a bar with seven items is a menu
 * that has been moved to the bottom — and each entry names a **leaf**, because
 * a tap must land somewhere rather than expand something.
 *
 * The labels are their own keys and not the tree's: a sidebar has a whole row
 * for a long label and a fifth of a 375px bar does not. A destination this file
 * does not declare has no short word and takes the tree's own label instead.
 */
export const primaryNav = [
  { path: "/", labelKey: "bar.home" },
  { path: "/catalog", labelKey: "bar.catalog" },
] as const;

/** Paths only, resolved against whichever tree is actually drawn. */
export const primaryNavPaths = primaryNav.map((entry) => entry.path);
