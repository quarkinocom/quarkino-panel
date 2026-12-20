import type { CatalogMeta } from "../types";

export const widgetPickerEntry: CatalogMeta = {
  name: "WidgetPicker",
  importPath: "@/components/ui/widget-picker",
  sourcePath: "src/components/ui/widget-picker.tsx",
  kind: "composed",
  summary: "What this operator may put on their dashboard, and what is already there.",
  whenNotToUse:
    "For arranging what is already on the dashboard — order and size are DashboardGrid's. For anything one operator decided about one tile — its name, its accent, its own options — which is WidgetSettings. And never as a place to filter by capability: the server has already done that, and doing it twice lets what is offered and what is permitted drift apart with nothing in the UI revealing it.",
  keywords: [
    "widgets",
    "add",
    "remove",
    "catalogue",
    "dashboard",
    "picker",
    "inventory",
    "capability",
    "categories",
  ],
  skills: ["analytics", "ux", "component-standards", "a11y-rtl", "security-review"],
  related: ["DashboardGrid", "WidgetSettings", "ConfirmDialog", "ErrorState", "Alert"],
  variants: {},
  // `partial` is the cap reached: removal still works and adding does not, so
  // the panel is partly operable rather than disabled. A new `full` state would
  // have meant a sixteenth member of a union every scanner, the parity test and
  // both browser gates read, for one caller.
  states: ["default", "loading", "error", "empty", "partial"],
  props: [
    {
      name: "entries",
      type: "readonly WidgetCatalogEntry[]",
      required: true,
      description:
        "GET /admin/dashboard/widgets, in the order it arrived and already capability-filtered by the server. Grouped by category in arrival order and never sorted: the ordering is an editorial decision belonging to whoever defined the widgets, and category is a grouping label for humans — kind is the axis that decides anything.",
    },
    {
      name: "added",
      type: "readonly string[]",
      required: true,
      description:
        "Keys already on the dashboard. They stay in the list saying so, with a remove control, rather than disappearing — the panel doubles as the inventory, and a widget that vanishes the moment it is added leaves the operator wondering whether it worked.",
    },
    {
      name: "hasSettings",
      type: "(key: string) => boolean",
      description:
        "Whether removing this one loses anything. Removal confirms only when it does: a confirm dialog on a lossless action trains people to click through the ones that matter.",
    },
    {
      name: "max",
      type: "number",
      default: "LAYOUT_MAX_WIDGETS",
      description:
        "The contract's own cap — maxItems: 40 on the layout body. Stated as a warning at the limit with Add disabled, never discovered as a 400 after clicking.",
    },
  ],
  example: `<WidgetPicker
  entries={catalogue}
  added={widgets.map((w) => w.key)}
  hasSettings={(key) => Object.keys(configOf(key)).length > 0}
  onAdd={(entry) => setWidgets(addWidget(widgets, entry))}
  onRemove={(key) => setWidgets(removeWidget(widgets, key))}
/>`,
};
