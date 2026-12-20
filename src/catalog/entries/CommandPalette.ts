import type { CatalogMeta } from "../types";

export const commandPaletteEntry: CatalogMeta = {
  name: "CommandPalette",
  importPath: "@/components/ui/command-palette",
  sourcePath: "src/components/ui/command-palette.tsx",
  kind: "composed",
  summary: "One keystroke to every screen and every action an operator reaches for.",
  whenNotToUse:
    "As the only way to reach something. A palette is the fast path for people who already know the panel; a destination that exists nowhere else is a destination a new operator cannot find.",
  keywords: ["command", "palette", "search", "cmdk", "shortcut", "quick", "jump", "spotlight"],
  skills: ["operator-experience", "ux", "a11y-rtl", "i18n", "security-review"],
  related: ["Combobox", "Modal", "EmptyState", "Section"],
  variants: {},
  states: ["default", "loading", "empty", "read-only"],
  /**
   * The palette opens over everything, so the cell stays a button.
   *
   * Twelve open palettes stacked on one page would show nothing about any of
   * them — this is the clearest case for leaving the surface shut on the page
   * and opening it in the gate instead. `read-only` is here with the other
   * two because a fork with no search seam differs from one with it only in
   * what the open palette lists.
   */
  overlay: {
    open: "click",
    // The palette makes no request until something is typed, so an opened
    // palette with an empty box is the same palette in all three states. One
    // letter that matches a local row is enough to put a search out.
    query: "a",
    states: ["loading", "empty", "read-only"],
  },
  props: [
    {
      name: "icon · shortcut",
      type: "ReactNode · string",
      description:
        "On a PaletteItem. A glyph at the row's start, hidden from a reader; and the chord the row is also bound to elsewhere, written as resolveChord takes it (Mod+S). The chord is printed for the platform and announced through aria-keyshortcuts. The palette binds nothing, so name only a chord the source handles. The highlighted row without one shows Enter.",
    },
    {
      name: "items",
      type: "readonly PaletteItem[]",
      required: true,
      description:
        "Destinations derived from the navigation registry and actions a fork adds — one tree, three consumers, so nothing drifts. `kind` separates the two, because pressing Enter on an action does something and on a destination goes somewhere.",
    },
    {
      name: "search",
      type: "PaletteSearch",
      description:
        "Quarkino's GET /admin/search/ — capability-scoped, deep-linked, limit capped at 20 by the spec. A fork without a search endpoint omits this and the resource section is absent rather than empty.",
    },
    {
      name: "session",
      type: "Session | null",
      description:
        "Filters local rows only. Client RBAC is UX; server results arrive already scoped by the only thing entitled to scope them.",
    },
    {
      name: "usageStore",
      type: "PaletteUsageStore",
      default: "localPaletteUsageStore",
      description:
        "Recency and frequency, in the browser because neither backend has anywhere to put them. Recents break ties within a match tier — they never outrank what was typed.",
    },
  ],
  example: `<PanelCommandPalette search={searchResources} session={session}>\n  {children}\n</PanelCommandPalette>`,
};
