/**
 * Everything that identifies the product this panel is built for.
 *
 * **This is the fallback, not the source of truth.** Branding can also arrive
 * at runtime from a config endpoint — Quarkino Core serves one — and `src/lib/branding/load.ts` merges whatever it gets over the
 * values here. A fork with no config endpoint uses only this file, which is a
 * supported arrangement rather than a degraded one.
 *
 * So: still the single place a second panel edits to rebrand statically, and
 * still the thing that answers when nothing else does. Nothing else in the
 * codebase should hardcode a product name, tagline, logo path or copyright
 * holder — read it from `useBranding()` instead.
 */

export type BrandLogo = {
  /** Square mark. Used on its own wherever space is tight (collapsed sidebar, favicon). */
  mark: string;
  /** Rendered width/height of the mark in the sidebar and header lockups. */
  markSize: number;
  /** Overrides the bundled `icon.png` when configuration supplies one. */
  favicon?: string;
};

export type Brand = {
  /** Product name, shown next to the mark and used in page titles. */
  name: string;
  /** One line under the logo on the sign-in screen. */
  tagline: string;
  /** Appended to every page title, e.g. "Calendar | Quarkino". */
  titleTemplate: string;
  /** Fallback <title> and default meta description for the site. */
  defaultTitle: string;
  description: string;
  /** Named in the footer next to the year. */
  copyrightHolder: string;
  logo: BrandLogo;
};

export const fallbackBrand: Brand = {
  name: "Quarkino",
  tagline: "Admin panel for the Quarkino platform",
  titleTemplate: "%s | Quarkino",
  defaultTitle: "Quarkino Admin",
  description: "Administration panel for the Quarkino platform.",
  copyrightHolder: "Quarkino",
  logo: {
    mark: "/images/logo/quarkino-mark.png",
    markSize: 32,
  },
};
