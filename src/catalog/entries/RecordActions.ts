import type { CatalogMeta } from "../types";

export const recordActionsEntry: CatalogMeta = {
  name: "RecordActions",
  importPath: "@/components/ui/record-actions",
  sourcePath: "src/components/ui/record-actions.tsx",
  kind: "composed",
  summary: "Everything an operator can do to one row, behind one control.",
  whenNotToUse:
    "Not for a row of icon buttons, and the base does not offer one — measured rather than preferred. Taking the usual three apart is what settles it: view and edit are navigations the row already owes through the link on its identity cell (Item's rule), and delete may not act on a press. The case left over is the operator taking one action on fifty rows, which is BulkActionBar in one press rather than fifty. Three costs decide it: Toolbar's shared hint is clipped once DataTable virtualises, so an icon row ships unlabelled controls; three coarse-pointer targets are 148px of row width against this one's 44; and actions are absent rather than disabled, so an icon row's contents change from row to row in a column meant to be scanned. For the actions of a whole page rather than one record, DetailShell carries its own. For a menu that is not about a record — a view switcher, a formatting control — use DropdownMenu directly.",
  keywords: [
    "row actions",
    "overflow menu",
    "three dots",
    "kebab menu",
    "per-row menu",
    "delete a record",
    "actions column",
    "more options",
    "actions",
    "kebab",
    "overflow",
  ],
  skills: ["ux", "a11y-rtl", "component-standards", "responsive", "operator-experience"],
  related: ["DropdownMenu", "ConfirmDialog", "BulkActionBar", "RecordSwitch", "DataTable", "Item"],
  variants: {},
  states: ["default", "minimal", "empty", "long", "overflow"],
  overlay: {
    open: "click",
    /**
     * `default` is never listed — it is the baseline the others are measured
     * against. `empty` renders no trigger at all, which is the component's own
     * rule rather than an omission: a control that opens an empty menu is a
     * promise the row could not keep.
     */
    states: ["minimal", "long", "overflow"],
  },
  props: [
    {
      name: "actions",
      type: "readonly RecordAction[]",
      required: true,
      description:
        'What can be done to this record. An action carries an id, a translated label, an optional glyph and onSelect; tone: "danger" additionally requires a confirm, as a type error rather than a review note. There is no disabled — an action this operator may not take is absent, because a greyed-out item is still an offer and it is one the server will refuse. An empty array renders nothing at all.',
    },
    {
      name: "actions[].confirm",
      type: "RecordActionConfirm",
      description:
        "Raised as a ConfirmDialog the component owns, so no caller wires open state per row. title, description, confirmLabel and cancelLabel are all required by ConfirmDialog — ux asks a confirmation to name what will be affected and how many. reason adds the attributable note both products' audit trails want, and it reaches onSelect rather than being collected and dropped.",
    },
    {
      name: "actions[].confirm.typed",
      type: "string",
      description: "The word ConfirmDialog asks for before an action nothing can undo.",
    },
    {
      name: "record",
      type: "string",
      required: true,
      description:
        "Which record these act on, in its own words. It is the trigger's accessible name, because a page of twenty rows otherwise offers twenty controls called Actions — one control repeated twenty times to anyone not using their eyes to tell the rows apart. It also names the record in the toast a failed action raises.",
    },
  ],
  example: `<RecordActions
  record={row.name}
  actions={[
    { id: "duplicate", label: t("duplicate"), onSelect: () => duplicate(row.id) },
    {
      id: "delete",
      label: t("delete"),
      tone: "danger",
      onSelect: (reason) => remove(row.id, reason),
      confirm: {
        title: t("delete"),
        description: t("delete-description", { name: row.name }),
        confirmLabel: t("delete"),
        cancelLabel: t("cancel"),
      },
    },
  ]}
/>`,
};
