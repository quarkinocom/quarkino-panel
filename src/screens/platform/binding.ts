import { listLabels, listAutomationProviders } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { toTranslations } from "@/lib/forms/translations";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  RecordBinding,
} from "@/lib/pages/binding";

import { HistorySearch } from "./HistorySearch";
import { OperatorsDialog } from "./OperatorsDialog";
import {
  ownerName,
  STEPS,
  type Label,
  type LabelTarget,
  type Node,
  type Remark,
  type Restorable,
} from "./records";
import { RecordTools } from "./RecordTools";
import { ThreadDialog } from "./ThreadDialog";
import { TryVendorDialog } from "./TryVendorDialog";
import { VendorNeeds } from "./VendorNeeds";
import {
  deleteVendor,
  editVendor,
  newVendor,
  quality,
  switching,
  vendors,
  type AdaptersRead,
  type Vendor,
} from "./vendors";

const labels: ListBinding<Label> = {
  kind: "list",
  operation: listLabels,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  counts: [{ words: "count-labels" }],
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
      // Core says which kinds of record can carry a label.
      choices: {
        operation: listLabels,
        pick: ({ ownerTypes }: Answer<"listLabels">) => ownerTypes,
        choice: (owner: string, _page, _about, reading) => ({
          value: owner,
          label: ownerName(owner, reading),
        }),
      },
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

/** The labels this operator may put on this kind of record, less those it carries. */
const applyLabel: FormDialogBinding<LabelTarget> = {
  kind: "form",
  fields: {
    label: {
      name: "label",
      choices: {
        operation: listLabels,
        query: (_page, { ownerType }: LabelTarget) => ({ filters: { ownerType } }),
        choice: (label: Label, _page, target: LabelTarget) =>
          label.canApply === false || target.carried.includes(label.key)
            ? null
            : { value: label.key, label: label.displayName ?? label.name },
      },
      errors: ["label.not_applicable", "label.not_found"],
    },
  },
  request: ({ label }, _page, { ownerType, ownerId }) => ({
    params: { key: String(label ?? ""), ownerType, ownerId },
  }),
};

/** A name per language; an empty one is not sent, as the server keeps a name it is not given. */
const renameLabel: FormDialogBinding<Label> = {
  kind: "form",
  values: ({ name }) => ({ name }),
  fields: {
    name: { name: "name", rules: { maxLength: 200 } },
    translations: { name: "translations", config: () => ({ maxLength: 200 }) },
    key: { name: "key" },
  },
  initial: ({ name, key, translations }) => ({
    name,
    key,
    translations: toTranslations(translations),
  }),
  request: ({ name, translations }, _page, { id }) => {
    const named = Object.entries(toTranslations(translations))
      .map(([locale, text]) => [locale, text.trim()] as const)
      .filter(([, text]) => text !== "");
    return {
      params: { id },
      body: {
        name: String(name ?? "").trim(),
        ...(named.length > 0 && {
          translations: Object.fromEntries(named.map(([locale, text]) => [locale, { name: text }])),
        }),
      } satisfies Body<"updateLabel">,
    };
  },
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

/** Which steps there are depends on the kind of record, which the dialog is opened with. */
const recordNode: FormDialogBinding<string> = {
  kind: "form",
  fields: {
    kind: {
      name: "step",
      // The design's are an order's; the record's own take their place.
      values: {
        packed: "fulfilment.packed",
        "handed-to-the-courier": "fulfilment.handed_to_courier",
        "note-recorded": "note.recorded",
      },
      config: ({ words }, targetType: string) => ({
        options: (STEPS[targetType] ?? []).map((step) => ({
          value: step,
          label: words(`step.${step}`),
        })),
      }),
      errors: ["kind", "type"],
    },
    note: { name: "note", rules: { maxLength: 1000 } },
  },
  initial: (targetType) => ({ step: STEPS[targetType]?.[0] }),
  request: ({ step, note }) => {
    const [kind = "", type = ""] = String(step).split(".");
    const said = String(note ?? "").trim();
    return {
      body: { kind, type, ...(said && { note: said }) } satisfies Body<"recordTimelineNode">,
    };
  },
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

const vendorsPage: RecordBinding<readonly Vendor[]> = {
  kind: "record",
  source: {
    operation: listAutomationProviders,
    pick: ({ providers }: Answer<"listAutomationProviders">) => providers,
  },
  blocks: {
    "vendors.what-the-assistant-needs": { kind: "custom", Component: VendorNeeds },
    "vendors.vendors": vendors,
    "suggestion-quality.how-much-of-each-action-was-kept": quality,
  },
};

/** The vendors' forms are drawn from what the server says a vendor may be connected with. */
export const bindingFor = (adapters: AdaptersRead): PageBinding => ({
  views: {
    record: { kind: "custom", Component: RecordTools },
    labels,
    history: { kind: "custom", Component: HistorySearch },
    vendors: vendorsPage,
  },
  actions: switching,
  dialogs: {
    remark,
    editRemark,
    deleteRemark,
    thread: { kind: "custom", Component: ThreadDialog },
    recordNode,
    confirmNode,
    vendorNew: newVendor(adapters),
    vendorEdit: editVendor(adapters),
    vendorTry: { kind: "custom", Component: TryVendorDialog },
    vendorDelete: deleteVendor,
    newLabel,
    applyLabel,
    renameLabel,
    operators: { kind: "custom", Component: OperatorsDialog },
    deleteLabel,
    restore,
  },
});

export const binding: PageBinding = bindingFor({ loading: false, failed: false });
