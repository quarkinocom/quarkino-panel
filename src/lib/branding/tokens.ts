import {
  AA_NORMAL_TEXT,
  composite,
  contrastRatio,
  mix,
  parseHex,
  readableStep,
  shiftUntil,
  toHex,
  type Rgba,
} from "@/lib/branding/contrast";
import { RADIUS_ROLES, type RemoteBranding } from "@/lib/branding/validate";

/**
 * Turns validated branding into the override block.
 *
 * It writes to the same custom properties `globals.css` marks as
 * `THE OVERRIDE SURFACE` — the ones a fork edits by hand. That is the point:
 * runtime branding and fork branding use one mechanism, so a value that works
 * in one works in the other, and there is no second theming system to keep in
 * step.
 *
 * Both `:root` and `.dark` are written, and which tokens go where is the
 * decision worth reading: a brand colour is one value in both themes, but a
 * *subtle* fill of that colour is not. So `primary` is taken from config and
 * `primary-subtle` is derived from it per theme — the config never learns that
 * themes exist.
 */
export function brandingToCss(branding: RemoteBranding): string {
  const shared: string[] = [];

  if (branding.palette?.primary) {
    const primary = branding.palette.primary;
    shared.push(`--app-primary:${primary}`);
    shared.push(`--app-ring:${primary}`);
    // The ink first, because it decides the hover. One ink for two fills, and
    // both fills on the same side of it — a rule, and the reason the
    // hover cannot simply be a step in whichever direction looks nice.
    const ink = inkFor(primary);
    shared.push(`--app-on-primary:${toHex(ink)}`);
    shared.push(`--app-primary-hover:${hoverFor(primary, ink, branding.palette.primaryHover)}`);
  } else if (branding.palette?.primaryHover) {
    // A hover with no primary is a fork changing one half of a pair. There is
    // nothing to measure it against but the base's own resting fill, which it
    // is not being asked to replace, so it is passed through as configured.
    shared.push(`--app-primary-hover:${branding.palette.primaryHover}`);
  }

  // The corner language, by role. These are the names `@theme static`
  // declares; writing `--radius-lg` here, as this did until the roles landed,
  // sets a custom property nothing reads, and the fork's corners quietly stay
  // the base's. `tests/lib/branding.test.ts` holds every emitted `--radius-*`
  // against the stylesheet so that cannot happen silently again.
  //
  // `item` and `dialog` follow the role beside them when a config does not name
  // them. A brand that sets a 4px control and keeps the base's 8px menu row
  // would have rows rounder than its buttons.
  const radius = branding.radius ?? {};
  const corners = {
    ...radius,
    item: radius.item ?? radius.control,
    dialog: radius.dialog ?? radius.surface,
  };
  for (const role of RADIUS_ROLES) {
    const value = corners[role];
    if (value) shared.push(`--radius-${role}:${value}`);
  }

  // The stack is appended to the vendored faces rather than replacing them, so
  // a fork that names a display face still gets Vazirmatn for Persian glyphs
  // the display face does not carry.
  if (branding.fontStack) {
    shared.push(
      `--app-font:${branding.fontStack},var(--font-latin),var(--font-latin-ext),var(--font-persian),ui-sans-serif,system-ui,sans-serif`,
    );
  }

  const blocks: string[] = [];
  if (shared.length) blocks.push(`:root{${shared.join(";")};}`);

  // The subtle fill is derived, not configured, and derived *per theme*.
  //
  // This block exists because of a real mistake: writing only `:root` looked
  // safe, but this stylesheet is emitted after globals.css, and `:root` and
  // `.dark` have equal specificity — so source order decided, and a light
  // green sent by a config endpoint landed in the dark panel too. Deriving it
  // from the primary in each theme means the config never has to know a theme
  // exists.
  if (branding.palette?.primary) {
    const primary = branding.palette.primary;
    for (const theme of ["light", "dark"] as const) {
      const { selector, subtle } = GROUNDS[theme];
      const rule =
        `${selector}{--app-primary-subtle:${subtle(primary)};` +
        `--app-primary-strong:${readableAccent(primary, theme)};}`;
      // Dark is a screen theme: on paper the tokens are the light ones,
      // and this rule would otherwise hand a printed page the dark accent —
      // the one made to read on near-black — on white.
      blocks.push(theme === "dark" ? `${SCREEN_ONLY}{${rule}}` : rule);
    }
  }

  return blocks.join("");
}

/**
 * The two grounds a fork cannot change, and the mix each theme moves towards.
 *
 * Copied out of `globals.css` rather than read from it — this runs on a
 * request, and parsing a stylesheet per request to learn two constants would
 * be silly. `tests/lib/branding.test.ts` asserts they still match the
 * stylesheet, so the copy cannot rot quietly.
 */
const GROUNDS = {
  light: {
    selector: ":root",
    background: "#f5f6f8",
    surface: "#ffffff",
    /** A darkened accent is what stays readable on a light panel. */
    towards: "#000000",
    subtle: (primary: string) => `color-mix(in srgb,${primary} 12%,#fff)`,
    subtleMix: { ratio: 0.12, under: "#ffffff" },
  },
  dark: {
    selector: ".dark",
    background: "#0c111d",
    surface: "#141b2b",
    towards: "#ffffff",
    // Translucent, so it takes whichever surface it lands on. Measured against
    // both below, because "readable on the fill" has to mean on either.
    subtle: (primary: string) => `color-mix(in srgb,${primary} 22%,transparent)`,
    subtleMix: { ratio: 0.22, under: null },
  },
} as const;

/**
 * The two inks the panel has for a solid fill, from `globals.css`.
 *
 * White and the near-black `--color-gray-950`, and there are only two because
 * an ink on a coloured fill is not a colour anybody picks — the status roles
 * already make the same choice, and `--app-on-danger` is the one of the four
 * that differs between themes purely because the fill under it moved.
 *
 * `tests/lib/branding.test.ts` holds both against the stylesheet, the same way
 * it holds the grounds.
 */
const INKS = ["#ffffff", "#0c111d"] as const;

/**
 * The step between a resting fill and its hover, as a contrast ratio.
 *
 * **The base's own, measured rather than picked.** In light `--app-primary`
 * is `brand-500` and `--app-primary-hover` is `brand-700`, and those two
 * measure **1.35:1** against each other. A derived hover
 * that reproduces the relationship the panel already ships is a defensible
 * default in a way that a round number is not.
 *
 * Rounded **down**, and the first draft did not: at 1.35 the rule derived from
 * the base's own pair rejected the base's own pair, so a config that sent
 * exactly the base's own pair had its correct hover replaced by a
 * derived one. A threshold taken from a measurement has to admit the thing it
 * was measured on.
 */
const HOVER_SEPARATION = 1.34;

/**
 * The ink a configured primary will be read through.
 *
 * **The better of the two, not the first that clears the bar**, and the
 * difference matters in a band: a fill whose relative luminance sits between
 * about 0.18 and 0.21 fails 4.5:1 under *both* inks, bottoming out near 4.3:1.
 * The panel does not move the brand colour to fix that — a config's `primary`
 * is the one value the endpoint exists to set, and correcting it would hand
 * the fork back a colour it did not ask for. So the ink is the best available
 * and the shortfall is the fork's to know about; what is corrected is the
 * *hover*, below, which is a value the config need never have sent.
 *
 * This is the answer to the third question, and it is deliberately not
 * "leave `--app-on-primary` pinned to white": white is right for the base's
 * indigo and wrong for a yellow brand at 1.3:1, and the token exists to say so.
 */
function inkFor(primary: string): Rgba {
  const fill = parseHex(primary);
  const white = parseHex(INKS[0])!;
  if (!fill) return white;
  const opaque = composite(fill, parseHex(GROUNDS.light.background)!);
  // Strictly greater, so a tie keeps the earlier ink — what a stable sort by
  // contrast, highest first, used to pick.
  return INKS.map((ink) => parseHex(ink)!).reduce(
    (best, ink) => (contrastRatio(ink, opaque) > contrastRatio(best, opaque) ? ink : best),
    white,
  );
}

/**
 * The hover fill: the configured one where it works, and a derived one where
 * it does not — including where there is none.
 *
 * Three things were wrong here and they are one fix. A config that sent
 * `primary` and no `primaryHover` kept **the base's indigo**, so a teal brand
 * had a teal button that turned indigo under the pointer, and that is the
 * loudest of the three because it is the ordinary case: both fields are
 * optional. A configured hover was written through unmeasured, which is the
 * runtime twin of the defect fixed in the stylesheet — dark's own hover
 * read 2.9:1 under white for as long as the theme existed. And neither was
 * held against the ink that would actually be read on it.
 *
 * **The direction is the ink's, not the theme's.** Away from the ink is the
 * side that can only improve the reading, so it is tried first; the fallback
 * is towards the ink with the 4.5 guard still on, which is what a near-black
 * brand needs — darkening it further separates from nothing. If neither
 * reaches the separation the primary is returned unchanged: a hover nobody can
 * see is a smaller lie than a hover that is a different brand, and it is the
 * same call `readableAccent` makes one token over.
 */
function hoverFor(primary: string, ink: Rgba, configured?: string): string {
  const fill = parseHex(primary);
  if (!fill) return configured ?? primary;
  const resting = composite(fill, parseHex(GROUNDS.light.background)!);

  const usable = (candidate: Rgba) =>
    contrastRatio(ink, candidate) >= AA_NORMAL_TEXT &&
    contrastRatio(candidate, resting) >= HOVER_SEPARATION;

  // A configured hover is kept whenever it works. The endpoint asked for a
  // specific colour and this only replaces one it cannot honour.
  const asked = configured ? parseHex(configured) : null;
  if (asked && usable(composite(asked, parseHex(GROUNDS.light.background)!))) return configured!;

  // Both directions, and the smaller move wins. Away from the ink can only
  // help the reading, so it is the one to prefer at equal cost — but it is not
  // free: for a yellow brand, lighter reaches the separation only at pure
  // white, while darker is there in three steps.
  const candidates = [parseHex("#000000")!, parseHex("#ffffff")!]
    .map((direction) => shiftUntil(resting, direction, usable))
    .filter((found) => found !== null)
    .sort((a, b) => a.shift - b.shift);

  return toHex(candidates[0]?.colour ?? resting);
}

/**
 * The accent, as text, in one theme — measured rather than assumed.
 *
 * `--app-primary-strong` is the family's readable text step, and after the change it
 * is what the active tab, the reference link, the date picker's "today", the
 * active bottom-nav item and three menu utilities are painted with. Leaving it
 * bound to the base's palette meant a fork that re-branded to teal got teal
 * buttons and **indigo text** — which is not a contrast defect, it is the
 * wrong hue, and no gate in this repo could see it.
 *
 * A fixed mix would not do. The two colours that break it break it in opposite
 * directions: a yellow-green needs darkening by half before it is readable on
 * white, and a navy needs no darkening at all, while in dark the navy needs
 * lightening by 40% and the yellow-green needs none. So the shift is searched
 * for, smallest first, because every step taken is brand hue given away.
 *
 * **The fallback.** If nothing clears the bar the configured colour is used
 * unchanged: a wrong-but-readable step would be a lie about the brand, and an
 * unreadable one is a lie about the panel — but the third option, refusing to
 * emit anything, leaves the base's indigo, which is the defect this fixes. The
 * search cannot fail against these grounds (pure black clears 21:1 on white),
 * and the branch exists so that a fork changing the grounds gets the colour it
 * asked for rather than silently getting the base's.
 */
function readableAccent(primary: string, theme: "light" | "dark"): string {
  const ground = GROUNDS[theme];
  const colour = parseHex(primary);
  if (!colour) return primary;

  const background = parseHex(ground.background)!;
  const surface = parseHex(ground.surface)!;
  // A configured colour may carry alpha; it is text on a panel either way, so
  // it is measured as it will be seen.
  const opaque = composite(colour, background);

  const grounds = [background, surface];
  const { ratio, under } = ground.subtleMix;
  // The subtle fill is one of the grounds, because `text-primary-strong` on
  // `bg-primary-subtle` is the pairing this token exists for.
  if (under) grounds.push(mix(opaque, parseHex(under)!, ratio));
  else grounds.push(mix(opaque, background, ratio), mix(opaque, surface, ratio));

  const step = readableStep(opaque, parseHex(ground.towards)!, grounds);
  return step ? toHex(step) : primary;
}

/**
 * Every character this function can emit, as a set.
 *
 * Used by `scripts/check-branding.mjs` to assert the output alphabet rather
 * than only checking known-bad inputs: a payload nobody thought of still
 * cannot introduce a character outside this set.
 */
export const CSS_OUTPUT_ALPHABET = /^[a-z0-9#(),.:;{}_%"@\- ]*$/i;

/**
 * The one at-rule this function writes, and the only place `@` may appear in
 * its output. `@` joined the alphabet for it, which widens the set a
 * hostile payload would need to stay inside — so `atRulesAreOurs` holds the
 * narrower claim: every `@` in the output is the start of exactly this.
 */
export const SCREEN_ONLY = "@media not print";

export function atRulesAreOurs(css: string): boolean {
  return css.split("@").length - 1 === css.split(SCREEN_ONLY).length - 1;
}
