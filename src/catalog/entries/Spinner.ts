import type { CatalogMeta } from "../types";

export const spinnerEntry: CatalogMeta = {
  name: "Spinner",
  importPath: "@/components/ui/spinner",
  sourcePath: "src/components/ui/spinner.tsx",
  kind: "primitive",
  summary: "The one indeterminate glyph, composed by every other indicator.",
  whenNotToUse:
    "Alone, almost never. The decision table in loading-and-feedback names five situations and a bare spinner is the right answer to none of them.",
  keywords: ["loading", "busy", "wait", "progress", "indeterminate"],
  skills: ["loading-and-feedback", "a11y-rtl"],
  related: ["Skeleton", "InlineRefresh", "Section"],
  // `label` is an axis rather than a prop nobody draws. The two modes look
  // identical and that is the point: with a label this is `role="status"` with
  // an accessible name, without one it is `aria-hidden` decoration, and until
  // recently the cell passed only `size` — so the mode carrying the whole
  // accessibility contract was in front of no gate. axe found no status to
  // check, the style baseline recorded no line for it, and the shape gate
  // cannot compare what is never rendered.
  //
  // `visible` is the third mode, and the only one that looks
  // different: the words drawn beside the glyph, for a wait that is the
  // subject of its region. `hidden` is the old `shown` — named, and not drawn.
  variants: { size: ["xs", "sm", "md", "lg"], label: ["none", "hidden", "visible"] },
  states: ["default"],
  props: [
    {
      name: "label",
      type: "string",
      description:
        "What the spinner is waiting for. With it the spinner is role=status with an accessible name; without it, aria-hidden decoration — which is right inside a control that already announces aria-busy, because two announcements for one wait is worse than none. The none and hidden modes are meant to look identical: the difference is what is said, not what is drawn.",
    },
    {
      name: "showLabel",
      type: "boolean",
      default: "false",
      description:
        "Draw the label beside the glyph as well. For a wait that is the whole of its region; inside a control that already names the wait it is the same words twice.",
    },
    {
      name: "size",
      type: '"xs" | "sm" | "md" | "lg"',
      default: '"md"',
      description: "xs is 12px, for inside a small button or a chip.",
    },
  ],
  example: `<Spinner size="sm" label={t("loading-results")} showLabel />`,
};
