import {
  createProfileField,
  deactivateProfileField,
  deleteProfileField,
  getProfileField,
  listProfileFields,
  updateProfileField,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Field = NonNullable<Row<"listProfileFields", "fields">>;

const field = (
  key: string,
  label: string,
  type: Field["type"],
  more: Partial<Field> = {},
): Field => ({
  id: `pf_${key}`,
  key,
  label,
  type,
  groupKey: null,
  helpText: null,
  placeholder: null,
  config: null,
  sortOrder: 10,
  surfaces: ["profile"],
  involvedRoleIds: [],
  isRequired: false,
  requiredRoleIds: [],
  isUnique: false,
  isSearchable: false,
  isActive: true,
  answerCount: 0,
  createdAt: "2025-06-23T08:00:00.000Z",
  ...more,
});

/** Invented questions: nothing here is anybody's. */
const seed = (): Field[] => [
  field("national_id", "National ID", "text", {
    groupKey: "identity",
    isRequired: true,
    isUnique: true,
    answerCount: 1942,
    config: { maxLength: 10, checksum: "mod11_descending" },
  }),
  field("birth_date", "Date of birth", "date", { groupKey: "identity", sortOrder: 20 }),
  field("company_name", "Company name", "text", {
    groupKey: "business",
    sortOrder: 30,
    surfaces: ["profile", "operator"],
    requiredRoleIds: ["role_support"],
    isSearchable: true,
    answerCount: 48,
    createdAt: "2025-08-09T08:00:00.000Z",
    config: { maxLength: 120 },
  }),
  field("diet", "Dietary needs", "select", {
    groupKey: "events",
    sortOrder: 35,
    config: {
      options: [
        { value: "none", label: "None" },
        { value: "vegetarian", label: "Vegetarian" },
      ],
    },
  }),
  field("customer_notes", "Notes", "textarea", {
    sortOrder: 40,
    surfaces: ["operator"],
    isActive: false,
  }),
];

/**
 * Core's check of a text field's pattern: at most 200 characters, a regular
 * expression that compiles, and only on a text or long-text field. Core also
 * refuses one that could stall it; this stand-in counts open-ended repeats.
 */
function patternRefusal(type: unknown, config: unknown) {
  const pattern = (config as { pattern?: unknown } | null | undefined)?.pattern;
  if (pattern === undefined) return null;
  const compiles = (() => {
    try {
      new RegExp(String(pattern), "u");
      return true;
    } catch {
      return false;
    }
  })();
  const repeats = String(pattern).match(/[*+]|\{\d+,\}/g)?.length ?? 0;
  const fine =
    typeof pattern === "string" &&
    pattern !== "" &&
    pattern.length <= 200 &&
    (type === "text" || type === "textarea") &&
    compiles &&
    repeats <= 3;
  if (fine) return null;
  const message =
    "A pattern must be a valid regular expression of at most 200 characters, and only a text or long-text field takes one.";
  return {
    ok: false as const,
    status: 422,
    body: {
      error: {
        code: "VALIDATION_ERROR",
        key: "profile_field.pattern_invalid",
        message,
        details: { fields: { "config.pattern": message } },
      },
    },
  };
}

export function profileFieldAnswers(): FixtureAnswer[] {
  let fields = seed();

  const missing = () =>
    refuse(404, "NOT_FOUND", "profile_field.not_found", "There is no such field.");
  const find = (id: string | undefined) => fields.find((one) => one.id === id);
  const keep = (next: Field): Field => {
    fields = fields.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [
      listProfileFields,
      (request) =>
        paged(
          "fields",
          fields.filter(({ isActive }) =>
            request.query.isActive
              ? String(isActive) === request.query.isActive
              : request.query.includeInactive === "true" || isActive,
          ),
          request,
        ),
    ],
    [
      getProfileField,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ field: found }) : missing();
      },
    ],
    [
      createProfileField,
      ({ body }) => {
        const refused = patternRefusal(body.type, body.config);
        if (refused) return refused;
        if (fields.some((one) => one.key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "profile_field.key_taken",
            "This key is taken, perhaps by a switched-off field.",
          );
        }
        const created: Field = {
          ...field(String(body.key), String(body.label), body.type as Field["type"]),
          id: `pf_${fields.length + 1}`,
          ...(body as Partial<Field>),
          createdAt: new Date().toISOString(),
        };
        fields = [...fields, created];
        return ok({ field: created }, 201);
      },
    ],
    [
      updateProfileField,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const refused = patternRefusal(body.type ?? found.type, body.config);
        if (refused) return refused;
        return ok({ field: keep({ ...found, ...(body as Partial<Field>) }) });
      },
    ],
    [
      deactivateProfileField,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ field: keep({ ...found, isActive: false }) }) : missing();
      },
    ],
    [
      deleteProfileField,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.answerCount) {
          return refuse(
            409,
            "CONFLICT",
            "profile_field.still_answered",
            `${found.answerCount} account(s) still answer ${found.label}. Retire it instead, which keeps their answers.`,
          );
        }
        fields = fields.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
