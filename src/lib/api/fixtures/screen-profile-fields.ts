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
  ...more,
});

/** Invented questions: nothing here is anybody's. */
const seed = (): Field[] => [
  field("national_id", "National ID", "text", {
    groupKey: "identity",
    isRequired: true,
    isUnique: true,
  }),
  field("birth_date", "Date of birth", "date", { groupKey: "identity", sortOrder: 20 }),
  field("company_name", "Company name", "text", {
    groupKey: "business",
    sortOrder: 30,
    surfaces: ["profile", "operator"],
    requiredRoleIds: ["role_support"],
    isSearchable: true,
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

export function profileFieldAnswers(): FixtureAnswer[] {
  let fields = seed();

  const missing = () =>
    refuse(404, "NOT_FOUND", "profile_fields.not_found", "There is no such field.");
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
          fields.filter((one) => request.query.includeInactive === "true" || one.isActive),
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
        if (fields.some((one) => one.key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "profile_fields.key_taken",
            "This key is taken, perhaps by a switched-off field.",
          );
        }
        const created: Field = {
          ...field(String(body.key), String(body.label), body.type as Field["type"]),
          id: `pf_${fields.length + 1}`,
          ...(body as Partial<Field>),
        };
        fields = [...fields, created];
        return ok({ field: created }, 201);
      },
    ],
    [
      updateProfileField,
      ({ params, body }) => {
        const found = find(params.id);
        return found ? ok({ field: keep({ ...found, ...(body as Partial<Field>) }) }) : missing();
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
        // The one question of these that has been answered.
        if (found.key === "company_name") {
          return refuse(409, "CONFLICT", "profile_fields.has_answers", "People have answered it.");
        }
        fields = fields.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
