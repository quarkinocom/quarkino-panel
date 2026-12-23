import React from "react";

import type { NavEntry, NavSection } from "@/lib/navigation/registry";

import { Box, LayoutGrid } from "lucide-react";

/**
 * The panel's own part of the navigation.
 *
 * The menu is the server's: `GET /admin/navigation/`, already filtered for the
 * operator and already in their language (`src/layout/ShellNavigation.tsx`).
 * Two things here are not:
 *
 * - `localSections`, which the panel serves itself and the server cannot know
 *   about. They follow the server's tree.
 * - `navSections`, the whole tree of a panel with no backend configured.
 *
 * Both carry `labelKey`, never a label.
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

/** The component catalogue, for the people who build the panel's screens. */
const catalogItems: NavItem[] = [
  {
    icon: <Box />,
    key: "catalog",
    labelKey: "catalog",
    path: "/catalog",
  },
];

export const localSections: NavSection[] = [
  { key: "catalog", titleKey: "catalog", icon: <Box />, items: catalogItems },
];

export const navSections: NavSection[] = [
  { key: "main", titleKey: "menu", items: navItems },
  ...localSections,
];

/**
 * The bottom bar's own slots, below `lg`. The rest come from the tree, whose
 * first entries are what the operator pinned.
 *
 * Each names a **leaf**, because a tap must land somewhere rather than expand
 * something, and has a short word of its own: a sidebar has a whole row for a
 * label and a fifth of a 375px bar does not.
 */
export const primaryNav = [{ path: "/", labelKey: "bar.home" }] as const;

/**
 * Where the bar's second slot goes when this operator has it: the server's own
 * pages, so they are named by address rather than declared as slots, and one
 * the operator may not see is simply passed over for what they pinned.
 */
const preferredBarDestinations = ["/commerce/orders"];

/** Paths only, resolved against whichever tree is actually drawn. */
export const primaryNavPaths = [
  ...primaryNav.map((entry) => entry.path),
  ...preferredBarDestinations,
];
