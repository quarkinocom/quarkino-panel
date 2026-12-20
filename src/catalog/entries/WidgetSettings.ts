import type { CatalogMeta } from "../types";

export const widgetSettingsEntry: CatalogMeta = {
  name: "WidgetSettings",
  importPath: "@/components/ui/widget-settings",
  sourcePath: "src/components/ui/widget-settings.tsx",
  kind: "composed",
  summary:
    "What one operator has decided about one tile: what to call it, how to mark it, and the widget's own options.",
  whenNotToUse:
    "For a record's fields, which is SchemaForm: that grammar has twenty-one types, nesting and repeatable groups, and it renders what it understands and leaves what it does not. This one is one level deep with four scalar types, and it refuses a schema it cannot read whole — because the layout endpoint replaces the config rather than patching it, so a form showing four of five options is a form that saves four of five. Not for arranging the dashboard either: order and size are DashboardGrid's, because they are decisions about the grid rather than about a widget. The name and the accent are here, with the options, because all three are things this operator decided about this tile — and the layout endpoint sends them in one body, so one dialog and one Save is what the contract is shaped like.",
  keywords: [
    "widget",
    "settings",
    "rename",
    "colour",
    "accent",
    "config",
    "schema",
    "dashboard",
    "options",
    "dialog",
    "refusal",
    "json schema subset",
  ],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "data-layer", "analytics"],
  related: ["DashboardGrid", "SchemaForm", "Modal", "FormField", "Alert"],
  variants: {},
  states: ["default", "invalid", "empty", "error"],
  // `default` is deliberately absent: it is the baseline the other three are
  // measured against, and a baseline with the dialog folded into it makes every
  // comparison true by accident.
  overlay: {
    open: "click",
    states: ["invalid", "empty", "error"],
  },
  props: [
    {
      name: "serverTitle",
      type: "string",
      required: true,
      description:
        "What the server calls this widget — not the resolved title. It is the placeholder in the name box and the value a cleared rename falls back to, so an operator can see what they would get back before they get it.",
    },
    {
      name: "override",
      type: "WidgetOverride",
      description:
        "What this operator has already stored: a rename, an accent, a config. One object rather than three props, because the distinction it carries is the one that matters — an absent field is one nobody touched, which is not the same as one set to whatever the server happens to send today.",
    },
    {
      name: "schema",
      type: "unknown",
      required: true,
      description:
        "WidgetCatalogEntry.configSchema, straight from the server. The contract calls it a tiny JSON-schema subset and constrains it no further, which is why the panel does: four scalar types, one level, and the keywords enum, default, minimum, maximum, description and title. Anything else is refused.",
    },
    {
      name: "config",
      type: "Record<string, unknown>",
      description:
        "What the server resolved, before any override. A stored value wins over the schema's default, and false and zero are stored values somebody chose.",
    },
    {
      name: "onSave",
      type: "(patch: WidgetOverride) => void",
      required: true,
      description:
        "The whole override, not just the config. One callback rather than an onRename, an onRecolour and an onSave: the dialog has one Save button and the endpoint has one body, so three would be three chances to apply two of them and three writes where the operator made one decision.",
    },
    {
      name: "errors",
      type: "Record<string, string>",
      description:
        "Field errors from a rejected save, by property name. AppError already flattens field errors to dotted paths and FormField already owns the aria-describedby wiring, so a 4xx lands under the input that caused it rather than in a banner above the form.",
    },
    {
      name: "stopsAtFirstError",
      type: "boolean",
      description:
        "True when the backend stops at the first bad value. Said out loud, because being refused again after fixing one field reads as a broken form rather than as a second problem.",
    },
  ],
  example: `<WidgetSettings
  open={open}
  onClose={() => setOpen(false)}
  serverTitle={widget.title}
  override={widget.override}
  schema={entry.configSchema}
  config={widget.config}
  onSave={(patch) => setWidgets(overrideWidget(widgets, widget.key, patch))}
/>`,
};
