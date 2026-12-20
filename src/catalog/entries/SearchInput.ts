import type { CatalogMeta } from "../types";

export const searchInputEntry: CatalogMeta = {
  name: "SearchInput",
  importPath: "@/components/ui/search-input",
  sourcePath: "src/components/ui/search-input.tsx",
  kind: "primitive",
  summary:
    "The search box on every list: a magnifier that turns to a spinner while the list loads, a clear button, Escape to clear, Enter to search now, and an optional key that brings the caret here.",
  whenNotToUse:
    "It searches nothing itself: the caller owns the value and decides when it becomes a query — FilterBar debounces against the query and flushes on Enter. For the whole-panel command search, CommandPalette is the surface. For picking one record by typing, Combobox, which draws the list of matches. Name it with a label or aria-label; the placeholder disappears the moment somebody types.",
  keywords: [
    "search",
    "search box",
    "find",
    "filter text",
    "clear search",
    "search field",
    "keyboard shortcut",
    "filter",
  ],
  skills: ["component-standards", "a11y-rtl", "loading-and-feedback", "component-catalog"],
  related: ["FilterBar", "Input", "CommandPalette", "Combobox", "Kbd"],
  // `key` binds `/` and draws it while the box is empty.
  variants: { shortcut: ["none", "key"] },
  states: ["default", "filled", "loading", "disabled"],
  props: [
    {
      name: "value · onValueChange",
      type: "string · (value: string) => void",
      required: true,
      description:
        "Controlled. The box follows the keystroke; the caller decides when it is a query.",
    },
    {
      name: "onSearch",
      type: "(value: string) => void",
      description:
        "Search now — on Enter, and on clearing. A caller that debounces flushes here. Enter inside a form searches rather than submitting the form.",
    },
    {
      name: "loading",
      type: "boolean",
      description: "The magnifier becomes a spinner after the 200ms threshold, and not before.",
    },
    {
      name: "shortcut",
      type: "string",
      description:
        "A key that focuses the box from anywhere: `/` or `Mod+K`. Bound, drawn while empty and declared as aria-keyshortcuts. A bare key is ignored while another field is being typed in.",
    },
  ],
  example: `<SearchInput value={typed} onValueChange={setTyped} onSearch={searchNow} aria-label={t("search")} shortcut="/" />`,
};
