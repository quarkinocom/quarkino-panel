import { listLabels } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
} from "@/lib/pages/binding";

import { HistorySearch } from "./HistorySearch";
import { OperatorsDialog } from "./OperatorsDialog";
import { OWNERS, ownerName, type Label, type Node, type Remark, type Restorable } from "./records";
import { RecordTools } from "./RecordTools";
import { ThreadDialog } from "./ThreadDialog";

const labels: ListBinding<Label> = {
  kind: "list",
  operation: listLabels,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  columns: {
    name: { value: ({ name, description }) => ({ title: name, subtitle: description }) },
    key: { value: ({ key }) => key, sort: "key" },
    on: {
      value: ({ applicableOwnerTypes }, reading) =>
        applicableOwnerTypes.length === 0
          ? [{ label: reading.words("anything"), tone: "neutral" as const }]
          : applicableOwnerTypes.map((owner) => ({
              label: ownerName(owner, reading),
              tone: "neutral" as const,
            })),
    },
  },
};

const newLabel: FormDialogBinding<unknown> = {
  kind: "form",
  fields: {
    name: { name: "name" },
    key: {
      name: "key",
      rules: { pattern: "^[a-z][a-z0-9_]*$" },
      errors: ["label.key_exists", "label.key_must_be_snake_case"],
    },
    color: { name: "colour" },
    on: {
      name: "applicableOwnerTypes",
      options: (reading) =>
        OWNERS.map((owner) => ({ value: owner, label: ownerName(owner, reading) })),
      errors: ["label.unknown_owner_type"],
    },
  },
  request: ({ name, key, colour, applicableOwnerTypes }) => ({
    body: {
      name: String(name).trim(),
      key: String(key ?? "").trim(),
      colour: typeof colour === "string" && colour ? colour : null,
      applicableOwnerTypes: Array.isArray(applicableOwnerTypes)
        ? applicableOwnerTypes.map(String)
        : [],
    } satisfies Body<"createLabel">,
  }),
};

const deleteLabel: ConfirmDialogBinding<Label> = {
  kind: "confirm",
  values: ({ name }) => ({ name }),
  typed: ({ key }) => key,
  request: ({ id }) => ({ params: { id } }),
};

const body = ({ body, isPinned }: Readonly<Record<string, unknown>>) => ({
  body: String(body ?? "").trim(),
  isPinned: isPinned === true,
});
const remarkFields = { body: { name: "body" }, pin: { name: "isPinned" } };

const remark: FormDialogBinding<unknown> = {
  kind: "form",
  fields: remarkFields,
  request: (values) => ({ body: body(values) satisfies Body<"createRemark"> }),
};

const editRemark: FormDialogBinding<Remark> = {
  kind: "form",
  fields: remarkFields,
  initial: ({ body, isPinned }) => ({ body, isPinned }),
  request: (values, _page, { id }) => ({
    params: { id },
    body: body(values) satisfies Body<"updateRemark">,
  }),
};

const deleteRemark: ConfirmDialogBinding<Remark> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
};

const confirmNode: ConfirmDialogBinding<Node> = {
  kind: "confirm",
  values: ({ label }) => ({ name: label }),
  request: ({ id }) => ({ params: { nodeId: id } }),
  // Somebody else confirmed it first, and the timeline has to say who.
  overtaken: ["timeline.already_confirmed"],
};

const restore: ConfirmDialogBinding<Restorable> = {
  kind: "confirm",
  values: ({ label, now, before }) => ({ field: label, now, before }),
  request: ({ targetType, targetId, changeRecordId, field }) => ({
    params: { targetType, targetId },
    body: { changeRecordId, fields: [field] } satisfies Body<"restoreHistoryValue">,
  }),
};

export const binding: PageBinding = {
  views: {
    record: { kind: "custom", Component: RecordTools },
    labels,
    history: { kind: "custom", Component: HistorySearch },
  },
  dialogs: {
    remark,
    editRemark,
    deleteRemark,
    thread: { kind: "custom", Component: ThreadDialog },
    confirmNode,
    newLabel,
    operators: { kind: "custom", Component: OperatorsDialog },
    deleteLabel,
    restore,
  },
};
