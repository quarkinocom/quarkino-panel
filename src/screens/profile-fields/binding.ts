import {
  getProfileField,
  listProfileFields,
  listRoles,
  updateProfileField,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
} from "@/lib/pages/binding";

import { DeleteFieldDialog } from "./DeleteFieldDialog";

type Field = Row<"listProfileFields", "fields">;
type Role = Row<"listRoles", "roles">;
type Created = Body<"createProfileField">;
type Changes = Body<"updateProfileField">;

const active = (field: Field) => field.isActive !== false;
const idOf = (field: Field) => field.id ?? "";

const state = (field: Field, { words }: Reading): Chip =>
  active(field)
    ? { label: words("active"), tone: "success" }
    : { label: words("inactive"), tone: "neutral" };

/** Where an answer is written; none chosen means both, as the form says. */
const surfaces = (field: Field, { words }: Reading): Chip[] =>
  (field.surfaces?.length ? field.surfaces : (["profile", "operator"] as const)).map((surface) => ({
    label: words(`surface-${surface}`),
    tone: "info" as const,
  }));

const required = (field: Field, { words }: Reading) =>
  field.isRequired
    ? words("required-everyone")
    : field.requiredRoleIds?.length
      ? words("required-roles", { count: field.requiredRoleIds.length })
      : null;

const list: ListBinding<Field> = {
  kind: "list",
  operation: listProfileFields,
  rowId: idOf,
  rowName: (field) => field.label ?? field.key ?? "",
  rowParams: (field) => ({ id: idOf(field) }),
  columns: {
    label: { value: (field) => ({ title: field.label ?? "", subtitle: field.key }) },
    type: {
      value: (field, { words }) =>
        field.type ? { label: words(`type-${field.type}`), tone: "neutral" as const } : null,
    },
    where: { value: surfaces },
    req: { value: required },
    uniq: { value: (field) => field.isUnique },
    status: { value: state },
  },
  filters: {
    "switched-off": {
      key: "includeInactive",
      options: ({ words }) => [{ value: "true", label: words("show-switched-off") }],
    },
    created: { key: "created", range: true },
  },
};

/** The server's own words for a type, which the form's options send. */
const TYPES = {
  text: "text",
  "long-text": "textarea",
  number: "number",
  "yes-no": "boolean",
  date: "date",
  select: "select",
  "multi-select": "multiselect",
  email: "email",
  phone: "phone",
  url: "url",
  image: "image",
  file: "file",
} as const satisfies Record<string, NonNullable<Field["type"]>>;

const SURFACES = {
  "the-person-s-own-profile-form-on-the-site": "profile",
  "the-admin-panel": "operator",
} as const;

/** Roles are read from the roles list: a role is its id to the server. */
const roles = {
  operation: listRoles,
  choice: (role: Role) => ({ value: role.id, label: role.name }),
};

const shared: FieldBindings = {
  label: { name: "label", rules: { maxLength: 200 } },
  type: { name: "type", values: TYPES },
  group: { name: "groupKey", rules: { maxLength: 100 } },
  help: { name: "helpText", rules: { maxLength: 1000 } },
  order: { name: "sortOrder", rules: { min: 0, max: 100000 } },
  surfaces: { name: "surfaces", values: SURFACES },
  roles: { name: "involvedRoleIds", choices: roles },
  required: { name: "isRequired" },
  reqRoles: { name: "requiredRoleIds", choices: roles },
  unique: { name: "isUnique" },
  search: { name: "isSearchable" },
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const ids = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : []);
const order = (value: unknown) => (typeof value === "number" ? { sortOrder: value } : {});

/**
 * What the settings box holds as the object the contract wants. Text that is
 * not an object is sent as it is, so the server's own refusal, in the operator's
 * language, lands on the box.
 */
function settings(value: unknown): Created["config"] | undefined {
  const raw = text(value);
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Left to the server to refuse.
  }
  return raw as never;
}

const create: FormBinding<Field> = {
  kind: "form",
  fields: {
    ...shared,
    key: { name: "key", rules: { pattern: "^[a-z][a-z0-9_]{0,50}$", maxLength: 51 } },
    ph: { name: "placeholder", rules: { maxLength: 200 } },
    config: { name: "config", config: () => ({ language: "json" }) },
  },
  request: (values: FormValues) => {
    const config = settings(values.config);
    return {
      body: {
        key: text(values.key),
        type: values.type as Created["type"],
        label: text(values.label),
        ...(text(values.groupKey) && { groupKey: text(values.groupKey) }),
        ...(text(values.helpText) && { helpText: text(values.helpText) }),
        ...(text(values.placeholder) && { placeholder: text(values.placeholder) }),
        ...order(values.sortOrder),
        ...(config !== undefined && { config }),
        surfaces: ids(values.surfaces) as Created["surfaces"],
        involvedRoleIds: ids(values.involvedRoleIds),
        isRequired: Boolean(values.isRequired),
        requiredRoleIds: ids(values.requiredRoleIds),
        isUnique: Boolean(values.isUnique),
        isSearchable: Boolean(values.isSearchable),
      } satisfies Created,
    };
  },
};

/** The same fields on a record that exists: the key shown, and the field's state. */
const edit: FormBinding<Field> = {
  kind: "form",
  fields: {
    ...shared,
    // The design lists the types on the form that makes a field and not here.
    type: {
      name: "type",
      options: ({ words }) =>
        Object.values(TYPES).map((value) => ({ value, label: words(`type-${value}`) })),
    },
    key: { name: "key" },
    active: { name: "isActive" },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: {
      operation: getProfileField,
      pick: (answer: Answer<"getProfileField">) => answer.field,
    },
    operation: updateProfileField,
    name: (field) => field.label ?? field.key ?? "",
    initial: (field) => ({
      key: field.key,
      label: field.label,
      type: field.type,
      helpText: field.helpText,
      groupKey: field.groupKey,
      sortOrder: field.sortOrder,
      surfaces: field.surfaces ?? [],
      involvedRoleIds: field.involvedRoleIds ?? [],
      isRequired: field.isRequired ?? false,
      requiredRoleIds: field.requiredRoleIds ?? [],
      isUnique: field.isUnique ?? false,
      isSearchable: field.isSearchable ?? false,
      // Unsaid is active, as the list draws it: a save must not turn it off.
      isActive: active(field),
    }),
    request: (values, params) => ({
      params: { id: params.id! },
      body: {
        label: text(values.label),
        type: values.type as Changes["type"],
        // Emptied means cleared, which the contract says as `null`.
        helpText: text(values.helpText) || null,
        groupKey: text(values.groupKey) || null,
        ...order(values.sortOrder),
        surfaces: ids(values.surfaces) as Changes["surfaces"],
        involvedRoleIds: ids(values.involvedRoleIds),
        isRequired: Boolean(values.isRequired),
        requiredRoleIds: ids(values.requiredRoleIds),
        isUnique: Boolean(values.isUnique),
        isSearchable: Boolean(values.isSearchable),
        isActive: Boolean(values.isActive),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

export const binding: PageBinding = {
  recordName: (field: Field) => field.label ?? field.key ?? "",
  views: { list, form: create, edit },
  actions: {
    "switch-off": { when: active },
    "switch-back-on": {
      when: (field: Field) => !active(field),
      request: (field: Field) => ({
        params: { id: idOf(field) },
        body: { isActive: true } satisfies Changes,
      }),
    },
  },
  dialogs: {
    deactivate: {
      kind: "confirm",
      request: (field: Field) => ({ params: { id: idOf(field) } }),
    },
    delete: { kind: "custom", Component: DeleteFieldDialog },
  },
};
