import type { CatalogMeta } from "../types";

export const collapsibleEntry: CatalogMeta = {
  name: "Collapsible",
  importPath: "@/components/ui/collapsible",
  sourcePath: "src/components/ui/collapsible.tsx",
  kind: "primitive",
  summary: "One section that opens and closes.",
  whenNotToUse:
    "Several sections where only one should be open is an Accordion. Use this when there is exactly one thing to reveal. Not for the rule between a header and its panel either: put a border on the *panel* and it is on screen exactly while the panel is, which is why there is no prop for one.",
  keywords: [
    "expand",
    "advanced options",
    "show more",
    "toggle section",
    "disclosure",
    "chevron",
    "header row",
  ],
  skills: ["component-standards", "a11y-rtl"],
  related: ["Accordion", "TreeView", "DataTable"],
  variants: {
    appearance: ["bare", "row"],
  },
  states: ["default", "focus-visible"],
  props: [
    {
      name: "keepMounted",
      type: "boolean",
      description:
        "On CollapsibleContent. Keep the content, and what was typed into it, while closed. The closed panel is inert and invisible at no height, so it is out of the tab order and the accessibility tree. Opt-in: most panels hold nothing.",
    },
    {
      name: "openLabel",
      type: "ReactNode",
      description:
        "On CollapsibleTrigger. What the trigger says while open — Show / Hide. aria-expanded still carries the state.",
    },
    {
      name: "open",
      type: "boolean",
      description:
        "The reason to use this over `{open && …}` is that the trigger gets aria-expanded and aria-controls.",
    },
    {
      name: "appearance",
      type: '"bare" | "row"',
      description:
        "On the trigger. `bare` is the unstyled primitive and stays the default. `row` is the header shape every real call site turned out to want — the whole width is the control, the label starts it, the marker ends it. Both get the focus ring; the bare primitive shipped without one.",
    },
    {
      name: "marker",
      type: '"block" | "inline" | "none"',
      description:
        "On the trigger. `block` turns a half circle — down when shut, up when open — and needs no mirror, which is why it is the default. `inline` points along the reading direction while shut and turns to face down when open; it says *this contains things* rather than *there is more below*, and it mirrors — `TreeView` is where that axis is demonstrated. Defaults to `block` under `row` and to `none` under `bare`, so nothing gains a glyph it did not ask for.",
    },
  ],
  example: `<Collapsible open={open} onOpenChange={setOpen}>\n  <CollapsibleTrigger>Advanced</CollapsibleTrigger>\n  <CollapsibleContent>…</CollapsibleContent>\n</Collapsible>`,
};
