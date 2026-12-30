"use client";

import { usePathname, useSearchParams } from "next/navigation";
import * as React from "react";

import { findPlace, type NavPlace } from "./place";
import {
  navLeaves,
  resolveNavigation,
  unnamedIcons,
  type NavigationIcons,
  type NavEntry,
  type NavigationPreferences,
  type NavSection,
} from "./registry";

/**
 * Where the tree has got to. `empty` is an answer and not a failure: the
 * server was asked and this operator may reach nothing.
 */
export type NavigationStatus = "ready" | "loading" | "error" | "empty";

interface NavigationValue {
  sections: NavSection[];
  /** What the operator may create from anywhere. */
  quickCreate: NavEntry[];
  status: NavigationStatus;
  /** Ask again, where asking is what failed. */
  retry?: () => void;
  /** Pinning, where the source can keep it. Absent: no row offers it. */
  pin?: NavPin;
  /** What the menu's `readOnly` does not say of single operations. */
  shared: SharedOperations;
}

/**
 * Operations whose screen and they are not alike, by id, for an operator of one
 * organisation of several. The menu says it of whole screens only.
 */
export interface SharedOperations {
  /** The instance's own, on a screen that is otherwise the organisation's. */
  instance: readonly string[];
  /** The organisation's own, or a read in all but its method, on a shared screen. */
  own: readonly string[];
}

const NOTHING_SHARED: SharedOperations = { instance: [], own: [] };

/**
 * The operator's own short list at the top of the tree.
 *
 * The source decides where it is kept; the tree only asks whether an entry is
 * pinned and says when that should change.
 */
export interface NavPin {
  isPinned: (key: string) => boolean;
  toggle: (key: string) => void;
  /** A change is on its way; the controls wait for it. */
  busy: boolean;
}

const NOTHING_TO_CREATE: NavEntry[] = [];

const NavigationContext = React.createContext<NavigationValue | null>(null);

/**
 * Where the navigation comes from, decided once by the fork.
 *
 * Both renderings — the sidebar and the mobile bottom bar — read the tree from
 * here rather than importing a manifest, which is what lets a fork swap the
 * source without touching either. Quarkino's fork passes the resolved
 * `GET /admin/navigation/` response; a fork with no navigation endpoint passes a
 * manifest and a `can`.
 *
 * `can`, `preferences` and `icons` are optional, and their absence is the
 * honest default rather than a degraded one: a manifest with no session filters
 * nothing, which is exactly right for a panel with no backend configured.
 *
 * `icons` is the seam that was missing. A server can only *name* an icon, and
 * `lucide-react` is about 1,500 of them, so the map is the fork's — handed in
 * the way `onUploadImage` is, absent by default, and an unknown name draws
 * nothing rather than a placeholder. Resolved here rather than in the two
 * renderers so that both keep reading `entry.icon` and neither can forget
 * wiring it never writes.
 */
export function NavigationProvider({
  sections,
  can,
  preferences,
  icons,
  quickCreate = NOTHING_TO_CREATE,
  status = "ready",
  retry,
  pin,
  shared = NOTHING_SHARED,
  children,
}: {
  sections: NavSection[];
  can?: (capability: string) => boolean;
  preferences?: NavigationPreferences;
  icons?: NavigationIcons;
  quickCreate?: NavEntry[];
  status?: NavigationStatus;
  retry?: () => void;
  pin?: NavPin;
  shared?: SharedOperations;
  children: React.ReactNode;
}) {
  const value = React.useMemo<NavigationValue>(
    () => ({
      sections: resolveNavigation(sections, { can, preferences, icons }),
      // Through the same resolver, so a *Create* menu names its icons the way
      // the tree does.
      quickCreate:
        resolveNavigation([{ key: "create", items: quickCreate }], { can, icons })[0]?.items ??
        NOTHING_TO_CREATE,
      status,
      retry,
      pin,
      shared,
    }),
    [sections, can, preferences, icons, quickCreate, status, retry, pin, shared],
  );

  // Said out loud, once, in development only — the same shape and the same
  // reason as `tour.tsx`'s missing-anchor report. A nav row that lost its
  // glyph is 20px narrower and nothing else, which reads exactly like a fork
  // that supplied no icons on purpose. The two silences it covers are a tree
  // carrying names with no resolver mounted, and a resolver that did not know
  // a name; the message says which, because the fixes differ.
  const missing = unnamedIcons(value.sections);
  const report = missing.join(", ");
  React.useEffect(() => {
    if (!report || process.env.NODE_ENV === "production") return;
    console.error(
      icons
        ? `NavigationProvider: the icons resolver returned nothing for ${report}. ` +
            `Add them to the fork's map, or accept that those rows draw no glyph.`
        : `NavigationProvider: the navigation names icons (${report}) and no ` +
            `\`icons\` resolver was passed, so no row draws one. A server can only ` +
            `send a name; the map from name to component is the fork's.`,
    );
  }, [report, icons]);

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

/**
 * The tree to draw.
 *
 * Falls back to the manifest passed in, so the sidebar renders in a panel that
 * has mounted no provider — which is every fork before it wires one, and the
 * base itself. A hook that threw there would make the navigation registry a
 * thing you have to adopt before the panel runs at all.
 */
export function useNavigation(fallback: NavSection[]): NavSection[] {
  const context = React.useContext(NavigationContext);
  return context?.sections ?? fallback;
}

/** The keys of what the menu holds; nothing at all where no menu is mounted. */
export function useMenuKeys(): ReadonlySet<string> | null {
  const sections = React.useContext(NavigationContext)?.sections;
  return React.useMemo(
    () => (sections ? new Set(navLeaves(sections).map(({ key }) => key)) : null),
    [sections],
  );
}

/** What the shell draws beside the tree: what can be created, and how the tree is doing. */
export function useNavigationState(): Omit<NavigationValue, "sections"> {
  const context = React.useContext(NavigationContext);
  return context ?? { quickCreate: NOTHING_TO_CREATE, status: "ready", shared: NOTHING_SHARED };
}

/**
 * What an entry's screen may change where the operator acts: whether the whole
 * screen is only read there, and whether one operation is refused there.
 */
export function useSharedScreen(key: string | undefined): {
  readOnly: boolean;
  refuses: (operation: { id: string; method: string }) => boolean;
} {
  const context = React.useContext(NavigationContext);
  return React.useMemo(() => {
    const entries = navLeaves(context?.sections ?? []);
    const readOnly = entries.some((entry) => entry.key === key && entry.readOnly === true);
    // Never true of anything for whoever acts in the instance's own organisation.
    const inOneOfSeveral = entries.some((entry) => entry.readOnly === true);
    const { instance, own } = context?.shared ?? NOTHING_SHARED;
    return {
      readOnly,
      refuses: ({ id, method }) =>
        (inOneOfSeveral && instance.includes(id)) ||
        (readOnly && method !== "GET" && !own.includes(id)),
    };
  }, [context?.sections, context?.shared, key]);
}

/** The entry this page belongs to, or nothing for a page the tree does not cover. */
export function useNavPlace(sections: readonly NavSection[]): NavPlace | null {
  // Both are `null` outside a router, which is every component test.
  const pathname = usePathname() as string | null;
  const query = useSearchParams() as URLSearchParams | null;
  return React.useMemo(
    () => findPlace(sections, pathname ?? "", query ?? new URLSearchParams()),
    [sections, pathname, query],
  );
}
