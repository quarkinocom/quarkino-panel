import {
  attachContentTypeField,
  createContentField,
  createContentType,
  createFieldSet,
  deactivateContentField,
  deleteContentField,
  deleteFieldSet,
  detachContentTypeField,
  getContentField,
  getContentType,
  getContentTypeFieldMetadata,
  getContentTypeSaleRules,
  getFieldSet,
  listContentFields,
  listContentTypes,
  listFieldOptionSources,
  listFieldSets,
  previewContentTypeSaleRules,
  reorderContentTypeFields,
  setContentTypeSaleRules,
  updateContentField,
  updateContentType,
  updateContentTypeField,
  updateFieldSet,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Type = NonNullable<Answer<"getContentType">["contentType"]>;
type Attached = NonNullable<Type["fields"]>[number];
type Field = Row<"listContentFields", "fields">;
type FieldSet = Row<"listFieldSets", "fieldSets">;
type Rules = Answer<"getContentTypeSaleRules">;
type Rule = Rules["panels"][number]["fields"][number];

const missing = () => refuse(404, "NOT_FOUND", "content.not_found", "There is nothing here.");
const taken = (key: string) => refuse(409, "CONFLICT", key, "This key is taken.");

const field = (
  id: string,
  key: string,
  label: string,
  type: Field["type"],
  more: Partial<Field> = {},
): Field => ({
  id,
  key,
  label,
  type,
  placeholder: null,
  helpText: null,
  minLength: null,
  maxLength: null,
  fieldSetKey: null,
  requiredByDefault: false,
  isActive: true,
  config: null,
  ...more,
});

const MEMBERS: NonNullable<FieldSet["members"]> = [
  { key: "city", label: "City", type: "TEXT", required: true, config: null, visibleWhen: null },
  { key: "street", label: "Street", type: "TEXTAREA", required: true, config: null },
  {
    key: "kind",
    label: "Kind",
    type: "SELECT",
    required: false,
    config: { options: [{ value: "home", label: "Home" }, { value: "work" }] },
  },
];

const FIELDS: Field[] = [
  field("cfd_1", "title", "Title", "TEXT", { minLength: 3, maxLength: 120 }),
  field("cfd_2", "category", "Category", "REFERENCE", {
    config: { refContentTypeKey: "category" },
  }),
  field("cfd_3", "colour", "Colour", "SELECT", {
    config: {
      options: [
        { value: "red", label: "Red" },
        { value: "blue", label: "Blue" },
      ],
      facet: true,
      variantOption: true,
    },
  }),
  field("cfd_4", "address", "Address", "GROUP", {
    fieldSetKey: "address",
    config: { subFields: MEMBERS },
  }),
  field("cfd_5", "weight", "Weight", "NUMBER", { config: { min: 0, max: 500, shared: true } }),
  field("cfd_6", "legacy_note", "Old note", "TEXTAREA", { isActive: false }),
];

const attached = (from: Field, sortOrder: number, more: Partial<Attached> = {}): Attached => ({
  id: `ctf_${from.id}`,
  fieldId: from.id,
  key: from.key,
  label: from.label,
  type: from.type,
  placeholder: from.placeholder,
  helpText: from.helpText,
  minLength: from.minLength,
  maxLength: from.maxLength,
  config: from.config,
  labelOverride: null,
  group: null,
  required: false,
  sortOrder,
  visibleWhen: null,
  readPermission: null,
  writePermission: null,
  computed: null,
  ...more,
});

const type = (id: string, key: string, name: string, more: Partial<Type> = {}): Type => ({
  id,
  key,
  name,
  description: null,
  kind: "COLLECTION",
  isActive: true,
  isRoutable: true,
  searchable: true,
  config: {},
  fields: [],
  version: "2026-12-01T09:00:00.000Z",
  ...more,
});

const TYPES: Type[] = [
  type("cty_1", "product", "Product", {
    description: "What the shop sells.",
    config: {
      inheritsFrom: { fieldKey: "category" },
      reverseRelations: [{ key: "reviews", fromTypeKey: "review", fromFieldKey: "product" }],
      hierarchy: { enabled: true, maxDepth: 4, composedUrls: true },
      layout: { enabled: true, container: "wide" },
      engagement: { reactions: true, pinning: true },
      ugc: { enabled: true, maxDepth: 3, rating: { enabled: true, scale: 5, required: true } },
      sale: { enabled: true },
    },
    fields: [
      attached(FIELDS[0]!, 0, { required: true, group: "general" }),
      attached(FIELDS[1]!, 1, { group: "general" }),
      attached(FIELDS[2]!, 2, { visibleWhen: { field: "category", equals: "clothes" } }),
      attached(FIELDS[4]!, 3, { group: "internal", labelOverride: "Shipping weight" }),
    ],
  }),
  type("cty_2", "category", "Category", { fields: [attached(FIELDS[0]!, 0, { required: true })] }),
  type("cty_3", "home", "Home page", { kind: "SINGLETON", searchable: false }),
  type("cty_4", "banner", "Banner", {
    kind: "BLOCK",
    isRoutable: false,
    searchable: false,
    isActive: false,
  }),
];

/** Fields of the two types entries are written in, which no other screen lists. */
const ARTICLE = [
  attached(
    field("cfd_20", "summary", "Summary", "TEXTAREA", { maxLength: 300, helpText: "For cards." }),
    0,
    { required: true, group: "general" },
  ),
  attached(field("cfd_21", "cover", "Cover", "IMAGE"), 1, { group: "general" }),
  attached(field("cfd_22", "body", "Body", "RICHTEXT"), 2, { group: "general" }),
  attached(
    field("cfd_23", "tags", "Tags", "TAXONOMY", {
      config: { taxonomyKey: "tags", multiple: true },
    }),
    3,
  ),
  attached(
    field("cfd_24", "related", "Related article", "REFERENCE", {
      config: { refContentTypeKey: "article" },
    }),
    4,
  ),
  attached(field("cfd_25", "in_person", "It happens in person", "BOOLEAN"), 5),
  attached({ ...FIELDS[3]!, id: "cfd_26", label: "Places" }, 6, {
    visibleWhen: { field: "in_person", equals: true },
  }),
  attached(field("cfd_27", "words", "Words", "NUMBER"), 7, {
    computed: { op: "concat", args: [{ field: "body" }] },
  }),
  attached(field("cfd_28", "price_cents", "Base price", "NUMBER"), 8),
];
const HERO = [
  attached(field("cfd_30", "heading", "Heading", "TEXT", { maxLength: 80 }), 0, {
    required: true,
  }),
  attached(field("cfd_31", "text", "Text", "TEXTAREA"), 1),
];

const SETS: FieldSet[] = [
  {
    id: "fst_1",
    key: "address",
    name: "Address",
    description: "Where something is sent.",
    isActive: true,
    members: MEMBERS,
    usedBy: 4,
  },
  {
    id: "fst_2",
    key: "opening_hours",
    name: "Opening hours",
    description: null,
    isActive: true,
    members: [{ key: "from", label: "From", type: "TEXT", required: true }],
    usedBy: 0,
  },
];

const rule = (key: string, kind: string, label: string, more: Partial<Rule> = {}): Rule => ({
  key,
  type: kind,
  label,
  labelKey: `sale.${key}`,
  required: false,
  disabled: false,
  ...more,
});

const PANELS: Rules["panels"] = [
  {
    key: "purchase",
    group: "sales",
    title: "Purchase limits",
    titleKey: "sale.purchase",
    description: "How much of it one order may have.",
    sortOrder: 10,
    fields: [
      rule("max_per_order", "number", "Most in one order", { min: 1, max: 100, integer: true }),
      rule("reserve_ttl_hours", "duration_hours", "Reservation holds", { min: 0, max: 720 }),
    ],
  },
  {
    key: "payment",
    group: "sales",
    title: "Payment",
    titleKey: "sale.payment",
    sortOrder: 20,
    fields: [
      rule("deposit_enabled", "boolean", "Takes a deposit"),
      rule("deposit_percent", "percent", "Deposit", {
        min: 1,
        max: 100,
        disabled: true,
        dependsOn: { field: "deposit_enabled", equals: true },
      }),
      rule("currencies", "multiselect", "Currencies", {
        maxItems: 5,
        options: [
          { value: "EUR", label: "Euro" },
          { value: "USD", label: "US dollar" },
        ],
      }),
      rule("payment_note", "alert", "Gateways are set for the whole shop."),
    ],
  },
];

const RULES: Rules = {
  typeKey: "product",
  enabled: true,
  panels: PANELS,
  values: {
    max_per_order: 10,
    reserve_ttl_hours: 24,
    deposit_enabled: false,
    deposit_percent: null,
    currencies: ["EUR"],
  },
  source: {
    max_per_order: "type",
    reserve_ttl_hours: "setting",
    deposit_enabled: "default",
    deposit_percent: "default",
    currencies: "type",
  },
  updatedAt: "2026-08-18T12:00:00.000Z",
};

type Described = Answer<"getContentTypeFieldMetadata">["fields"][number];
const VALUE_KINDS: Record<string, Described["kind"]> = {
  NUMBER: "number",
  BOOLEAN: "boolean",
  DATE: "date",
  REFERENCE: "reference",
  IMAGE: "reference",
  TAXONOMY: "list",
  GROUP: "structured",
};
/** One field of a type, as a form reads it. */
const described = (from: Attached): Described => ({
  key: from.key!,
  // Core's registry names a type in lower case here, as stage answers it.
  type: from.type!.toLowerCase(),
  kind: VALUE_KINDS[from.type!] ?? "string",
  label: from.labelOverride ?? from.label!,
  help: from.helpText,
  required: from.required === true,
  config: {
    ...from.config,
    ...(from.minLength && { minLength: from.minLength }),
    ...(from.maxLength && { maxLength: from.maxLength }),
  },
  capabilities: {},
  visibleWhen: from.visibleWhen as Described["visibleWhen"],
  ...(from.group && { group: from.group }),
  ...(from.computed && { computedFrom: ["body"], readOnly: true }),
});

/** What was set here is the type's own from then on. */
const fromType = (values: object): Rules["source"] =>
  Object.fromEntries(Object.keys(values).map((key) => [key, "type" as const]));

const optionValues = (config: Field["config"]) =>
  ((config?.options ?? []) as { value: string }[]).map(({ value }) => value);

/**
 * The lists a choice field may take its options from. The second declares no
 * name, as a module's source may, so only its key and description say what it is.
 */
const OPTION_SOURCES: Answer<"listFieldOptionSources">["items"] = [
  {
    key: "commerce.order.lineKind",
    labelKey: "order.field_option.line_kind",
    description: "The kinds of line an order holds.",
    since: "1.0.0",
  },
  {
    key: "sample.plan.tier",
    labelKey: null,
    description: "The tiers a plan is sold in.",
    since: "1.0.0",
  },
];

export function contentTypeAnswers(): FixtureAnswer[] {
  let types = structuredClone([
    ...TYPES,
    type("cty_5", "article", "Article", {
      config: {
        layout: { enabled: true, container: "wide" },
        hierarchy: { enabled: true, maxDepth: 5, composedUrls: true },
        engagement: { pinning: true },
        inheritsFrom: { fieldKey: "related" },
        specFormKey: "clothing",
      },
      fields: ARTICLE,
    }),
    type("cty_6", "hero", "Hero", { kind: "BLOCK", isRoutable: false, fields: HERO }),
  ]);
  let fields = structuredClone(FIELDS);
  let sets = structuredClone(SETS);
  const rules = new Map([["product", structuredClone(RULES)]]);
  let saves = 0;

  const changeType = (id: string | undefined, change: (found: Type) => Partial<Type>) => {
    const found = types.find((one) => one.id === id);
    if (!found) return null;
    const changed = { ...found, ...change(found) };
    types = types.map((one) => (one.id === found.id ? changed : one));
    return changed;
  };
  const rulesOf = (key = ""): Rules => rules.get(key) ?? { ...RULES, typeKey: key, enabled: false };
  const inOrder = (rows: Attached[]) => rows.map((row, sortOrder) => ({ ...row, sortOrder }));

  return [
    [listFieldOptionSources, () => ok({ items: OPTION_SOURCES })],
    [
      listContentTypes,
      (request) =>
        paged(
          "contentTypes",
          types
            .filter(({ kind }) => !request.query.kind || kind === request.query.kind)
            .map(({ id, key, name, description, kind, isActive, isRoutable }) => ({
              id,
              key,
              name,
              description,
              kind,
              isActive,
              isRoutable,
            })),
          request,
        ),
    ],
    [
      createContentType,
      ({ body }) => {
        const asked = body as Body<"createContentType">;
        if (types.some(({ key }) => key === asked.key)) return taken("content.type_key_exists");
        const contentType = type(`cty_${types.length + 1}`, asked.key, asked.name, asked);
        types.push(contentType);
        return ok({ contentType }, 201);
      },
    ],
    [
      getContentType,
      ({ params }) => {
        const contentType = types.find(({ id }) => id === params.id);
        return contentType ? ok({ contentType }) : missing();
      },
    ],
    [
      getContentTypeFieldMetadata,
      ({ params }) => {
        const found = types.find(({ key }) => key === params.key);
        if (!found?.key) return missing();
        const own = (found.fields ?? []).map(described);
        const groups = [...new Set(own.flatMap(({ group }) => group ?? []))];
        return ok({
          surface: "content",
          resource: found.key,
          fields: own,
          groups: groups.map((key, order) => ({ key, messageKey: `content.group.${key}`, order })),
        } satisfies Answer<"getContentTypeFieldMetadata">);
      },
    ],
    [
      updateContentType,
      ({ params, body }) => {
        const { config, ...asked } = body as Body<"updateContentType">;
        const contentType = changeType(params.id, (found) => ({
          ...asked,
          // The rules a type is sold by are kept, whatever is sent.
          ...(config && { config: { ...config, sale: found.config?.sale } }),
        }));
        return contentType ? ok({ contentType }) : missing();
      },
    ],
    [
      attachContentTypeField,
      ({ params, body }) => {
        const asked = body as Body<"attachContentTypeField">;
        const from = fields.find(({ id }) => id === asked.fieldId);
        if (!from) return missing();
        if (
          types.some(
            ({ id, fields: own }) =>
              id === params.id && own?.some(({ fieldId }) => fieldId === asked.fieldId),
          )
        ) {
          return refuse(
            409,
            "CONFLICT",
            "content.field_already_attached",
            "The type has this field already.",
          );
        }
        const contentType = changeType(params.id, ({ fields: own = [] }) => ({
          fields: [...own, attached(from, own.length, asked)],
        }));
        return contentType ? ok({ contentType }) : missing();
      },
    ],
    [
      updateContentTypeField,
      ({ params, body }) => {
        const contentType = changeType(params.id, ({ fields: own = [] }) => ({
          fields: own.map((one) =>
            one.fieldId === params.fieldId
              ? { ...one, ...(body as Body<"updateContentTypeField">) }
              : one,
          ),
        }));
        return contentType ? ok({ contentType }) : missing();
      },
    ],
    [
      reorderContentTypeFields,
      ({ params, body }) => {
        const { fieldIds } = body as Body<"reorderContentTypeFields">;
        const contentType = changeType(params.id, ({ fields: own = [] }) => ({
          fields: inOrder(fieldIds.flatMap((id) => own.filter(({ fieldId }) => fieldId === id))),
        }));
        return contentType ? ok({ contentType }) : missing();
      },
    ],
    [
      detachContentTypeField,
      ({ params }) => {
        const contentType = changeType(params.id, ({ fields: own = [] }) => ({
          fields: inOrder(own.filter(({ fieldId }) => fieldId !== params.fieldId)),
        }));
        return contentType ? ok({ contentType, orphanedValues: 12 }) : missing();
      },
    ],
    [
      getContentTypeSaleRules,
      ({ params }) =>
        types.some(({ key }) => key === params.key) ? ok(rulesOf(params.key)) : missing(),
    ],
    [
      previewContentTypeSaleRules,
      ({ params, body }) => {
        const held = rulesOf(params.key);
        const { enabled, values = {} } = body as Body<"previewContentTypeSaleRules">;
        const sold =
          enabled === undefined || enabled === held.enabled
            ? []
            : [{ key: "enabled", panel: "enabled", from: held.enabled, to: enabled }];
        const changes = PANELS.flatMap((panel) =>
          panel.fields
            .filter(({ key }) => key in values)
            .map(({ key }) => ({
              key,
              panel: panel.key,
              from: held.values[key],
              to: values[key],
            })),
        );
        return ok({
          typeKey: held.typeKey,
          before: { enabled: held.enabled, values: held.values, source: held.source },
          after: {
            enabled: (body as Body<"previewContentTypeSaleRules">).enabled ?? held.enabled,
            values: { ...held.values, ...values },
            source: {
              ...held.source,
              ...fromType(values),
            },
          },
          changes: [...sold, ...changes],
        });
      },
    ],
    [
      setContentTypeSaleRules,
      ({ params, body }) => {
        const held = rulesOf(params.key);
        const { enabled, updatedAt, values = {} } = body as Body<"setContentTypeSaleRules">;
        if (updatedAt && updatedAt !== held.updatedAt) {
          return refuse(
            409,
            "CONFLICT",
            "sale_rules.stale_write",
            "These rules were changed after you opened them.",
          );
        }
        saves += 1;
        const saved: Rules = {
          ...held,
          enabled: enabled ?? held.enabled,
          values: { ...held.values, ...(values as Rules["values"]) },
          source: {
            ...held.source,
            ...fromType(values),
          },
          updatedAt: new Date(Date.parse(held.updatedAt) + saves * 60_000).toISOString(),
        };
        rules.set(held.typeKey, saved);
        return ok(saved);
      },
    ],
    [
      listContentFields,
      (request) =>
        paged(
          "fields",
          fields.filter(({ isActive }) => isActive || request.query.includeInactive === "true"),
          request,
        ),
    ],
    [
      createContentField,
      ({ body }) => {
        const asked = body as Body<"createContentField">;
        if (fields.some(({ key }) => key === asked.key)) return taken("content.field_key_exists");
        const made = field(`cfd_${fields.length + 1}`, asked.key, asked.label, asked.type, asked);
        fields.push(made);
        return ok({ field: made }, 201);
      },
    ],
    [
      getContentField,
      ({ params }) => {
        const found = fields.find(({ id }) => id === params.id);
        return found ? ok({ field: found }) : missing();
      },
    ],
    [
      updateContentField,
      ({ params, body }) => {
        const found = fields.find(({ id }) => id === params.id);
        if (!found) return missing();
        const { force, ...asked } = body as Body<"updateContentField">;
        const now = asked.config ? optionValues(asked.config) : optionValues(found.config);
        if (!force && asked.key && asked.key !== found.key) {
          return refuse(
            409,
            "CONFLICT",
            "content.field_key_has_values",
            "Entries have values under this key.",
          );
        }
        if (!force && optionValues(found.config).some((value) => !now.includes(value))) {
          return refuse(
            409,
            "CONFLICT",
            "content.option_has_values",
            "Entries have chosen an option you removed.",
          );
        }
        const changed: Field = { ...found, ...asked };
        fields = fields.map((one) => (one.id === found.id ? changed : one));
        return ok({ field: changed });
      },
    ],
    [
      deactivateContentField,
      ({ params }) => {
        const found = fields.find(({ id }) => id === params.id);
        if (!found) return missing();
        const changed: Field = { ...found, isActive: false };
        fields = fields.map((one) => (one.id === found.id ? changed : one));
        return ok({ field: changed });
      },
    ],
    [
      deleteContentField,
      ({ params }) => {
        if (!fields.some(({ id }) => id === params.id)) return missing();
        if (types.some(({ fields: own }) => own?.some(({ fieldId }) => fieldId === params.id))) {
          return refuse(409, "CONFLICT", "content.field_in_use", "A type still has this field.");
        }
        fields = fields.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listFieldSets,
      (request) =>
        paged(
          "fieldSets",
          sets.filter(({ isActive }) => isActive || request.query.includeInactive === "true"),
          request,
        ),
    ],
    [
      createFieldSet,
      ({ body }) => {
        const asked = body as Body<"createFieldSet">;
        if (sets.some(({ key }) => key === asked.key)) return taken("field_set.key_exists");
        const fieldSet: FieldSet = {
          id: `fst_${sets.length + 1}`,
          description: null,
          isActive: true,
          members: [],
          usedBy: 0,
          ...asked,
        };
        sets.push(fieldSet);
        return ok({ fieldSet }, 201);
      },
    ],
    [
      getFieldSet,
      ({ params }) => {
        const fieldSet = sets.find(({ id }) => id === params.id);
        return fieldSet ? ok({ fieldSet }) : missing();
      },
    ],
    [
      updateFieldSet,
      ({ params, body }) => {
        const found = sets.find(({ id }) => id === params.id);
        if (!found) return missing();
        const { force, ...asked } = body as Body<"updateFieldSet">;
        const kept = new Set((asked.members ?? found.members ?? []).map(({ key }) => key));
        if (!force && found.usedBy && found.members?.some(({ key }) => !kept.has(key))) {
          return refuse(
            409,
            "CONFLICT",
            "field_set.member_has_values",
            "Entries have values in a member you removed.",
          );
        }
        const fieldSet: FieldSet = { ...found, ...asked };
        sets = sets.map((one) => (one.id === found.id ? fieldSet : one));
        return ok({ fieldSet });
      },
    ],
    [
      deleteFieldSet,
      ({ params }) => {
        const found = sets.find(({ id }) => id === params.id);
        if (!found) return missing();
        if (found.usedBy) {
          return refuse(409, "CONFLICT", "field_set.in_use", "Fields still use this set.");
        }
        sets = sets.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
