import type { CatalogMeta } from "../types";

export const splitViewEntry: CatalogMeta = {
  name: "SplitView",
  importPath: "@/components/ui/split-view",
  sourcePath: "src/components/ui/split-view.tsx",
  kind: "layout",
  fullWidth: true,
  summary: "Two panes that share a length, and a divider somebody moves.",
  whenNotToUse:
    "For a panel that floats, moves and stacks over the page, which is WindowProvider: that model has four numbers per window, six windows at once and geometry clamped by the far edge, and this one has a single fraction. For a record's own page, which is DetailShell — header, actions, tabs and a metadata column, with the tab in a search param so the base does not dictate a fork's routes. For a panel that covers rather than shares, which is Sheet. For a pane that only needs to scroll, which is ScrollArea, and for one that only needs to fold away, which is Collapsible. And not where the second pane is the point: a split gives the detail half a column, and a record somebody has to read properly wants a page.",
  keywords: [
    "split",
    "resizable",
    "panes",
    "master detail",
    "two column",
    "divider",
    "separator",
    "drag",
    "layout",
    "inbox",
  ],
  skills: ["a11y-rtl", "responsive", "component-standards", "window-manager"],
  related: ["WindowProvider", "DetailShell", "Sheet", "ScrollArea"],
  variants: { orientation: ["horizontal", "vertical"] },
  states: ["default", "minimal", "long", "overflow"],
  props: [
    {
      name: "start",
      type: "React.ReactNode",
      required: true,
      description:
        "The pane on the inline start, or on top when vertical. Its size is the one the divider sets; the other pane takes what is left, because two numbers that must add to one is one number and a chance to disagree.",
    },
    {
      name: "end",
      type: "React.ReactNode",
      required: true,
      description: "The other pane.",
    },
    {
      name: "names",
      type: "{ start: string; end: string }",
      required: true,
      description:
        "What each pane is called, translated by the caller. Required, because the divider's accessible name is built from them and a separator announced as 'Resize' tells a screen-reader user which of nothing. The same reason SortableList requires a name per row.",
    },
    {
      name: "size",
      type: "number",
      description:
        "Where the divider sits, as the first pane's fraction of the whole — 0.4, not '40%' and not 320. A pixel split stops meaning the same thing the moment the window is resized. Controlled: pass it with onSizeChange, or leave both out and the component keeps it.",
    },
    {
      name: "defaultSize",
      type: "number",
      default: "0.5",
      description:
        "Where it starts, and where Enter on the divider puts it back. A divider dragged somewhere the operator regrets is otherwise one they have to drag back by hand.",
    },
    {
      name: "onSizeChange",
      type: "(size: number) => void",
      description:
        "Where the fraction goes is the caller's business, not this component's. Quarkino can keep it in a saved view or in /me/preferences; useTablePreferences already says out loud that its default store is per browser rather than per user. So no autoSaveId is baked in, which is what the library this replaced does by default.",
    },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description:
        "Which axis the panes share. Horizontal mirrors and vertical does not: rtl reverses the inline axis, and a vertical split runs down the block axis, where top is top in every writing direction.",
    },
    {
      name: "min",
      type: "number",
      default: "0.2",
      description:
        "How small the first pane may get, as a fraction, so neither pane can be dragged out of existence. Home takes the divider here and End to max.",
    },
    { name: "max", type: "number", default: "0.8", description: "And how large." },
  ],
  example: `<SplitView
  names={{ start: t("records"), end: t("details") }}
  start={<RecordList onSelect={setSelected} />}
  end={<RecordDetail id={selected} />}
  size={split}
  onSizeChange={setSplit}
/>`,
};
