import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

export type TypeRow = Row<"listContentTypes", "contentTypes">;
export type ContentType = NonNullable<Answer<"getContentType">["contentType"]>;
export type Attachment = NonNullable<ContentType["fields"]>[number];
export type Field = Row<"listContentFields", "fields">;
export type FieldType = NonNullable<Field["type"]>;
export type FieldSet = Row<"listFieldSets", "fieldSets">;
export type Member = NonNullable<FieldSet["members"]>[number];

/** The server's own words for a type, which are what everybody here calls it. */
export const FIELD_TYPES = [
  "TEXT",
  "TEXTAREA",
  "RICHTEXT",
  "NUMBER",
  "BOOLEAN",
  "DATE",
  "SELECT",
  "MULTISELECT",
  "IMAGE",
  "GALLERY",
  "ALBUM",
  "VIDEO",
  "URL",
  "REFERENCE",
  "GROUP",
  "TAXONOMY",
] as const satisfies readonly FieldType[];

/** The types a member can have with nothing more to say than what it chooses from. */
export const MEMBER_TYPES = [
  "TEXT",
  "TEXTAREA",
  "RICHTEXT",
  "NUMBER",
  "BOOLEAN",
  "DATE",
  "SELECT",
  "MULTISELECT",
  "IMAGE",
  "VIDEO",
  "URL",
] as const satisfies readonly FieldType[];

const POINTS = ["SELECT", "MULTISELECT", "REFERENCE", "TAXONOMY"];
/** A type the panel knows by its own word; one it does not is shown as the server names it. */
export const typeName = (type: string, { words }: Pick<Reading, "words">) =>
  (FIELD_TYPES as readonly string[]).includes(type) ? words(`type-${type}`) : type;

export const typeChip = (type: string | undefined, reading: Pick<Reading, "words">): Chip | null =>
  type
    ? {
        label: typeName(type, reading),
        tone: type === "GROUP" ? "progress" : POINTS.includes(type) ? "info" : "neutral",
      }
    : null;

export const stateChip = (active: boolean | undefined, { words }: Reading): Chip =>
  active === false
    ? { label: words("inactive"), tone: "neutral" }
    : { label: words("active"), tone: "success" };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const number = (value: unknown) => (typeof value === "number" ? value : null);
type Section = Record<string, unknown>;
const section = (value: unknown): Section =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Section) : {};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What of `after` is not in `before`. Nobody's later change is undone by what was left alone. */
export function changed<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => !same(value, before[key as keyof T])),
  ) as Partial<T>;
}

/* ---- A field ------------------------------------------------------------ */

const TEXTS = ["TEXT", "TEXTAREA", "RICHTEXT", "URL"];
const CHOICES = ["SELECT", "MULTISELECT"];
const FILES = ["IMAGE", "VIDEO", "GALLERY", "ALBUM"];
const HOLDS = ["GROUP", "GALLERY", "ALBUM"];

export const isText = ({ type }: FormValues) => TEXTS.includes(text(type));
export const isChoice = ({ type }: FormValues) => CHOICES.includes(text(type));
export const isFile = ({ type }: FormValues) => FILES.includes(text(type));
export const isMany = ({ type }: FormValues) => type === "GALLERY" || type === "ALBUM";
export const holdsMembers = ({ type }: FormValues) => HOLDS.includes(text(type));
/** One choice from a list of the field's own: a filter or an axis needs both. */
export const isOwnChoice = (values: FormValues) =>
  values.type === "SELECT" && !text(values.optionsFrom);

export interface Option {
  value: string;
  label?: string;
}
const optionsOf = (value: unknown): Option[] =>
  (Array.isArray(value) ? (value as Section[]) : []).map((row) => ({
    value: text(row.value),
    ...(text(row.label) && { label: text(row.label) }),
  }));

const kept = (config: Section, names: readonly string[]): Section =>
  Object.fromEntries(names.flatMap((name) => (name in config ? [[name, config[name]]] : [])));

/** What only the field's type has to say. `held` is what it said before, as the same type. */
function ofType(values: FormValues, held: Section): Section {
  const policy = text(values.uploadPolicyKey) && { uploadPolicyKey: text(values.uploadPolicyKey) };
  switch (values.type) {
    case "SELECT":
    case "MULTISELECT":
      if (text(values.optionsFrom)) return { optionsFrom: text(values.optionsFrom) };
      return {
        options: optionsOf(values.options),
        ...(isOwnChoice(values) && {
          ...(values.facet === true && { facet: true }),
          ...(values.variantOption === true && { variantOption: true }),
        }),
      };
    case "REFERENCE":
      return { refContentTypeKey: text(values.refContentTypeKey) };
    case "TAXONOMY":
      return { taxonomyKey: text(values.taxonomyKey), multiple: values.multiple === true };
    case "NUMBER":
      return {
        ...(number(values.min) !== null && { min: number(values.min) }),
        ...(number(values.max) !== null && { max: number(values.max) }),
      };
    case "IMAGE":
    case "VIDEO":
      return { ...kept(held, ["accept"]), ...policy };
    case "GALLERY":
      return {
        assetKind: text(values.assetKind) || "IMAGE",
        ...kept(held, ["accept", "itemFields"]),
        ...policy,
      };
    case "ALBUM":
      return {
        assetKind: text(values.assetKind) || "IMAGE",
        access: text(values.access) || "public",
        // A form at the gate is only for an album that has one.
        ...kept(held, [
          ...(values.access === "lead" ? ["leadFormSlug"] : []),
          "allowedMime",
          "itemFields",
        ]),
        ...policy,
      };
    case "GROUP":
      return kept(held, ["subFields"]);
    default:
      return {};
  }
}

/** What a field's form says, as the contract wants it. */
export function fieldBody(values: FormValues, field?: Field) {
  const held = field?.type === values.type ? section(field?.config) : {};
  const config = {
    ...ofType(values, held),
    ...(values.shared === true && {
      shared: true,
      ...(values.unique === true && { unique: true }),
    }),
  };
  return {
    key: text(values.key),
    label: text(values.label),
    type: values.type as FieldType,
    placeholder: text(values.placeholder) || null,
    helpText: text(values.helpText) || null,
    minLength: number(values.minLength),
    maxLength: number(values.maxLength),
    fieldSetKey: text(values.fieldSetKey) || null,
    isActive: values.isActive !== false,
    config: Object.keys(config).length > 0 ? config : null,
  } satisfies Body<"createContentField">;
}

/** What a field's form opens on. */
export function fieldValues(field: Field): FormValues {
  const config = section(field.config);
  return {
    key: field.key,
    label: field.label,
    type: field.type,
    placeholder: field.placeholder ?? "",
    helpText: field.helpText ?? "",
    minLength: field.minLength ?? null,
    maxLength: field.maxLength ?? null,
    fieldSetKey: field.fieldSetKey ?? "",
    isActive: field.isActive !== false,
    options: Array.isArray(config.options) ? config.options : [],
    optionsFrom: config.optionsFrom ?? "",
    facet: config.facet === true,
    variantOption: config.variantOption === true,
    refContentTypeKey: config.refContentTypeKey ?? "",
    taxonomyKey: config.taxonomyKey ?? "",
    // The server's own default.
    multiple: config.multiple !== false,
    assetKind: config.assetKind ?? "IMAGE",
    access: config.access ?? "public",
    uploadPolicyKey: config.uploadPolicyKey ?? "",
    min: config.min ?? null,
    max: config.max ?? null,
    shared: config.shared === true,
    unique: config.unique === true,
  };
}

export function fieldChanges(values: FormValues, field: Field): Body<"updateContentField"> {
  const now = fieldBody(values, field);
  const body = changed(fieldBody(fieldValues(field), field), now);
  // The contract refuses a change of nothing.
  return Object.keys(body).length > 0 ? body : { label: now.label };
}

/* ---- What a type attaches ----------------------------------------------- */

/** An attached field, and the order it is moved in. */
export interface AttachedRow extends Attachment {
  order: readonly string[];
}

export const attachedRows = perAnswer((answer: Answer<"getContentType">): AttachedRow[] => {
  const fields = answer.contentType?.fields ?? [];
  const order = fields.map(({ fieldId }) => fieldId ?? "");
  return fields.map((field) => ({ ...field, order }));
});

export const nameOf = ({ labelOverride, label, key }: Attachment) =>
  labelOverride || label || key || "";

/** The order with one field a step further on, or back. */
export function moved({ order, fieldId = "" }: AttachedRow, by: 1 | -1): string[] {
  const from = order.indexOf(fieldId);
  const next = [...order];
  next.splice(from, 1);
  next.splice(from + by, 0, fieldId);
  return next;
}

/** What is asked of a value, in a few words. */
export function ruleOf(field: Attachment, { words }: Reading): string | null {
  const config = section(field.config);
  const min = number(config.min) ?? field.minLength ?? null;
  const max = number(config.max) ?? field.maxLength ?? null;
  const parts = [
    typeof config.refContentTypeKey === "string"
      ? words("rule-target", { target: config.refContentTypeKey })
      : null,
    field.type === "TAXONOMY" && config.multiple !== false ? words("rule-several") : null,
    min !== null && max !== null
      ? words("rule-between", { min, max })
      : min !== null
        ? words("rule-least", { min })
        : max !== null
          ? words("rule-most", { max })
          : null,
    field.computed ? words("rule-computed") : null,
    field.visibleWhen
      ? words("rule-when", {
          field: field.visibleWhen.field,
          value: String(field.visibleWhen.equals),
        })
      : null,
  ].filter((part) => part !== null);
  return parts.join(" · ") || null;
}

/** What was typed, as the kind of value the controlling field holds. */
export function conditionValue(typed: string, type: string | undefined) {
  if (type === "BOOLEAN") return typed.toLowerCase() === "true";
  if (type === "NUMBER" && typed !== "" && Number.isFinite(Number(typed))) return Number(typed);
  if (type === "MULTISELECT")
    return typed
      .split(/[,،]/)
      .map((one) => one.trim())
      .filter(Boolean);
  return typed;
}

export function attachBody(values: FormValues, type: ContentType) {
  const controls = text(values.controls);
  const controller = type.fields?.find(({ key }) => key === controls);
  return {
    fieldId: text(values.fieldId),
    required: values.required === true,
    ...(text(values.labelOverride) && { labelOverride: text(values.labelOverride) }),
    ...(text(values.group) && { group: text(values.group) }),
    ...(controls && {
      visibleWhen: {
        field: controls,
        equals: conditionValue(text(values.equals), controller?.type),
      },
    }),
    ...(text(values.readPermission) && { readPermission: text(values.readPermission) }),
    ...(text(values.writePermission) && { writePermission: text(values.writePermission) }),
  } satisfies Body<"attachContentTypeField">;
}

/* ---- A type's settings -------------------------------------------------- */

/** The sections of a type's settings that are shown here. The rest go back as they came. */
export function settingsOf(type: ContentType) {
  const config = section(type.config);
  const ugc = section(config.ugc);
  const rating = section(ugc.rating);
  const hierarchy = section(config.hierarchy);
  const fieldKey = section(config.inheritsFrom).fieldKey;
  return {
    inheritsFrom: typeof fieldKey === "string" ? fieldKey : "",
    breadcrumb:
      typeof config.breadcrumbParentField === "string" ? config.breadcrumbParentField : "",
    specForm: typeof config.specFormKey === "string" ? config.specFormKey : "",
    relations: Array.isArray(config.reverseRelations) ? (config.reverseRelations as Section[]) : [],
    tree: hierarchy.enabled === true,
    depth: number(hierarchy.maxDepth) ?? 6,
    layout: section(config.layout).enabled === true,
    pinning: section(config.engagement).pinning === true,
    reviews: ugc.enabled === true,
    rated: rating.enabled === true,
    scale: number(rating.scale) ?? 5,
    replies: number(ugc.maxDepth) ?? 3,
    sold: section(config.sale).enabled === true,
  };
}

export function typeValues(type: ContentType): FormValues {
  return {
    name: type.name,
    key: type.key,
    description: type.description ?? "",
    isRoutable: type.isRoutable === true,
    searchable: type.searchable === true,
    isActive: type.isActive !== false,
    ...settingsOf(type),
  };
}

/** Turned on, or there already: a section nobody asked for is not made. */
const wanted = (on: unknown, held: unknown) => on === true || held !== undefined;

export function typeBody(values: FormValues, type: ContentType) {
  // The sale rules have an address of their own, and the server keeps them.
  const {
    sale: _sale,
    inheritsFrom,
    breadcrumbParentField,
    specFormKey,
    reverseRelations,
    ...held
  } = section(type.config);
  const { inheritsFrom: from, breadcrumb, specForm } = values;
  const relations = Array.isArray(values.relations) ? (values.relations as Section[]) : [];
  const ugc = section(held.ugc);
  const rating = section(ugc.rating);
  const hierarchy = section(held.hierarchy);
  const config = {
    ...held,
    ...((text(from) !== "" || Boolean(inheritsFrom)) && {
      inheritsFrom: text(from) ? { fieldKey: text(from) } : null,
    }),
    ...(text(breadcrumb) && { breadcrumbParentField: text(breadcrumb) }),
    ...(text(specForm) && { specFormKey: text(specForm) }),
    ...((relations.length > 0 || reverseRelations !== undefined) && {
      reverseRelations: relations.map((relation) => ({
        ...relation,
        key: text(relation.key),
        fromTypeKey: text(relation.fromTypeKey),
        fromFieldKey: text(relation.fromFieldKey),
      })),
    }),
    ...(wanted(values.tree, held.hierarchy) && {
      hierarchy: {
        ...hierarchy,
        enabled: values.tree === true,
        ...(number(values.depth) !== null && { maxDepth: number(values.depth) }),
        // Addresses made of a chain need the chain.
        ...(values.tree !== true && { composedUrls: false }),
      },
    }),
    ...(wanted(values.layout, held.layout) && {
      layout: { ...section(held.layout), enabled: values.layout === true },
    }),
    ...(wanted(values.pinning, held.engagement) && {
      engagement: { ...section(held.engagement), pinning: values.pinning === true },
    }),
    ...(wanted(values.reviews, held.ugc) && {
      ugc: {
        ...ugc,
        enabled: values.reviews === true,
        ...(number(values.replies) !== null && { maxDepth: number(values.replies) }),
        rating: {
          ...rating,
          enabled: rating.enabled ?? true,
          ...(number(values.scale) !== null && { scale: number(values.scale) }),
        },
      },
    }),
  };
  return {
    name: text(values.name),
    description: text(values.description) || null,
    isRoutable: values.isRoutable === true,
    searchable: values.searchable === true,
    isActive: values.isActive === true,
    config,
  };
}

export function typeChanges(values: FormValues, type: ContentType): Body<"updateContentType"> {
  const now = typeBody(values, type);
  const body = changed(typeBody(typeValues(type), type), now);
  return (Object.keys(body).length > 0 ? body : { name: now.name }) as Body<"updateContentType">;
}

/* ---- A field set -------------------------------------------------------- */

/** `red=Red, blue=Blue`: what a member chooses from, in one cell of its row. */
export const choicesText = (config: Member["config"]) =>
  optionsOf(section(config).options)
    .map(({ value, label }) => (label && label !== value ? `${value}=${label}` : value))
    .join(", ");

export const readChoices = (typed: string): Option[] =>
  typed
    .split(/[,،\n]/)
    .map((one) => one.trim())
    .filter(Boolean)
    .map((one) => {
      const [value = "", ...label] = one.split("=");
      return { value: value.trim(), ...(label.length > 0 && { label: label.join("=").trim() }) };
    });

export const memberRows = (members: readonly Member[] = []) =>
  members.map((member) => ({ ...member, choices: choicesText(member.config) }));

/** The rows back as members, with what the rows do not show still on them. */
export function membersOf(rows: unknown): Member[] {
  return (Array.isArray(rows) ? (rows as (Member & { choices?: string })[]) : []).map(
    ({ choices, ...member }) => {
      const typed = text(choices);
      const own = CHOICES.includes(member.type) && typed !== choicesText(member.config);
      return {
        ...member,
        key: text(member.key),
        label: text(member.label),
        required: member.required === true,
        ...(own && { config: { ...section(member.config), options: readChoices(typed) } }),
      };
    },
  );
}

export type OptionSource = Row<"listFieldOptionSources", "items">;

/**
 * The sources the panel has words for, by Quarkino Core's `labelKey`. Core's
 * catalogue is its own; a source it names that is not here is called by its key.
 */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  "order.field_option.line_kind": "source-line-kind",
};

/** `commerce.order.lineKind` as `Commerce · order · line kind`: a key read as words. */
export function humanisedKey(key: string): string {
  const said = key
    .split(".")
    .map((part) =>
      part
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .trim(),
    )
    .filter(Boolean)
    .join(" · ");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** A source's name: the panel's words for it, or its key read as words. */
export const sourceName = ({ key, labelKey }: OptionSource, { words }: Reading) => {
  const known = labelKey ? SOURCE_WORDS[labelKey] : undefined;
  return known ? words(known) : humanisedKey(key);
};
