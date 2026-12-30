import {
  getSpecForm,
  listFieldSets,
  listLabels,
  listSpecForms,
  updateSpecFormKey,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { ClearTranslationDialog, translateDialog } from "../translation/translate-dialogs";
import { Coverage } from "./Coverage";
import { Groups } from "./Groups";
import { KEY_TYPES, thisForm, typeOptions } from "./spec-forms";
import type { Group, Key, KeyRow, KeyType, SpecForm } from "./spec-forms";
import { UsedBy } from "./UsedBy";

type Listed = Row<"listSpecForms", "forms">;
type Config = NonNullable<Body<"addSpecFormKey">["config"]>;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const numberOf = (value: unknown) => (typeof value === "number" ? value : undefined);

const state = ({ isActive }: Pick<Listed, "isActive">, { words }: Reading): Chip =>
  isActive
    ? { label: words("active"), tone: "success" }
    : { label: words("retired"), tone: "neutral" };

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listSpecForms,
  rowId: (form) => form.id,
  rowName: (form) => form.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  filters: {
    created: { key: "created", range: true },
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
  },
  columns: {
    n: { value: (form) => form.name },
    k: { value: (form) => form.key, sort: "key" },
    a: { value: state },
    u: { value: (form) => form.updatedAt },
  },
};

const detail: RecordBinding<SpecForm> = {
  kind: "record",
  source: thisForm,
  title: (form) => form.name,
  subtitle: (form, { words }) =>
    words("detail-sub", {
      key: form.key,
      groups: form.groups.length,
      keys: form.groups.reduce((sum, group) => sum + group.keys.length, 0),
    }),
  chips: (form, reading) => [state(form, reading)],
  blocks: {
    "structure.keys": { kind: "custom", Component: Groups },
    "structure.where-it-is-used": { kind: "custom", Component: UsedBy },
    "translations.coverage": { kind: "custom", Component: Coverage },
    "structure.form": {
      kind: "fields",
      rows: {
        key: { value: (form: SpecForm) => form.key },
        active: { value: (form: SpecForm) => form.isActive },
        description: { value: (form: SpecForm) => form.description },
      },
    },
  },
};

/** What a form and a group are both called and described by. */
const described: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  active: { name: "isActive" },
};

/** An empty description is none, which the contract says as `null`. */
const description = (values: FormValues) => ({
  name: text(values.name),
  description: text(values.description) || null,
  isActive: values.isActive === true,
});

const KEY = { pattern: "^[a-z0-9]+(?:[_-][a-z0-9]+)*$", maxLength: 80 };

const form: FormBinding<never> = {
  kind: "form",
  fields: {
    ...described,
    key: { name: "key", rules: KEY, errors: ["spec.a_spec_form_with_that_key"] },
  },
  initial: { isActive: true },
  request: (values) => ({
    body: { ...description(values), key: text(values.key) } satisfies Body<"createSpecForm">,
  }),
  after: (created: Answer<"createSpecForm">, tools) =>
    created.form ? tools.go("detail", { id: created.form.id }) : tools.go("list"),
};

/* ---- One key ------------------------------------------------------------ */

const isNumber = ({ type }: FormValues) => type === "NUMBER";
const isText = ({ type }: FormValues) => type === "TEXT" || type === "TEXTAREA";
const isChoice = ({ type }: FormValues) => type === "SELECT" || type === "MULTISELECT";
const isGroup = ({ type }: FormValues) => type === "GROUP";

/** Where a new key goes, or the key that is changed and where it is. */
interface Opened {
  groupId: string;
  key?: Key;
}

const rowsOf = (value: unknown) =>
  (Array.isArray(value) ? value : []) as NonNullable<Config["subFields"]>;

const subFields: FieldBinding = {
  name: "subFields",
  errors: ["config.subFields", "spec.group_requires_subfield", "spec.subfield_has_values"],
  // A set brings its own.
  when: (values) => isGroup(values) && !text(values.fieldSetKey),
  rules: { max: 50 },
  newRow: { key: "", label: "", type: "TEXT" },
  columns: {
    key: { name: "key", ltr: true },
    label: { name: "label" },
    type: {
      name: "type",
      kind: "select",
      options: (reading) =>
        typeOptions(
          KEY_TYPES.filter((type) => type !== "GROUP"),
          reading,
        ),
    },
  },
};

/** The rules as the form holds them, by the names the contract gives them. */
const rulesOf = (config: Key["config"]) => ({
  required: config.required === true,
  help: typeof config.help === "string" ? config.help : "",
  min: numberOf(config.min) ?? null,
  max: numberOf(config.max) ?? null,
  maxLength: numberOf(config.maxLength) ?? null,
  placeholder: typeof config.placeholder === "string" ? config.placeholder : "",
  subFields: rowsOf(config.subFields),
});

/** Only what was filled in: which of them a type takes is the server's to say. */
const configFrom = (values: FormValues): Config => {
  const min = numberOf(values.min);
  const max = numberOf(values.max);
  const maxLength = numberOf(values.maxLength);
  const rows = rowsOf(values.subFields);
  return {
    ...(values.required === true ? { required: true } : {}),
    ...(text(values.help) ? { help: text(values.help) } : {}),
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
    ...(maxLength === undefined ? {} : { maxLength }),
    ...(text(values.placeholder) ? { placeholder: text(values.placeholder) } : {}),
    ...(rows.length > 0 ? { subFields: rows } : {}),
  };
};

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

const keyForm: FormBinding<Opened> = {
  kind: "form",
  fields: {
    label: { name: "label", rules: { maxLength: 160 } },
    key: {
      name: "key",
      rules: KEY,
      createOnly: true,
      errors: ["spec.a_key_with_that_machine_key"],
    },
    type: {
      name: "type",
      options: (reading) => typeOptions(KEY_TYPES, reading),
      createOnly: true,
    },
    unit: { name: "unit", rules: { maxLength: 40 }, when: isNumber },
    group: {
      name: "groupId",
      choices: {
        operation: getSpecForm,
        pick: (answer: Answer<"getSpecForm">) => answer.form?.groups ?? [],
        choice: (group: Group) => ({ value: group.id, label: group.name }),
      },
      createOnly: true,
    },
    min: { name: "min", errors: ["config.min"], when: isNumber },
    max: { name: "max", errors: ["config.max"], when: isNumber },
    maxLength: {
      name: "maxLength",
      rules: { min: 1 },
      errors: ["config.maxLength"],
      when: isText,
    },
    ph: { name: "placeholder", errors: ["config.placeholder"] },
    req: { name: "required", errors: ["config.required"] },
    help: { name: "help", errors: ["config.help"] },
    opts: { name: "options", errors: ["spec.option_has_values"], when: isChoice },
    sub: subFields,
    set: {
      name: "fieldSetKey",
      choices: {
        operation: listFieldSets,
        choice: (set: Row<"listFieldSets", "fieldSets">) =>
          set.key ? { value: set.key, label: set.key } : null,
      },
      when: isGroup,
    },
    active: { name: "isActive" },
  },
  // `?group=` is how a group's own button says where. Without one it is the first.
  from: () => ({
    operation: getSpecForm,
    pick: (answer: Answer<"getSpecForm">, page): Opened | undefined => {
      const groups = answer.form?.groups;
      const chosen = groups?.find(({ id }) => id === page.group) ?? groups?.[0];
      return groups && { groupId: chosen?.id ?? "" };
    },
  }),
  initialFrom: (opened) => ({ groupId: opened?.groupId, isActive: true }),
  request: (values) => {
    const config = configFrom(values);
    const options = values.options as string[] | undefined;
    return {
      params: { groupId: text(values.groupId) },
      body: {
        key: text(values.key),
        label: text(values.label),
        type: values.type as KeyType,
        isActive: values.isActive === true,
        ...(text(values.unit) ? { unit: text(values.unit) } : {}),
        ...(options?.length ? { options } : {}),
        ...(Object.keys(config).length > 0 ? { config } : {}),
        ...(text(values.fieldSetKey) ? { fieldSetKey: text(values.fieldSetKey) } : {}),
      } satisfies Body<"addSpecFormKey">,
    };
  },
  edit: {
    source: {
      operation: getSpecForm,
      pick: (answer: Answer<"getSpecForm">, page): Opened | undefined => {
        const group = answer.form?.groups.find(({ id }) => id === page.groupId);
        const key = group?.keys.find(({ id }) => id === page.keyId);
        return group && key && { groupId: group.id, key };
      },
    },
    operation: updateSpecFormKey,
    name: ({ key }) => key!.label,
    initial: ({ groupId, key }) => ({
      groupId,
      label: key!.label,
      key: key!.key,
      type: key!.type,
      unit: key!.unit ?? "",
      options: key!.options,
      isActive: key!.isActive,
      fieldSetKey: key!.fieldSetKey ?? "",
      ...rulesOf(key!.config),
    }),
    request: (values, _page, { key }) => {
      const before = key!;
      const options = (values.options as string[] | undefined) ?? [];
      const now = configFrom(values);
      const was = configFrom(rulesOf(before.config));
      // A set brings its own sub-keys, so they are not the form's to say.
      if (text(values.fieldSetKey)) delete was.subFields;
      return {
        body: {
          label: text(values.label),
          isActive: values.isActive === true,
          // The rest only where it changed: products may already hold these options.
          ...(isNumber(before) && text(values.unit) !== (before.unit ?? "")
            ? { unit: text(values.unit) || null }
            : {}),
          ...(isGroup(before) && text(values.fieldSetKey) !== (before.fieldSetKey ?? "")
            ? { fieldSetKey: text(values.fieldSetKey) || null }
            : {}),
          ...(!isChoice(before) || same(options, before.options) ? {} : { options }),
          ...(same(now, was) ? {} : { config: now }),
        } satisfies Body<"updateSpecFormKey">,
      };
    },
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

/* ---- Dialogs ------------------------------------------------------------ */

const initial = (one: Pick<Group, "name" | "description" | "isActive">) => ({
  name: one.name,
  description: one.description ?? "",
  isActive: one.isActive,
});

const editForm: FormDialogBinding<Listed> = {
  kind: "form",
  fields: described,
  initial,
  request: (values, _page, { id }) => ({
    params: { id },
    body: description(values) satisfies Body<"updateSpecForm">,
  }),
};

const addGroup: FormDialogBinding<SpecForm> = {
  kind: "form",
  fields: described,
  initial: () => ({ isActive: true }),
  request: (values) => ({ body: description(values) satisfies Body<"addSpecFormGroup"> }),
};

const editGroup: FormDialogBinding<Group> = {
  kind: "form",
  fields: described,
  initial,
  request: (values, _page, group) => ({
    params: { groupId: group.id },
    body: description(values) satisfies Body<"updateSpecFormGroup">,
  }),
};

export const binding: PageBinding = {
  recordName: (one: SpecForm) => one.name,
  views: { list, detail, form, keyForm },
  actions: { "new-key": { when: (one: SpecForm) => one.groups.length > 0 } },
  dialogs: {
    editForm,
    addGroup,
    editGroup,
    translateForm: { kind: "custom", Component: translateDialog("translateForm", "specForm") },
    translateGroup: { kind: "custom", Component: translateDialog("translateGroup", "specGroup") },
    translateKey: { kind: "custom", Component: translateDialog("translateKey", "specKey") },
    clearTranslation: { kind: "custom", Component: ClearTranslationDialog },
    deleteForm: {
      kind: "confirm",
      typed: (one: Listed) => one.key,
      request: ({ id }: Listed) => ({ params: { id } }),
      // From its own page there is no page left.
      after: (_answer, tools, _one, page) => {
        if (page.id) tools.go("list");
      },
    },
    deleteGroup: {
      kind: "confirm",
      typed: (group: Group) => group.name,
      values: (group: Group) => ({ count: String(group.keys.length) }),
      request: (group: Group) => ({ params: { groupId: group.id } }),
    },
    deleteKey: {
      kind: "confirm",
      typed: (key: KeyRow) => key.key,
      request: (key: KeyRow) => ({ params: { groupId: key.groupId, keyId: key.id } }),
    },
  },
};
