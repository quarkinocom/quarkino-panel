import type { CatalogMeta } from "../types";

export const comboboxEntry: CatalogMeta = {
  name: "Combobox",
  importPath: "@/components/ui/combobox",
  sourcePath: "src/components/ui/combobox.tsx",
  kind: "primitive",
  // Local options are ranked — the whole label, its start, anywhere in it,
  // then the description — and the matched span is marked in the original
  // text through the search fold. A fetcher's order is the server's.
  summary: "A text input that filters a list, synchronously or from a server.",
  whenNotToUse:
    "A fixed list of a few words is a NativeSelect. Reach for this only when searching, loading asynchronously, choosing several, or rendering more than a line per option. An adornment is decoration and never the message — it is hidden from a screen reader by construction and from a colour-blind reader by hue, so the option's own words have to carry the meaning. And the action row is one row, not a menu: a list with three things to do at the foot of it has stopped being a picker.",
  keywords: [
    "search",
    "autocomplete",
    "typeahead",
    "async",
    "multi select",
    "reference",
    "pick",
    "icon",
    "avatar",
    "create new",
  ],
  skills: ["schema-forms", "data-layer", "loading-and-feedback", "a11y-rtl"],
  related: ["Select", "NativeSelect"],
  /**
   * The union on `value`, which is the only mode this component has.
   *
   * It read `["single", "range"]` until it was corrected. `range` was never a mode —
   * `combobox.tsx` contains the string zero times — and the cell ignored
   * `variant` entirely, so the page drew one grid twice under two headings.
   * A date range is `DatePicker`, which does have the mode and says so.
   */
  /**
   * Two axes, and they are two different kinds of thing on purpose.
   *
   * `mode` is a contract: a discriminated union on `value`, and the whole
   * reason it is declared is that this entry once documented a `range` mode
   * the component has never had while `multiple`, which it does have, appeared
   * nowhere.
   *
   * `list` is what a row holds, and it is an axis rather than a prop mentioned
   * in passing for the same reason: a treatment the cell does not read is a
   * treatment the page draws once under three headings. `Select` reached the
   * same answer from the same source family — `option: ["text", "dot",
   * "icon"]`.
   *
   * Six grids and 24 overlay gestures, where there were two and eight. The
   * budget in `e2e/catalogue.spec.ts` is `combinations × overlay.states`, so it
   * already scales; this entry is now the most expensive in that sweep, ahead
   * of `Popover`'s eighteen, and that is the cost of the treatments being
   * checkable at all rather than an oversight.
   */
  variants: {
    mode: ["single", "multiple"],
    list: ["plain", "adorned", "action"],
  },
  states: [
    "default",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "loading",
    "empty",
    "error",
    "disabled",
    "read-only",
    "overflow",
    "long",
  ],
  /**
   * The four the listbox holds.
   *
   * Every outcome of the fetcher is drawn inside the open listbox, and the
   * closed control is the same control whichever of them is waiting there.
   * The trigger stays a trigger and the gate does the clicking.
   */
  overlay: {
    open: "click",
    states: ["loading", "empty", "error", "long"],
  },
  formControl: {},
  props: [
    {
      name: "max / maxVisibleChips / showCount",
      type: "number · number · boolean",
      description:
        "Multiple mode. max refuses further options and says why at the top of the list. maxVisibleChips collapses the rest into a counted chip that opens the list. showCount is a readout, «۳ از ۵ انتخاب شده است», in the field's description.",
    },
    {
      name: "minChars",
      type: "number",
      default: "0",
      description:
        "Async only: how many characters a search needs before the fetcher runs. Below it the list says how many to type.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "The value is shown, not collected. Not `disabled`: the box, the chips and the tab stop stay, the list never opens, and nothing that only removes a chip is drawn. Inherited from an enclosing FormField when it is not passed.",
    },
    {
      name: "adornment",
      type: "React.ReactNode",
      description:
        "On a ComboboxOption: a dot, an icon or an avatar at the start of the row. The component draws it in the closed control and in the chips too, so nothing is rendered twice and the two cannot disagree. Hidden from the accessible name — decoration, never the message.",
    },
    {
      name: "action",
      type: "{ label: string; onSelect: (query: string) => void; icon?: ReactNode }",
      description:
        "A row at the foot of the list that acts instead of choosing — create the thing you just typed. It is a row of the listbox rather than a button beneath it, because focus never leaves the input; it is last in the arrow ring, and it is the active row when nothing matched. `onSelect` gets the query, so the form it opens starts filled in.",
    },
    {
      name: "options",
      type: "ComboboxOption[]",
      description: "Synchronous options. Mutually exclusive with fetcher.",
    },
    {
      name: "fetcher",
      type: "(args: { query, limit, signal }) => Promise<ComboboxOption[]>",
      description:
        "The async contract the schema-form REFERENCE field is built on. `signal` aborts a superseded keystroke; `limit` sends the render cap to the server.",
    },
    {
      name: "multiple",
      type: "boolean",
      default: "false",
      description:
        "Choose several. A discriminated union: `value` becomes `string[]` and `onValueChange` takes one. Selections render as removable chips, and Backspace on an empty input takes the last one back.",
    },
    {
      name: "selectedOptions",
      type: "ComboboxOption[]",
      description: "Labels for values already held — a record being edited has an id, not a label.",
    },
    {
      name: "maxVisibleOptions",
      type: "number",
      default: "100",
      description: "The cap. The list says when it has capped rather than truncating silently.",
    },
  ],
  example: `<Combobox\n  fetcher={({ query, limit, signal }) => search(query, limit, signal)}\n  action={{ label: t("create"), onSelect: (query) => openCreateForm(query) }}\n  value={owner}\n  onValueChange={setOwner}\n/>`,
};
