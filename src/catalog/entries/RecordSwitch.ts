import type { CatalogMeta } from "../types";

export const recordSwitchEntry: CatalogMeta = {
  name: "RecordSwitch",
  importPath: "@/components/ui/record-switch",
  sourcePath: "src/components/ui/record-switch.tsx",
  kind: "composed",
  summary: "A boolean on a row, written the moment it is flipped.",
  whenNotToUse:
    "A value that gets saved with the rest of a form is a Switch inside a FormField, which owns the label, the description and the error association this one has no form to put them in. This writes on the flip, alone, and takes the consequences: it is for the boolean an operator changes twenty times in a sitting, where a save button would be twenty extra presses. A control that acts immediately and saves nothing is a Toggle. And a boolean an operator may not change at all is not this with readOnly set — that is for a value they may read and not write; a value they may not even see is a cell the caller does not render, which is the rule DataTableSelection.selectable follows one column over.",
  keywords: [
    "row toggle",
    "switch in a table",
    "saves on flip",
    "publish toggle",
    "optimistic toggle",
    "inline save",
    "enable disable record",
    "write immediately",
    "toggle",
    "switch",
    "publish",
  ],
  skills: ["loading-and-feedback", "a11y-rtl", "schema-forms", "ux", "responsive"],
  related: ["Switch", "InlineRefresh", "Toast", "RecordActions", "DataTable", "BooleanField"],
  variants: {},
  states: ["default", "filled", "read-only", "error"],
  undemonstrated: {
    error:
      "A failed write is an event, not a state. The cell is wired to really fail — press it and the knob flips, waits, goes back, and the toast names the record — but what it leaves behind is a toast that portals out of the matrix, so at rest the cell is byte-for-byte the default one. The revert is the whole point of the design and it is the one thing a still picture of it cannot show.",
  },
  props: [
    {
      name: "checked",
      type: "boolean",
      required: true,
      description:
        "The value as the server last confirmed it. The knob is drawn from this except during the few hundred milliseconds a write is in flight, when it is drawn from the operator's answer instead.",
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void | Promise<void>",
      required: true,
      description:
        "Write it. A promise rather than a callback with a result, because the component has to know when the write failed in order to put the knob back — rejecting with an AppError is what puts the message and the requestId in front of the operator.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "What the boolean is, already translated — the column's own word. Half of the accessible name; the record is the other half.",
    },
    {
      name: "record",
      type: "string",
      required: true,
      description:
        "Which record this is, in its own words. Required, and the reason the component exists rather than a bare Switch in a cell: twenty switches called Available are twenty identical controls in a screen reader's list, and the column header that tells them apart is not read when the control is reached out of context.",
    },
    {
      name: "readOnly",
      type: "boolean",
      default: "false",
      description:
        "The operator may read the value and not change it. schema-forms' second shape and deliberately not its fourth: the control stays, keeps its tab stop, announces aria-readonly and refuses the change — because a switch is also the display of the boolean, and somebody who may not flip it still has to be able to read it.",
    },
  ],
  example: `<RecordSwitch
  checked={row.published}
  label={t("column.published")}
  record={row.name}
  onChange={(next) => publish(row.id, next)}
/>`,
};
