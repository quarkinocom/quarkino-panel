"use client";

import * as React from "react";

import {
  resolveNavigation,
  unnamedIcons,
  type NavigationIcons,
  type NavigationPreferences,
  type NavSection,
} from "./registry";

interface NavigationValue {
  sections: NavSection[];
}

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
  children,
}: {
  sections: NavSection[];
  can?: (capability: string) => boolean;
  preferences?: NavigationPreferences;
  icons?: NavigationIcons;
  children: React.ReactNode;
}) {
  const value = React.useMemo<NavigationValue>(
    () => ({ sections: resolveNavigation(sections, { can, preferences, icons }) }),
    [sections, can, preferences, icons],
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
