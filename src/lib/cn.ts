import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The design system's own utility names, taught to tailwind-merge.
 *
 * tailwind-merge decides which of two classes wins by sorting each into a group
 * it knows. It knows Tailwind's default scales and nothing else — so a token
 * this repo added lands in whichever group its *prefix* suggests, and the
 * prefix is often the wrong one. `text-theme-sm` is a font size; tailwind-merge
 * read it as a text colour, decided it conflicted with `text-foreground-muted`
 * on the same element, and dropped it.
 *
 * That was live: accordion triggers and bodies were authored `text-theme-sm`
 * and rendered at 16px, because `cn()` had silently removed the size. Nothing
 * failed — not the build, not a check, not the class string in the source. It
 * was found only by reading a computed style in the browser, which is why
 * `qa-qc` says to.
 *
 * `tests/design-system/class-merge.test.ts` now asserts every name below
 * survives a merge with its neighbour, so adding a token to `globals.css`
 * without adding it here fails rather than quietly shrinking some text.
 */
const FONT_SIZES = [
  "theme-xs",
  "theme-sm",
  // Declared for `.editor-surface h3`, which had been reading it since the
  // editor was built while nothing declared it.
  "theme-lg",
  "theme-xl",
  "title-sm",
  "title-md",
  "title-lg",
  "title-xl",
  "title-2xl",
];

const SHADOWS = [
  "theme-xs",
  "theme-sm",
  "theme-md",
  "theme-lg",
  "theme-xl",
  "focus-ring",
  "tooltip",
  "datepicker",
];

/** Border widths the Tailwind scale has no step for; see globals.css. */
const BORDER_WIDTHS = ["control", "indicator"];

/**
 * The four corner roles, which tailwind-merge cannot infer.
 *
 * Measured before the rename rather than after: `twMerge("rounded-lg",
 * "rounded-2xl")` returns `rounded-2xl`, because both are on Tailwind's own
 * scale and it knows the group. `twMerge("rounded-control", "rounded-surface")`
 * returned **both** — so a call site overriding a component's corner would have
 * shipped two radius classes and let stylesheet order decide, which is
 * `text-theme-sm` exactly.
 *
 * Every side and corner variant has to be listed too. tailwind-merge keys
 * `rounded-t-*` and `rounded-ss-*` as their own groups, so teaching it the bare
 * form leaves `rounded-t-control` fighting `rounded-t-surface`.
 */
const RADII = ["mark", "control", "panel", "surface"];
const RADIUS_SIDES = ["s", "e", "t", "b", "ss", "se", "es", "ee"];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: FONT_SIZES }],
      shadow: [{ shadow: SHADOWS }],
      "border-w": [{ border: BORDER_WIDTHS }],
      rounded: [{ rounded: RADII }],
      ...Object.fromEntries(
        RADIUS_SIDES.map((side) => [`rounded-${side}`, [{ [`rounded-${side}`]: RADII }]]),
      ),
      "max-h": [{ "max-h": ["sheet"] }],
      "max-w": [{ "max-w": ["sheet"] }],
      blur: [{ blur: ["scrim"] }],
      "backdrop-blur": [{ "backdrop-blur": ["scrim"] }],
    },
  },
});

/**
 * Merges class names, with later Tailwind utilities winning over earlier ones.
 *
 * Every component takes `className` last and passes it through here, so a caller
 * can override a default without fighting specificity — `cn("px-4", "px-6")`
 * yields `px-6`, not both.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Exported for the test that keeps this list and `globals.css` in step. */
export const customClassNames = {
  fontSize: FONT_SIZES.map((name) => `text-${name}`),
  shadow: SHADOWS.map((name) => `shadow-${name}`),
  borderWidth: BORDER_WIDTHS.map((name) => `border-${name}`),
  maxHeight: ["max-h-sheet"],
  maxWidth: ["max-w-sheet"],
  blur: ["blur-scrim", "backdrop-blur-scrim"],
  radius: [
    ...RADII.map((name) => `rounded-${name}`),
    ...RADIUS_SIDES.flatMap((side) => RADII.map((name) => `rounded-${side}-${name}`)),
  ],
};
