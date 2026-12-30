import {
  getForm,
  getFormField,
  listFormFields,
  listForms,
  listLabels,
  listUploadPolicies,
  updateForm,
  updateFormField,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  ChoiceSource,
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordSource,
} from "@/lib/pages/binding";

import { DeleteFieldDialog } from "./DeleteFieldDialog";
import { DeleteFormDialog } from "./DeleteFormDialog";
import { DisableFormDialog } from "./DisableFormDialog";
import { ExportLeadsDialog } from "./ExportLeadsDialog";
import { FieldFormsDialog } from "./field-forms";
import { FormQuestions } from "./FormQuestions";
import { FormUses } from "./FormUses";
import { savedViewsFor } from "../saved-views";
import { FieldElsewhere, HasLeads } from "./refused";
import {
  CHOICE_TYPES,
  leadsHref,
  TYPES,
  type Bank,
  type BankField,
  type Form,
  type Listed,
} from "./forms";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const optional = (value: unknown) => text(value) || null;
const count = (value: unknown) =>
  value === null || value === undefined || value === "" ? null : Number(value);

const SLUG = { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 120 };
const KEY = { pattern: "^[a-z][a-z0-9_]*$", maxLength: 80 };

type Status = NonNullable<Form["status"]>;
const STATUSES = { draft: "DRAFT", published: "PUBLISHED", disabled: "DISABLED" } as const;

const standing = (status: Status | undefined, { words }: Reading): Chip => {
  switch (status) {
    case "PUBLISHED":
      return { label: words("published"), tone: "success" };
    case "DISABLED":
      return { label: words("disabled"), tone: "neutral" };
    default:
      return { label: words("draft"), tone: "info" };
  }
};

const typeName = (type: string | undefined, { words }: Reading) =>
  type ? words(`type.${type}`) : null;

/* ---- The forms ---------------------------------------------------------- */

const formSource: RecordSource<Form> = {
  operation: getForm,
  pick: (answer: Answer<"getForm">) => answer.form,
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listForms,
  rowId: ({ id = "" }) => id,
  rowName: ({ title }, { words }) => title || words("untitled"),
  rowParams: ({ id = "" }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "drafts",
      words: "figure-drafts",
      filter: { key: "status", value: "DRAFT" },
      tone: "neutral",
    },
    {
      name: "published",
      words: "figure-published",
      filter: { key: "status", value: "PUBLISHED" },
      tone: "success",
    },
    {
      name: "disabled",
      words: "figure-disabled",
      filter: { key: "status", value: "DISABLED" },
      tone: "warning",
    },
  ],
  columns: {
    // The slug under the name, as the form is told from its siblings by it.
    title: {
      value: ({ title, slug }, { words }) => ({
        title: title || words("untitled"),
        subtitle: slug,
      }),
    },
    status: { value: ({ status }, reading) => standing(status, reading) },
    fields: { value: ({ fields }) => fields?.length ?? 0 },
    notify: { value: ({ notifyEmails }) => notifyEmails?.join(", ") },
    created: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    status: {
      key: "status",
      options: (reading) =>
        Object.values(STATUSES).map((value) => ({ value, label: standing(value, reading).label })),
    },
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        query: () => ({ filters: { ownerType: "forms" } }),
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
  },
  savedViews: savedViewsFor("forms", listForms.list),
};

const settings = {
  title: { name: "title", rules: { maxLength: 200 } },
  slug: { name: "slug", rules: SLUG, errors: ["form.a_form_with_that_slug_already"] },
  description: { name: "description" },
} satisfies FieldBindings;

const create: FormBinding<Form> = {
  kind: "form",
  fields: settings,
  request: (values) => ({
    body: {
      title: text(values.title),
      slug: text(values.slug),
      ...(optional(values.description) ? { description: optional(values.description) } : {}),
    } satisfies Body<"createForm">,
  }),
  after: ({ form }: Answer<"createForm">, tools) => tools.go("edit", { id: form?.id ?? "" }),
};

const edit: FormBinding<Form> = {
  kind: "form",
  fields: {
    ...settings,
    status: { name: "status", values: STATUSES },
    ackHeadline: { name: "ackHeadline" },
    ackSubject: { name: "ackSubject" },
    ackBody: { name: "ackBody" },
    // A list of addresses: the design draws the chips with a `+ Add` at the end.
    notifyEmails: { name: "notifyEmails", config: () => ({ addButton: true }) },
    honeypotKey: { name: "honeypotKey", rules: { maxLength: 80 } },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  blocks: {
    "questions-in-this-form": { kind: "custom", Component: FormQuestions },
    "where-this-form-is-used": { kind: "custom", Component: FormUses },
  },
  edit: {
    source: formSource,
    operation: updateForm,
    name: ({ title }) => title ?? "",
    chips: (form, reading) => [standing(form.status, reading)],
    initial: (form) => ({
      title: form.title ?? "",
      slug: form.slug ?? "",
      description: form.description ?? "",
      status: form.status ?? "DRAFT",
      ackHeadline: form.ackHeadline ?? "",
      ackSubject: form.ackSubject ?? "",
      ackBody: form.ackBody ?? "",
      notifyEmails: form.notifyEmails ?? [],
      honeypotKey: form.honeypotKey ?? "",
    }),
    // The questions are not sent: they have a block of their own, and an update that
    // names none leaves them as they are.
    request: (values, params, form) => ({
      params: { id: params.id ?? form.id ?? "" },
      body: {
        title: text(values.title),
        slug: text(values.slug),
        description: optional(values.description),
        status: (text(values.status) || "DRAFT") as Status,
        ackHeadline: optional(values.ackHeadline),
        ackSubject: optional(values.ackSubject),
        ackBody: optional(values.ackBody),
        notifyEmails: ((values.notifyEmails ?? []) as string[]).map((one) => one.trim()),
        honeypotKey: optional(values.honeypotKey),
      } satisfies Body<"updateForm">,
    }),
  },
};

const publish: ConfirmDialogBinding<Listed> = {
  kind: "confirm",
  request: ({ id }) => ({
    params: { id: id ?? "" },
    body: { status: "PUBLISHED" } satisfies Body<"updateForm">,
  }),
};

/* ---- The questions ------------------------------------------------------ */

const fieldSource: RecordSource<BankField> = {
  operation: getFormField,
  pick: (answer: Answer<"getFormField">) => answer.field,
};

const fieldList: ListBinding<Bank> = {
  kind: "list",
  operation: listFormFields,
  rowId: ({ id = "" }) => id,
  rowName: ({ label, key }) => label || key || "",
  rowParams: ({ id = "" }) => ({ id }),
  counts: [{ words: "count-questions" }],
  columns: {
    label: { value: ({ label }) => label },
    key: { value: ({ key }) => key },
    type: {
      value: ({ type }, reading): Chip | null =>
        type ? { label: typeName(type, reading) ?? type, tone: "neutral" } : null,
    },
    opts: { value: ({ options }) => options?.length ?? 0 },
    active: { value: ({ isActive }) => isActive },
  },
  filters: {
    type: {
      key: "type",
      options: (reading) => TYPES.map((type) => ({ value: type, label: typeName(type, reading)! })),
    },
    active: {
      key: "isActive",
      options: ({ words }) => [
        { value: "true", label: words("active-only") },
        { value: "false", label: words("retired-only") },
      ],
    },
  },
};

const policies: ChoiceSource = {
  operation: listUploadPolicies,
  choice: (policy: Row<"listUploadPolicies", "policies">) =>
    policy.key ? { value: policy.key, label: policy.displayTitle ?? policy.key } : null,
};

const fieldFields: FieldBindings = {
  label: { name: "label" },
  key: { name: "key", rules: KEY, errors: ["form.field_key_in_use"] },
  type: {
    name: "type",
    options: (reading) => TYPES.map((type) => ({ value: type, label: typeName(type, reading)! })),
  },
  placeholder: { name: "placeholder" },
  helpText: { name: "helpText" },
  options: {
    name: "options",
    columns: { label: { name: "label" }, value: { name: "value", ltr: true } },
    newRow: { label: "", value: "" },
  },
  minLength: { name: "minLength", rules: { min: 0 } },
  maxLength: { name: "maxLength", rules: { min: 0 } },
  uploadPolicyKey: { name: "uploadPolicyKey", choices: policies },
  requiredByDefault: { name: "requiredByDefault" },
  isActive: { name: "isActive" },
};

type Row2 = { label?: unknown; value?: unknown };

/** What both forms send. A type with no list of options sends none. */
const question = (values: Record<string, unknown>) => {
  const type = text(values.type);
  const options = ((values.options ?? []) as Row2[])
    .map(({ label, value }) => ({ label: text(label), value: text(value) }))
    .filter(({ label, value }) => label && value);
  const policy = optional(values.uploadPolicyKey);
  return {
    label: text(values.label),
    key: text(values.key),
    type: type as (typeof TYPES)[number],
    placeholder: optional(values.placeholder),
    helpText: optional(values.helpText),
    options: CHOICE_TYPES.includes(type) ? options : null,
    minLength: count(values.minLength),
    maxLength: count(values.maxLength),
    config: type === "FILE" && policy ? { uploadPolicyKey: policy } : null,
    requiredByDefault: values.requiredByDefault === true,
    isActive: values.isActive !== false,
  };
};

const kept = (one: { id?: string } | undefined) => Boolean(one?.id);

const field: FormBinding<BankField> = {
  kind: "form",
  fields: fieldFields,
  // A question that is not kept yet is in no form.
  blocks: { "an-edit-reaches-everywhere": { kind: "callout", when: kept } },
  initial: { type: "TEXT", options: [], requiredByDefault: false, isActive: true },
  request: (values) => ({ body: question(values) satisfies Body<"createFormField"> }),
  after: (_made: Answer<"createFormField">, tools) => tools.go("fields"),
  edit: {
    source: fieldSource,
    operation: updateFormField,
    name: ({ label }) => label ?? "",
    // The view's own title is the new question's: an edit says which one it is.
    title: "field-edit-title",
    initial: (one) => ({
      label: one.label ?? "",
      key: one.key ?? "",
      type: one.type ?? "TEXT",
      placeholder: one.placeholder ?? "",
      helpText: one.helpText ?? "",
      options: one.options ?? [],
      minLength: one.minLength ?? null,
      maxLength: one.maxLength ?? null,
      uploadPolicyKey: one.config?.uploadPolicyKey ?? null,
      requiredByDefault: one.requiredByDefault === true,
      isActive: one.isActive !== false,
    }),
    request: (values, params, one) => ({
      params: { id: params.id ?? one.id ?? "" },
      body: question(values) satisfies Body<"updateFormField">,
    }),
  },
};

export const binding: PageBinding = {
  recordName: ({ title, label }: { title?: string; label?: string }) => title ?? label ?? "",
  views: { list, edit, form: create, fields: fieldList, field },
  actions: {
    publish: { when: ({ status }: Listed) => status !== "PUBLISHED" },
    disable: { when: ({ status }: Listed) => status === "PUBLISHED" },
    "see-its-leads": { href: ({ slug }: Listed) => (slug ? leadsHref(slug) : null) },
    "forms-with-this-question": { when: kept },
    // On the form's own page: no longer taken, and its public address closes.
    "back-to-draft": {
      when: ({ status }: Listed) => status !== undefined && status !== "DRAFT",
      request: ({ id }: Listed) => ({
        params: { id: id ?? "" },
        body: { status: "DRAFT" } satisfies Body<"updateForm">,
      }),
    },
    retire: {
      when: ({ isActive }: Bank) => isActive !== false,
      request: ({ id }: Bank) => ({
        params: { id: id ?? "" },
        body: { isActive: false } satisfies Body<"updateFormField">,
      }),
    },
  },
  dialogs: {
    publish,
    disable: { kind: "custom", Component: DisableFormDialog },
    disableUsed: { kind: "custom", Component: DisableFormDialog },
    hasLeads: { kind: "custom", Component: HasLeads },
    export: { kind: "custom", Component: ExportLeadsDialog },
    fieldForms: { kind: "custom", Component: FieldFormsDialog },
    fieldElsewhere: { kind: "custom", Component: FieldElsewhere },
    delete: { kind: "custom", Component: DeleteFormDialog },
    deleteField: { kind: "custom", Component: DeleteFieldDialog },
  },
};
