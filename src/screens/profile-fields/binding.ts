import {
  listProfileFields,
  listRoles,
  listUploadPolicies,
  updateProfileField,
} from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ChoiceSource,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  PageParams,
  PageTools,
  Reading,
} from "@/lib/pages/binding";
import { roleName } from "@/screens/roles/system-roles";

import { ClearTranslationDialog, translateDialog } from "../translation/translate-dialogs";
import { AnsweredFieldDialog } from "./AnsweredFieldDialog";
import { FieldTranslations } from "./FieldTranslations";
import { active, idOf, nameOf, thisField, type Field } from "./fields";

type Role = Row<"listRoles", "roles">;
type Created = Body<"createProfileField">;
type Changes = Body<"updateProfileField">;

/** Nobody has answered it, as the server counts them. It counts only for the instance. */
const unanswered = ({ answerCount }: Field) => answerCount === 0;
const answered = ({ answerCount = 0 }: Field) => answerCount > 0;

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
  rowName: nameOf,
  rowParams: (field) => ({ id: idOf(field) }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "active",
      words: "figure-active",
      filter: { key: "isActive", value: "true" },
      tone: "success",
    },
    {
      name: "inactive",
      words: "figure-inactive",
      filter: { key: "isActive", value: "false" },
      tone: "neutral",
    },
  ],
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
    // Absent for an operator of one organisation, who is not told.
    ans: { value: ({ answerCount }) => answerCount, optional: true },
    created: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    "switched-off": {
      key: "includeInactive",
      options: ({ words }) => [{ value: "true", label: words("show-switched-off") }],
      reveals: "true",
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
  choice: (role: Role, _page: PageParams, _about: unknown, { words }: Reading) => ({
    value: role.id,
    label: roleName(role, words),
  }),
};

const rolesUnread = { help: "roles-hidden", name: "role-numbered" };

const shared: FieldBindings = {
  label: { name: "label", rules: { maxLength: 200 } },
  type: { name: "type", values: TYPES },
  group: { name: "groupKey", rules: { maxLength: 100 } },
  help: { name: "helpText", rules: { maxLength: 1000 } },
  order: { name: "sortOrder", rules: { min: 0, max: 100000 } },
  surfaces: { name: "surfaces", values: SURFACES },
  roles: { name: "involvedRoleIds", choices: roles, unread: rolesUnread },
  required: { name: "isRequired" },
  reqRoles: { name: "requiredRoleIds", choices: roles, unread: rolesUnread },
  unique: { name: "isUnique" },
  search: { name: "isSearchable" },
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const ids = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : []);
/** Left out where the form could not read the roles: what is stored stays. */
const rolesOf = (values: FormValues) => ({
  ...("involvedRoleIds" in values && { involvedRoleIds: ids(values.involvedRoleIds) }),
  ...("requiredRoleIds" in values && { requiredRoleIds: ids(values.requiredRoleIds) }),
});
const order = (value: unknown) => (typeof value === "number" ? { sortOrder: value } : {});

/* ---- Type settings ------------------------------------------------------- */

type Settings = Record<string, unknown>;

/**
 * The settings each type takes, as Quarkino Core's field registry declares them
 * (`configSchema` of each type). A type not named here takes none, and the
 * server refuses any it is sent.
 */
const SETTINGS: Readonly<Record<string, readonly string[]>> = {
  text: ["minLength", "maxLength", "pattern", "checksum"],
  textarea: ["minLength", "maxLength", "pattern", "checksum"],
  number: ["min", "max", "integer"],
  select: ["options"],
  multiselect: ["options"],
  image: ["uploadPolicyKey"],
  file: ["uploadPolicyKey"],
};
/** The check digits an answer can be held to, by the server's names for them. */
const CHECKSUMS = {
  none: "none",
  "card-number-luhn": "luhn",
  "weighted-remainder-by-11-mod11-descending": "mod11_descending",
} as const;

const KNOWN = new Set(Object.values(SETTINGS).flat());

const takes =
  (...names: string[]) =>
  (values: FormValues) =>
    (SETTINGS[String(values.type)] ?? []).some((name) => names.includes(name));

/** An option as the server keeps it. A list of bare words is read as one too. */
const optionRows = (value: unknown) =>
  (Array.isArray(value) ? value : []).flatMap((option: unknown) => {
    if (typeof option === "string") return [{ label: option, value: option }];
    if (!option || typeof option !== "object") return [];
    const { value: stored, label } = option as { value?: unknown; label?: unknown };
    return typeof stored === "string" ? [{ label: text(label) || stored, value: stored }] : [];
  });

/** Rows as the request has them: a row with no stored value stores its label. */
function optionsFrom(value: unknown) {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value : []).flatMap((row: Record<string, unknown>) => {
    const label = text(row?.label);
    const stored = text(row?.value) || label;
    if (!stored || seen.has(stored)) return [];
    seen.add(stored);
    return [{ value: stored, label: label || stored }];
  });
}

/** What the form opens on, from the settings the field has. */
function settingsValues(config: Field["config"]): FormValues {
  const own: Settings = config ?? {};
  const number = (name: string) => (typeof own[name] === "number" ? own[name] : undefined);
  return {
    minLength: number("minLength"),
    maxLength: number("maxLength"),
    min: number("min"),
    max: number("max"),
    integer: own.integer === true,
    options: optionRows(own.options),
    uploadPolicyKey: typeof own.uploadPolicyKey === "string" ? own.uploadPolicyKey : undefined,
    pattern: typeof own.pattern === "string" ? own.pattern : undefined,
    checksum: typeof own.checksum === "string" ? own.checksum : CHECKSUMS.none,
  };
}

/**
 * The settings to send for the type chosen. What the form does not know of the
 * stored ones (another source of options, the kind of asset) is kept; what
 * belongs to another type is dropped, since the server checks them against
 * this one. `null` clears them, where the field had some and keeps none.
 */
export function settingsFor(
  values: FormValues,
  stored?: Field["config"],
): Settings | null | undefined {
  const own = SETTINGS[String(values.type)];
  const had = stored && Object.keys(stored).length > 0;
  if (!own) return had ? null : undefined;
  const out: Settings = Object.fromEntries(
    Object.entries(stored ?? {}).filter(([name]) => !KNOWN.has(name)),
  );
  for (const name of own) {
    const value = values[name];
    if (name === "integer") {
      if (value === true) out.integer = true;
    } else if (name === "options") {
      const options = optionsFrom(value);
      if (options.length > 0) out.options = options;
    } else if (name === "checksum") {
      if (text(value) && value !== CHECKSUMS.none) out.checksum = value;
    } else if (name === "uploadPolicyKey") {
      if (text(value)) out.uploadPolicyKey = text(value);
    } else if (name === "pattern") {
      // A space may be part of what is matched, so the pattern goes as typed.
      if (typeof value === "string" && value.trim()) out.pattern = value;
    } else if (typeof value === "number") {
      out[name] = value;
    }
  }
  if (Object.keys(out).length > 0) return out;
  return had ? null : undefined;
}

const policies: ChoiceSource = {
  operation: listUploadPolicies,
  choice: (policy: Row<"listUploadPolicies", "policies">) =>
    policy.key ? { value: policy.key, label: policy.displayTitle ?? policy.key } : null,
};

/** One control for each setting, drawn while the type chosen takes it. */
const settingsFields: FieldBindings = {
  minLength: {
    name: "minLength",
    rules: { min: 0 },
    errors: ["config.minLength"],
    when: takes("minLength"),
  },
  maxLength: {
    name: "maxLength",
    rules: { min: 1 },
    errors: ["config.maxLength"],
    when: takes("maxLength"),
  },
  pattern: {
    name: "pattern",
    // Core's own cap; it also refuses a pattern that does not compile, or that
    // repeats so freely it could stall the server, and says so on this field.
    rules: { maxLength: 200 },
    errors: ["config.pattern", "profile_field.pattern_invalid"],
    when: takes("pattern"),
  },
  checksum: {
    name: "checksum",
    values: CHECKSUMS,
    errors: ["config.checksum", "profile_field.checksum_invalid"],
    when: takes("checksum"),
  },
  min: { name: "min", errors: ["config.min"], when: takes("min") },
  max: { name: "max", errors: ["config.max"], when: takes("max") },
  integer: { name: "integer", errors: ["config.integer"], when: takes("integer") },
  options: {
    name: "options",
    rules: { min: 1 },
    columns: {
      "label-people-see": { name: "label" },
      "stored-value": { name: "value", ltr: true },
    },
    newRow: { label: "", value: "" },
    errors: ["config.options", "config.optionsFrom"],
    when: takes("options"),
  },
  upload: {
    name: "uploadPolicyKey",
    choices: policies,
    errors: ["config.uploadPolicyKey", "config.assetKind"],
    when: takes("uploadPolicyKey"),
  },
};

const create: FormBinding<Field> = {
  kind: "form",
  fields: {
    ...shared,
    key: {
      name: "key",
      rules: { pattern: "^[a-z][a-z0-9_]{0,50}$", maxLength: 51 },
      errors: ["profile_field.key_taken"],
    },
    ph: { name: "placeholder", rules: { maxLength: 200 } },
    ...settingsFields,
  },
  // Most questions are a line of text: the form starts there rather than at nothing.
  initial: { type: TYPES.text, checksum: CHECKSUMS.none },
  request: (values: FormValues) => {
    const config = settingsFor(values);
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
        isRequired: Boolean(values.isRequired),
        ...rolesOf(values),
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
    ...settingsFields,
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisField,
    operation: updateProfileField,
    name: nameOf,
    chips: ({ answerCount }, { words }) =>
      answerCount === undefined
        ? []
        : [{ label: words("answers", { count: answerCount }), tone: "info" }],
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
      ...settingsValues(field.config),
    }),
    request: (values, params, field) => {
      const config = settingsFor(values, field.config);
      return {
        params: { id: params.id! },
        body: {
          label: text(values.label),
          type: values.type as Changes["type"],
          // Emptied means cleared, which the contract says as `null`.
          helpText: text(values.helpText) || null,
          groupKey: text(values.groupKey) || null,
          ...order(values.sortOrder),
          surfaces: ids(values.surfaces) as Changes["surfaces"],
          isRequired: Boolean(values.isRequired),
          ...rolesOf(values),
          isUnique: Boolean(values.isUnique),
          isSearchable: Boolean(values.isSearchable),
          isActive: Boolean(values.isActive),
          ...(config !== undefined && { config }),
        } satisfies Changes,
      };
    },
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
  blocks: {
    "earlier-answers-stay": { kind: "callout", source: thisField, when: answered },
    translations: { kind: "custom", Component: FieldTranslations },
  },
};

/** The edit form was opened on the field as it was before this. */
const backToList = (_answer: never, tools: PageTools, _field: unknown, page: PageParams) => {
  if (page.id) tools.go("list");
};

export const binding: PageBinding = {
  recordName: nameOf,
  views: { list, form: create, edit },
  actions: {
    "switch-off": { when: active },
    delete: { when: unanswered },
    // The page says why it is not deleted, and offers the switch in its place.
    "delete-answered": { when: (field: Field) => active(field) && answered(field) },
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
      after: backToList,
    },
    deleteEmpty: {
      kind: "confirm",
      request: (field: Field) => ({ params: { id: idOf(field) } }),
      after: backToList,
      // Somebody answered it since it was counted.
      refusals: { "profile_field.still_answered": "delete" },
    },
    delete: { kind: "custom", Component: AnsweredFieldDialog },
    translate: { kind: "custom", Component: translateDialog("translate", "profileField") },
    clearTranslation: { kind: "custom", Component: ClearTranslationDialog },
  },
};
