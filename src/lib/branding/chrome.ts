/**
 * The colour a browser paints around the panel — the phone's status bar, a
 * mobile browser's toolbar — per scheme.
 *
 * It is the header's colour, `--app-surface`, so the bar and the panel's own
 * header read as one strip. Without it a mobile browser painted its default
 * white over the dark theme.
 *
 * **Literal, because a `<meta>` cannot read a custom property**, and so held to
 * `globals.css` by `tests/lib/chrome-colors.test.ts`: change the surface there
 * and that test names this file. The brand does not move these — its one
 * colour is `primary`, an accent, and a bar of accent over every page is a
 * strip of brand rather than chrome. The brand's colour goes in the manifest's
 * `theme_color` (`src/app/manifest.ts`), which is where a platform uses it.
 */
export const CHROME_COLORS = {
  light: "#ffffff",
  dark: "#141b2b",
} as const;

/**
 * The manifest's `theme_color` when the brand sends no primary: the base's own,
 * `--color-brand-500`, held to `globals.css` by the same test.
 */
export const BASE_PRIMARY = "#4f46e5";
