import {
  addSpecFormGroup,
  addSpecFormKey,
  createSpecForm,
  deleteSpecForm,
  deleteSpecFormGroup,
  deleteSpecFormKey,
  getSpecForm,
  listSpecForms,
  reorderSpecFormGroups,
  reorderSpecFormKeys,
  setSpecFormGroupTranslation,
  setSpecFormKeyTranslation,
  setSpecFormTranslation,
  updateSpecForm,
  updateSpecFormGroup,
  updateSpecFormKey,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type SpecForm = NonNullable<Answer<"getSpecForm">["form"]>;
type Group = SpecForm["groups"][number];
type Key = Group["keys"][number];

const key = (
  id: string,
  name: string,
  label: string,
  type: Key["type"],
  more: Partial<Key> = {},
): Key => ({
  id,
  key: name,
  label,
  type,
  unit: null,
  options: [],
  config: {},
  sortOrder: 0,
  isActive: true,
  translations: {},
  optionLabels: {},
  ...more,
});

const group = (id: string, name: string, keys: Key[], more: Partial<Group> = {}): Group => ({
  id,
  name,
  description: null,
  sortOrder: 0,
  isActive: true,
  keys: keys.map((one, sortOrder) => ({ ...one, sortOrder })),
  translations: {},
  ...more,
});

const form = (
  id: string,
  name: string,
  title: string,
  groups: Group[],
  more: Partial<SpecForm> = {},
): SpecForm => ({
  id,
  key: name,
  name: title,
  description: null,
  isActive: true,
  groups: groups.map((one, sortOrder) => ({ ...one, sortOrder })),
  translations: {},
  createdAt: "2026-05-02T08:00:00.000Z",
  updatedAt: "2026-12-18T08:00:00.000Z",
  ...more,
});

/** The body material of the first form is an option products already hold. */
const HELD = "Cast iron";

const seed = (): SpecForm[] => [
  form(
    "spf_kitchen",
    "kitchenware",
    "Kitchenware",
    [
      group("spg_size", "Size and weight", [
        key("spk_diameter", "diameter", "Diameter", "NUMBER", {
          unit: "cm",
          config: { min: 10, max: 60, placeholder: "28" },
          translations: { en: { label: "Width across", unit: "cm" } },
        }),
        key("spk_weight", "weight", "Weight", "NUMBER", { unit: "g" }),
      ]),
      group("spg_material", "Material and coating", [
        key("spk_body", "body_material", "Body material", "SELECT", {
          options: ["Steel", HELD, "Ceramic"],
          config: { required: true },
          translations: { en: { label: "Body" } },
          optionLabels: { en: { Steel: "Stainless steel" } },
        }),
        key("spk_stick", "non_stick", "Non-stick", "BOOLEAN"),
        key("spk_note", "coating_note", "Coating note", "TEXTAREA", { isActive: false }),
      ]),
      group("spg_care", "Care", [], { isActive: false }),
    ],
    { translations: { en: { name: "For the kitchen" } } },
  ),
  form(
    "spf_books",
    "books",
    "Books",
    [group("spg_print", "Print", [key("spk_pages", "pages", "Pages", "NUMBER")])],
    { translations: { en: { name: "Books" } } },
  ),
  form("spf_old", "electronics-v1", "Electronics (old)", [], { isActive: false }),
];

/** Everything here with words of its own, as the translation surface asks for it. */
export const specWords = () => {
  const forms = seed();
  const groups = forms.flatMap((one) => one.groups);
  return { specForm: forms, specGroup: groups, specKey: groups.flatMap((one) => one.keys) };
};

/** A form as every answer but its own has it: without what is in it. */
/** Only the read of a whole form answers its translations. */
const bareKey = (one: Key) => {
  const rest: Partial<Key> = { ...one };
  delete rest.translations;
  delete rest.optionLabels;
  return rest;
};
const bareGroup = (one: Group) => {
  const rest: Partial<Group> = { ...one, keys: undefined };
  delete rest.translations;
  return { ...rest, keys: one.keys.map(bareKey) };
};

const without = ({ id, key, name, description, isActive, createdAt, updatedAt }: SpecForm) => ({
  id,
  key,
  name,
  description,
  isActive,
  createdAt,
  updatedAt,
});

export function specFormAnswers(): FixtureAnswer[] {
  let forms = seed();
  let made = 0;

  const missing = () => refuse(404, "NOT_FOUND", "spec.not_found", "There is no such record.");
  const find = (id: string | undefined) => forms.find((one) => one.id === id);
  const keep = (next: SpecForm): SpecForm => {
    forms = forms.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const groupIn = (params: Readonly<Record<string, string>>) =>
    find(params.id)?.groups.find((one) => one.id === params.groupId);
  const keepGroup = (formId: string, next: Group): Group => {
    const found = find(formId)!;
    keep({ ...found, groups: found.groups.map((one) => (one.id === next.id ? next : one)) });
    return next;
  };
  const inOrder = <One extends { id: string; sortOrder: number }>(
    list: readonly One[],
    ids: unknown,
  ): One[] | null => {
    const wanted = ids as string[];
    const sorted = wanted.flatMap((id) => list.find((one) => one.id === id) ?? []);
    return sorted.length === list.length
      ? sorted.map((one, sortOrder) => ({ ...one, sortOrder }))
      : null;
  };
  const incomplete = () =>
    refuse(400, "VALIDATION_FAILED", "spec.reorder_incomplete", "Send every id once.");

  return [
    [listSpecForms, (request) => paged("forms", forms.map(without), request)],
    [
      getSpecForm,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ form: found }) : missing();
      },
    ],
    [
      createSpecForm,
      ({ body }) => {
        if (forms.some((one) => one.key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "spec.a_spec_form_with_that_key",
            "A form with this key exists.",
          );
        }
        made += 1;
        const created = form(`spf_new_${made}`, String(body.key), String(body.name), [], {
          description: (body.description as string | null) ?? null,
          isActive: body.isActive !== false,
        });
        forms = [...forms, created];
        return ok({ form: without(created) }, 201);
      },
    ],
    [
      updateSpecForm,
      ({ params, body }) => {
        const found = find(params.id);
        return found
          ? ok({ form: without(keep({ ...found, ...(body as Partial<SpecForm>) })) })
          : missing();
      },
    ],
    [
      deleteSpecForm,
      ({ params }) => {
        if (!find(params.id)) return missing();
        forms = forms.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      reorderSpecFormGroups,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const groups = inOrder(found.groups, body.orderedIds);
        return groups
          ? ok({ form: { ...keep({ ...found, groups }), groups: groups.map(bareGroup) } })
          : incomplete();
      },
    ],
    [
      addSpecFormGroup,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        made += 1;
        const added = group(`spg_new_${made}`, String(body.name), [], {
          description: (body.description as string | null) ?? null,
          isActive: body.isActive !== false,
          sortOrder: found.groups.length,
        });
        keep({ ...found, groups: [...found.groups, added] });
        return ok({ group: bareGroup(added) }, 201);
      },
    ],
    [
      updateSpecFormGroup,
      ({ params, body }) => {
        const found = groupIn(params);
        return found
          ? ok({
              group: bareGroup(keepGroup(params.id!, { ...found, ...(body as Partial<Group>) })),
            })
          : missing();
      },
    ],
    [
      deleteSpecFormGroup,
      ({ params }) => {
        if (!groupIn(params)) return missing();
        const found = find(params.id)!;
        keep({ ...found, groups: found.groups.filter((one) => one.id !== params.groupId) });
        return ok(null, 204);
      },
    ],
    [
      reorderSpecFormKeys,
      ({ params, body }) => {
        const found = groupIn(params);
        if (!found) return missing();
        const keys = inOrder(found.keys, body.orderedIds);
        return keys
          ? ok({ group: bareGroup(keepGroup(params.id!, { ...found, keys })) })
          : incomplete();
      },
    ],
    [
      addSpecFormKey,
      ({ params, body }) => {
        const found = groupIn(params);
        if (!found) return missing();
        const taken = find(params.id)!.groups.some((one) =>
          one.keys.some((other) => other.key === body.key),
        );
        if (taken) {
          return refuse(
            409,
            "CONFLICT",
            "spec.a_key_with_that_machine_key",
            "This key exists in this form.",
          );
        }
        made += 1;
        const added = key(
          `spk_new_${made}`,
          String(body.key),
          String(body.label),
          body.type as Key["type"],
          {
            unit: (body.unit as string | null) ?? null,
            options: (body.options as string[] | undefined) ?? [],
            config: (body.config as Key["config"] | undefined) ?? {},
            isActive: body.isActive !== false,
            sortOrder: found.keys.length,
          },
        );
        keepGroup(params.id!, { ...found, keys: [...found.keys, added] });
        return ok({ key: bareKey(added) }, 201);
      },
    ],
    [
      updateSpecFormKey,
      ({ params, body }) => {
        const own = groupIn(params);
        const found = own?.keys.find((one) => one.id === params.keyId);
        if (!own || !found) return missing();
        const options = body.options as string[] | undefined;
        if (options && found.options.includes(HELD) && !options.includes(HELD)) {
          return refuse(
            409,
            "CONFLICT",
            "spec.option_has_values",
            `Products hold “${HELD}”, so it stays as it is.`,
          );
        }
        const next: Key = { ...found, ...(body as Partial<Key>) };
        keepGroup(params.id!, {
          ...own,
          keys: own.keys.map((one) => (one.id === next.id ? next : one)),
        });
        return ok({ key: bareKey(next) });
      },
    ],
    [
      deleteSpecFormKey,
      ({ params }) => {
        const own = groupIn(params);
        if (!own?.keys.some((one) => one.id === params.keyId)) return missing();
        keepGroup(params.id!, {
          ...own,
          keys: own.keys.filter((one) => one.id !== params.keyId),
        });
        return ok(null, 204);
      },
    ],
    // A translation is answered with the words in the form's own language.
    [
      setSpecFormTranslation,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ form: without(found) }) : missing();
      },
    ],
    [
      setSpecFormGroupTranslation,
      ({ params }) => {
        const found = groupIn(params);
        return found ? ok({ group: bareGroup(found) }) : missing();
      },
    ],
    [
      setSpecFormKeyTranslation,
      ({ params }) => {
        const found = groupIn(params)?.keys.find((one) => one.id === params.keyId);
        return found ? ok({ key: bareKey(found) }) : missing();
      },
    ],
  ];
}
