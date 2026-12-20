import { PencilLine, Copy, Trash2 } from "lucide-react";

import { samplePerson } from "@/catalog/fixtures";
import { RecordActions, type RecordAction } from "@/components/ui/record-actions";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Every cell keeps the destructive action, because it is the one with a rule
 * attached: it may not act on a press, so it carries a `confirm` the type
 * system will not let it omit. A matrix where only one cell had a danger item
 * would demonstrate the layout and not the contract.
 *
 * The width is fixed so the trigger sits where a table would put it — at the
 * inline end of the cell, which is what `justify-end` inside a `w-40` shows and
 * a shrink-wrapped div would not.
 */
export const recordActionsCell: CatalogRenderer = ({ state, t }) => {
  const remove: RecordAction = {
    id: "delete",
    label: t("delete"),
    icon: <Trash2 aria-hidden="true" className="size-4" />,
    tone: "danger",
    onSelect: () => {},
    confirm: {
      title: t("confirm-title"),
      description: t("panel-body"),
      confirmLabel: t("delete"),
      cancelLabel: t("close"),
    },
  };

  const edit: RecordAction = {
    id: "edit",
    label: is(state, "long") ? t("action-long") : t("edit"),
    icon: <PencilLine aria-hidden="true" className="size-4" />,
    onSelect: () => {},
  };

  const duplicate: RecordAction = {
    id: "duplicate",
    label: t("duplicate"),
    icon: <Copy aria-hidden="true" className="size-4" />,
    onSelect: () => {},
  };

  const actions = is(state, "empty")
    ? []
    : is(state, "minimal")
      ? [remove]
      : is(state, "overflow")
        ? [
            edit,
            duplicate,
            { ...edit, id: "archive", label: t("archive") },
            { ...duplicate, id: "rename", label: t("rename") },
            { ...edit, id: "export", label: t("save") },
            remove,
          ]
        : [edit, duplicate, remove];

  return (
    <div className="flex w-40 justify-end">
      <RecordActions actions={actions} record={samplePerson.name} />
    </div>
  );
};
