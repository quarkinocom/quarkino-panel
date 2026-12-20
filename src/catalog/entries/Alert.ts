import type { CatalogMeta } from "../types";

export const alertEntry: CatalogMeta = {
  name: "Alert",
  importPath: "@/components/ui/alert",
  sourcePath: "src/components/ui/alert.tsx",
  kind: "primitive",
  summary: "A persistent message in the page.",
  whenNotToUse:
    "The outcome of an action the operator just took is a Toast. An Alert is for a condition that stays true.",
  keywords: ["message", "banner", "warning", "notice", "info", "error", "danger"],
  skills: ["loading-and-feedback", "ux", "a11y-rtl"],
  related: ["Toast", "Section", "StatusChip"],
  // `affordance` is an axis rather than a documented prop because what it
  // changes is drawn: until recently an alert could only offer an anchor, and the
  // matrix showed four tones of a banner with nothing to do about them.
  variants: { variant: ["success", "warning", "danger", "info"], affordance: ["none", "action"] },
  states: ["default"],
  props: [
    {
      name: "variant",
      type: '"success" | "warning" | "danger" | "info"',
      required: true,
      description:
        "Four of StatusChip's six tones, so the panel has one vocabulary. Each draws a different shape, never a recoloured one.",
    },
    { name: "title", type: "string", required: true, description: "One line." },
    {
      name: "message",
      type: "ReactNode",
      required: true,
      description:
        "A sentence is drawn as a paragraph; anything else — a list, a command — in a block, so a list is never inside a <p>. No role: an alert states a condition that stays true, and a live region on something present at load either says nothing or says it again on every render. An event is a Toast.",
    },
    {
      name: "link",
      type: "{ href: string; text: string }",
      description:
        "Both halves or neither. The text has no default, because a default would be in English.",
    },
    {
      name: "action",
      type: "{ label: string; onSelect: () => void }",
      description:
        "A remedy the operator can take here, without leaving the page — the non-navigating twin of link. One, and not a list: two competing buttons in a banner that persists is an Accept/Reject pair, which is a decision about a record and belongs on the record. label is required for the reason link.text is.",
    },
  ],
  example: `<Alert variant="warning" title={t("quota-title")} message={t("quota-body")} />`,
};
