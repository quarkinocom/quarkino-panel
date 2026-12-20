import type { CatalogMeta } from "../types";

export const separatorEntry: CatalogMeta = {
  name: "Separator",
  importPath: "@/components/ui/separator",
  sourcePath: "src/components/ui/separator.tsx",
  kind: "primitive",
  summary: "A rule between two groups of content, with or without something named in it.",
  whenNotToUse:
    'Where whitespace already groups things — a separator that divides nothing is decoration that announces itself. Inside a toolbar the separators belong to Toolbar\'s own entry list, because role="toolbar" promises one tab stop and a row split into two Separator-divided toolbars is two. Inside a menu the three menu components share one rule through menu-parts, so a menu cannot look different depending on how it was opened. And a division that has to state something is an Alert: a label here names a boundary, it does not make a claim.',
  keywords: [
    "divider",
    "rule",
    "line",
    "hr",
    "split",
    "labelled divider",
    "text in the middle of a line",
    "or divider",
    "dashed line",
    "section break",
  ],
  skills: ["design-system", "a11y-rtl", "component-standards"],
  related: ["Section", "Alert", "Toolbar", "Badge"],
  variants: {
    orientation: ["horizontal", "vertical"],
    variant: ["solid", "dashed", "gradient"],
    align: ["start", "center", "end"],
  },
  states: ["default", "minimal", "long"],
  props: [
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description:
        "A vertical rule takes its length from its parent, so the row it divides decides how tall it is.",
    },
    {
      name: "variant",
      type: '"solid" | "dashed" | "gradient"',
      default: '"solid"',
      description:
        "The line's treatment, all three at one weight. A gradient fades to nothing at both ends, which is symmetric and therefore reads the same in either direction.",
    },
    {
      name: "align",
      type: '"start" | "center" | "end"',
      default: '"center"',
      description:
        "Where the content sits along the rule, and ignored without any. Logical in both orientations: on a horizontal rule start is the left in English and the right in Persian; on a vertical one it is the top in both.",
    },
    {
      name: "reveal",
      type: "boolean",
      default: "false",
      description:
        "Draws the rule in from its own centre, once, when it appears — for a boundary that has just arrived where the operator is already looking. CSS, so the global reduced-motion block switches it off with everything else. The matrix below cannot show it: the page mounts once and the entrance is over before anyone scrolls to a cell.",
    },
    {
      name: "children",
      type: "ReactNode",
      description:
        'A label, a Badge, an icon. Their presence is what makes it a labelled divider, and there is deliberately no label or icon prop beside this one. With content the rules either side are decorative and the content is what a screen reader announces — a label placed inside the rule would not be, because ARIA gives role="separator" presentational children.',
    },
    {
      name: "decorative",
      type: "boolean",
      default: "true",
      description:
        "Right almost always. Pass false only where the division carries meaning a screen-reader user would otherwise miss. It applies to the bare rule; with content, the content is already the announcement.",
    },
  ],
  example: `<Separator />\n<Separator orientation="vertical" />\n<Separator variant="dashed" align="start">{t("activity")}</Separator>`,
};
