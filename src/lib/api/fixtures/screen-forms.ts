import {
  createForm,
  createFormField,
  deleteForm,
  deleteFormField,
  getForm,
  getFormField,
  listFormFieldForms,
  listFormFields,
  listForms,
  updateForm,
  updateFormField,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Form = NonNullable<Answer<"getForm">["form"]>;
type Question = NonNullable<Form["fields"]>[number];
type Field = NonNullable<Answer<"getFormField">["field"]>;

const field = (id: string, key: string, label: string, more: Partial<Field> = {}): Field => ({
  id,
  key,
  label,
  type: "TEXT",
  placeholder: null,
  helpText: null,
  options: null,
  minLength: null,
  maxLength: null,
  config: null,
  requiredByDefault: false,
  isActive: true,
  ...more,
});

/** Invented: nothing here is anybody's. */
const bank = (): Field[] => [
  field("ff_name", "full_name", "Full name", { requiredByDefault: true }),
  field("ff_email", "email", "Email", { type: "EMAIL" }),
  field("ff_kind", "request_kind", "Kind of request", {
    type: "RADIO",
    options: [
      { label: "Retail", value: "retail" },
      { label: "Wholesale", value: "wholesale" },
    ],
  }),
  field("ff_file", "drawing", "Drawing", {
    type: "FILE",
    config: { uploadPolicyKey: "form_file" },
  }),
  field("ff_old", "old_code", "Old referral code", { isActive: false }),
];

const asked = (one: Field, sortOrder: number, required = false): Question => ({
  fieldId: one.id,
  id: `q_${one.id}_${sortOrder}`,
  key: one.key,
  label: one.label,
  type: one.type,
  options: one.options,
  placeholder: one.placeholder,
  helpText: one.helpText,
  minLength: one.minLength,
  maxLength: one.maxLength,
  labelOverride: null,
  visibleWhen: null,
  required,
  sortOrder,
});

const seed = (fields: Field[]): Form[] => [
  {
    id: "form_quote",
    slug: "quote",
    title: "Request a quote",
    description: null,
    status: "PUBLISHED",
    ackHeadline: null,
    ackSubject: null,
    ackBody: null,
    honeypotKey: null,
    createdAt: "2026-11-02T08:00:00.000Z",
    updatedAt: "2026-12-01T08:00:00.000Z",
    notifyEmails: ["sales@example.test"],
    fields: [asked(fields[0]!, 0, true), asked(fields[1]!, 1, true)],
  },
  {
    id: "form_contact",
    slug: "contact",
    title: "Contact us",
    description: null,
    status: "PUBLISHED",
    ackHeadline: null,
    ackSubject: null,
    ackBody: null,
    honeypotKey: null,
    createdAt: "2026-11-02T08:00:00.000Z",
    updatedAt: "2026-12-01T08:00:00.000Z",
    notifyEmails: [],
    fields: [asked(fields[1]!, 0)],
  },
  {
    id: "form_event",
    slug: "event",
    title: "Event sign-up",
    description: null,
    status: "DRAFT",
    ackHeadline: null,
    ackSubject: null,
    ackBody: null,
    honeypotKey: null,
    createdAt: "2026-11-02T08:00:00.000Z",
    updatedAt: "2026-12-01T08:00:00.000Z",
    notifyEmails: [],
    fields: [],
  },
];

export function formAnswers(): FixtureAnswer[] {
  let fields = bank();
  let forms = seed(fields);
  let made = 0;
  const noForm = () => refuse(404, "NOT_FOUND", "forms.not_found", "There is no such form.");
  const noField = () =>
    refuse(404, "NOT_FOUND", "forms.field_not_found", "There is no such question.");
  const form = (id: string | undefined) => forms.find((one) => one.id === id);
  const keepForm = (next: Form) => {
    forms = forms.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const keepField = (next: Field) => {
    fields = fields.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  /** The questions a form was sent, filled in from the bank. */
  const assigned = (sent: unknown): Question[] =>
    ((sent ?? []) as { fieldId: string; required?: boolean; sortOrder?: number }[]).flatMap(
      ({ fieldId, required, sortOrder }, index) => {
        const found = fields.find((one) => one.id === fieldId);
        return found ? [asked(found, sortOrder ?? index, required === true)] : [];
      },
    );

  return [
    [
      listForms,
      (request) => {
        const { status, slug } = request.query;
        return paged(
          "forms",
          forms.filter((one) => (!status || one.status === status) && (!slug || one.slug === slug)),
          request,
        );
      },
    ],
    [
      getForm,
      ({ params }) => {
        const found = form(params.id);
        // Where it is used is on its own read alone, as in core.
        const usedBy =
          found?.id === "form_quote"
            ? [
                {
                  kind: "content_type_case" as const,
                  id: "cty_5",
                  key: "article",
                  name: "Article",
                },
                {
                  kind: "helpdesk_intake" as const,
                  id: null,
                  key: "helpdesk_intake_forms",
                  name: null,
                },
              ]
            : [];
        return found ? ok({ form: { ...found, usedBy } }) : noForm();
      },
    ],
    [
      createForm,
      ({ body }) => {
        if (forms.some((one) => one.slug === body.slug)) {
          return refuse(409, "CONFLICT", "forms.slug_taken", "Another form has this address.");
        }
        made += 1;
        const created: Form = {
          id: `form_new_${made}`,
          slug: String(body.slug),
          title: String(body.title),
          description: (body.description as string | undefined) ?? null,
          status: "DRAFT",
          ackHeadline: null,
          ackSubject: null,
          ackBody: null,
          honeypotKey: null,
          notifyEmails: [],
          fields: assigned(body.fields),
        };
        forms = [...forms, created];
        return ok({ form: created }, 201);
      },
    ],
    [
      updateForm,
      ({ params, body }) => {
        const found = form(params.id);
        if (!found) return noForm();
        const { fields: sent, ...rest } = body;
        return ok({
          form: keepForm({
            ...found,
            ...(rest as Partial<Form>),
            ...(sent === undefined ? {} : { fields: assigned(sent) }),
          }),
        });
      },
    ],
    [
      deleteForm,
      ({ params }) => {
        const found = form(params.id);
        if (!found) return noForm();
        if (found.status !== "DRAFT") {
          return refuse(
            409,
            "CONFLICT",
            "form.form_has_submissions",
            "A form with leads cannot be deleted.",
          );
        }
        forms = forms.filter((one) => one.id !== params.id);
        return ok({ deleted: true });
      },
    ],
    [
      listFormFields,
      (request) => {
        const { type, isActive } = request.query;
        return paged(
          "fields",
          fields.filter(
            (one) =>
              (!type || one.type === type) && (!isActive || String(one.isActive) === isActive),
          ),
          request,
        );
      },
    ],
    [
      getFormField,
      ({ params }) => {
        const found = fields.find((one) => one.id === params.id);
        return found ? ok({ field: found }) : noField();
      },
    ],
    [
      createFormField,
      ({ body }) => {
        if (fields.some((one) => one.key === body.key)) {
          return refuse(409, "CONFLICT", "forms.field_key_taken", "Another question has this key.");
        }
        made += 1;
        const created = field(`ff_new_${made}`, String(body.key), String(body.label), {
          ...(body as Partial<Field>),
        });
        fields = [...fields, created];
        return ok({ field: created }, 201);
      },
    ],
    [
      updateFormField,
      ({ params, body }) => {
        const found = fields.find((one) => one.id === params.id);
        return found
          ? ok({ field: keepField({ ...found, ...(body as Partial<Field>) }) })
          : noField();
      },
    ],
    [
      listFormFieldForms,
      ({ params }) => {
        if (!fields.some((one) => one.id === params.id)) return noField();
        const holding = forms.flatMap((one) => {
          const asked = one.fields?.find((q) => q.fieldId === params.id);
          return asked
            ? [
                {
                  id: one.id,
                  slug: one.slug,
                  title: one.title,
                  status: one.status ?? "DRAFT",
                  required: asked.required ?? false,
                  sortOrder: asked.sortOrder ?? 0,
                },
              ]
            : [];
        });
        return ok({ forms: holding, total: holding.length });
      },
    ],
    [
      deleteFormField,
      ({ params }) => {
        const found = fields.find((one) => one.id === params.id);
        if (!found) return noField();
        if (forms.some((one) => one.fields?.some((q) => q.fieldId === found.id))) {
          return refuse(409, "CONFLICT", "form.field_in_use", "The question is still in a form.");
        }
        fields = fields.filter((one) => one.id !== params.id);
        return ok({ deleted: true });
      },
    ],
  ];
}
