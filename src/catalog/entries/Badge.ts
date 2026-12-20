import type { CatalogMeta } from "../types";

export const badgeEntry: CatalogMeta = {
  name: "Badge",
  importPath: "@/components/ui/badge",
  sourcePath: "src/components/ui/badge.tsx",
  kind: "primitive",
  summary: "A small label carrying a status, a count, a person or a filter somebody can drop.",
  whenNotToUse:
    "Still not a button. A badge is read; only its remove control is pressed, and a token whose whole surface does something is a Button. Where a record has got to is StatusChip, which requires its tone and draws a shape per tone — a badge that says “failed” in red and nothing else has signalled by colour alone. A removable badge may not sit inside another control either: a button within a button is invalid and the inner one is unreachable, so a chip belongs in a static row. And the chips inside Combobox’s multiple mode stay Combobox’s — they are part of a listbox’s value and carry its Backspace behaviour, not a token somebody dropped onto a page.",
  keywords: [
    "status",
    "tag",
    "chip",
    "label",
    "count",
    "pill",
    "token",
    "filter chip",
    "removable chip",
    "dismissible tag",
    "applied filter",
    "person chip",
    "assignee chip",
    "avatar and name",
    "pending badge",
    "outline badge",
  ],
  skills: ["design-system", "ux", "a11y-rtl", "responsive", "i18n"],
  related: ["Alert", "StatusChip", "Avatar", "Spinner", "FilterBar", "Combobox"],
  variants: {
    variant: ["subtle", "solid", "outline"],
    tone: ["neutral", "info", "progress", "success", "warning", "danger"],
    size: ["sm", "md"],
  },
  states: [
    "default",
    "hover",
    "focus-visible",
    "active",
    "disabled",
    "loading",
    "long",
    "overflow",
  ],
  props: [
    {
      name: "tone",
      type: "StatusTone",
      default: '"neutral"',
      description:
        "Decoration, and neutral by default so colour is never load-bearing. Anything that is a state belongs in StatusChip, which draws a shape per tone.",
    },
    {
      name: "variant",
      type: '"subtle" | "solid" | "outline"',
      default: '"subtle"',
      description:
        "Solid is the fill with the ink measured to be readable on it — not white, which fails on four of the six. Outline is a border in the tone over whatever ground the badge is on, for a row of tokens dense enough that six tinted fills would be a stripe; its ink clears AA on all four grounds in both themes, worst case 4.91.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description:
        "Two values, because a badge is already the smallest thing on a screen and a third step nobody can tell from its neighbours is an axis that documents nothing.",
    },
    {
      name: "media",
      type: "ReactNode",
      description:
        "Something round and taller than the text, hugging the leading edge — an Avatar at xsmall, a Spinner at sm, a status dot. It sets the badge's height and shrinks the leading padding, which is what startIcon must not do: a glyph sits in the text's flow at the size of the text.",
    },
    {
      name: "startIcon / endIcon",
      type: "ReactNode",
      description:
        "A glyph in the text's flow, mirrored with the writing direction. Decoration — give it aria-hidden, because the word beside it already says the same thing.",
    },
    {
      name: "onRemove",
      type: "() => void",
      description:
        "Adds a remove control at the inline end and makes the badge a chip. Removing is the caller's, and so are the two things that follow from it: any animation, because a component cannot animate its own unmount and the presence wrapper has to go around the list; and the focus rescue, because pressing the control unmounts it and the browser then drops focus on <body>. Take removeRef, decide at press time which control takes over — the next chip, the one before, your own clear-all — and focus it once the new list has landed. MediaField and Pagination are the worked examples.",
    },
    {
      name: "removeLabel",
      type: "string",
      description:
        "Required beside onRemove, as a union rather than as a convention, so an icon-only control cannot ship without a name. Say what goes — “Remove the Alpha filter”, not “Remove”.",
    },
    {
      name: "removeRef",
      type: "Ref<HTMLButtonElement>",
      description:
        "The remove control itself, so the list can move focus onto a surviving one after this chip goes. Without it the keyboard lands on <body> and the next Tab starts again at the top of the page — which is what a keyboard-only walk of this entry found before the prop existed.",
    },
    {
      name: "removeDisabled",
      type: "boolean",
      default: "false",
      description:
        "The chip stays. Offering the control and refusing it says something a missing control does not: that this one is normally removable and is not right now.",
    },
  ],
  example: `<ul className="flex flex-wrap items-center gap-2">
  {applied.map((filter) => (
    <li key={filter.id}>
      <Badge
        variant="outline"
        onRemove={() => drop(filter.id)}
        removeLabel={t("remove-filter", { name: filter.label })}
        removeRef={register(filter.id)}
      >
        {filter.label}
      </Badge>
    </li>
  ))}
</ul>`,
};
