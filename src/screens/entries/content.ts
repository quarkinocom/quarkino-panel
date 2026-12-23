import type { Answer } from "@/lib/api/shapes";
import { formatDay, formatList, formatNumber } from "@/lib/format";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { MediaAsset } from "@/lib/media/policy";
import type { Reading } from "@/lib/pages/binding";

/** One field of a content type, as the server describes it for a form. */
export type TypeField = Answer<"getContentTypeFieldMetadata">["fields"][number];
export type TypeForm = Answer<"getContentTypeFieldMetadata">;
type Condition = NonNullable<TypeField["visibleWhen"]>;

/** A field of a type, or one inside a group of it. */
interface Described {
  key: string;
  type: string;
  label?: string;
  help?: string | null;
  required?: boolean;
  readOnly?: boolean;
  control?: string | null;
  computedFrom?: unknown;
  unavailable?: boolean;
  config?: Record<string, unknown> | null;
  visibleWhen?: Condition | null;
}

/** What the ids in the values stand for. */
export interface Known {
  assets: Readonly<Record<string, MediaAsset>>;
  names: Readonly<Record<string, string>>;
}
export const NOTHING_KNOWN: Known = { assets: {}, names: {} };

const ONE_FILE = ["IMAGE", "VIDEO", "FILE"];
const MANY_FILES = ["GALLERY", "ALBUM"];
const TEXTS = ["TEXT", "TEXTAREA", "RICHTEXT", "URL", "SELECT"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const rowsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isObject) : [];
const membersOf = ({ config }: Described) =>
  rowsOf(config?.subFields).filter(
    (member): member is Record<string, unknown> & Described =>
      typeof member.key === "string" && typeof member.type === "string",
  );
const assetId = (value: unknown): string | null =>
  typeof value === "string"
    ? value || null
    : isObject(value) && typeof value.assetId === "string"
      ? value.assetId
      : null;

/**
 * A field with its type, and the types of the fields inside it, in the one case
 * the panel reads them in. Core's field registry names a type `richtext`, while
 * its content-type records say `RICHTEXT`; the form's controls and every check
 * here are keyed by the second.
 */
function upperCased<T extends { type: string; config?: Record<string, unknown> | null }>(
  field: T,
): T {
  const config = field.config;
  const inner = (key: string) => {
    const members: unknown = config?.[key];
    return Array.isArray(members)
      ? {
          [key]: members.map((member: unknown) =>
            isObject(member) && typeof member.type === "string"
              ? upperCased(member as Record<string, unknown> & { type: string })
              : member,
          ),
        }
      : {};
  };
  return {
    ...field,
    type: field.type.toUpperCase(),
    ...(config && { config: { ...config, ...inner("subFields"), ...inner("itemFields") } }),
  };
}

/** The fields in the order their groups stand in. */
export function inOrder({ fields, groups }: TypeForm): TypeField[] {
  const place = new Map(groups.map(({ key, order }) => [key, order]));
  const of = ({ group }: TypeField) => place.get(group ?? "") ?? groups.length;
  return fields
    .filter(({ unavailable }) => !unavailable)
    .map(upperCased)
    .toSorted((a, b) => of(a) - of(b));
}

/** Worked out by the server, or not this operator's to write: a value sent is refused. */
const onlyShown = ({ readOnly, computedFrom }: Described) =>
  readOnly === true || (Array.isArray(computedFrom) && computedFrom.length > 0);

/** One field as the form's own renderer reads it. */
export function controlOf(field: Described, { names }: Known): FieldMetadata {
  const { key, type, label, help, required, control, config } = field;
  const members = type === "GROUP" ? membersOf(field) : undefined;
  return {
    key,
    type,
    label: label ?? key,
    help,
    control,
    required: required === true,
    readOnly: onlyShown(field) || undefined,
    config: {
      ...config,
      ...(type === "REFERENCE" && { resource: config?.refContentTypeKey, selectedLabels: names }),
      ...(type === "TAXONOMY" && { vocabulary: config?.taxonomyKey }),
    },
    ...(members && {
      repeatable: true,
      // The form draws one that comes and goes in every row, so it cannot insist on it.
      fields: members.map((member) => ({
        ...controlOf(member, { assets: {}, names }),
        ...(member.visibleWhen && { required: false }),
      })),
    }),
  };
}

/* ---- Between what is kept and what the form holds ----------------------- */

/** A stored value as its control holds it. */
export function heldValue(field: Described, raw: unknown, known: Known): unknown {
  const file = (value: unknown) => {
    const id = assetId(value);
    return id ? (known.assets[id] ?? null) : null;
  };
  if (ONE_FILE.includes(field.type)) return file(raw);
  if (MANY_FILES.includes(field.type))
    return (Array.isArray(raw) ? raw : []).flatMap((one) => file(one) ?? []);
  if (field.type === "TAXONOMY") return typeof raw === "string" && raw ? [raw] : (raw ?? []);
  if (field.type === "BOOLEAN") return raw === true;
  // As their controls read them, or one nobody touched would look changed.
  if (field.type === "DATE") return typeof raw === "string" ? raw.slice(0, 10) : null;
  if (field.type === "NUMBER") return typeof raw === "string" && raw ? Number(raw) : raw;
  if (field.type === "GROUP")
    return rowsOf(raw).map((row) =>
      Object.fromEntries(
        membersOf(field).map((member) => [member.key, heldValue(member, row[member.key], known)]),
      ),
    );
  return raw;
}

/** Every file a value names, with what was written beside it: its alternative text, say. */
function filesIn(value: unknown, found = new Map<string, unknown>()): Map<string, unknown> {
  if (Array.isArray(value)) for (const one of value) filesIn(one, found);
  else if (isObject(value)) {
    if (typeof value.assetId === "string") found.set(value.assetId, value);
    for (const one of Object.values(value)) filesIn(one, found);
  }
  return found;
}

/** What a control holds, as it is sent. `null` where there is nothing. */
function sentValue(field: Described, held: unknown, files: ReadonlyMap<string, unknown>): unknown {
  const file = (value: unknown) => {
    const { id } = value as MediaAsset;
    return files.get(id) ?? id;
  };
  if (ONE_FILE.includes(field.type)) return held ? file(held) : null;
  if (MANY_FILES.includes(field.type)) return Array.isArray(held) ? held.map(file) : [];
  if (field.type === "TAXONOMY") {
    const ids = Array.isArray(held) ? (held as string[]) : [];
    return field.config?.multiple === false ? (ids[0] ?? null) : ids;
  }
  if (field.type === "BOOLEAN") return held === true;
  if (field.type === "GROUP")
    return rowsOf(held).map((row) => {
      const members = membersOf(field);
      const inside = asSent(members, row, files);
      return Object.fromEntries(
        members
          .filter((member) => !onlyShown(member) && conditionMet(member.visibleWhen, inside))
          .map(({ key }) => [key, inside[key]]),
      );
    });
  return held === "" || held === undefined ? null : held;
}

const asSent = (
  fields: readonly Described[],
  held: FormValues,
  files: ReadonlyMap<string, unknown>,
): Record<string, unknown> =>
  Object.fromEntries(fields.map((field) => [field.key, sentValue(field, held[field.key], files)]));

/** The server's own rule: a list by what is in it, and nothing is the same as absent. */
export function conditionMet(
  condition: Condition | null | undefined,
  values: Readonly<Record<string, unknown>>,
): boolean {
  if (!condition) return true;
  const { field, equals } = condition;
  const now = values[field] ?? null;
  return Array.isArray(equals) || Array.isArray(now)
    ? JSON.stringify(now) === JSON.stringify(equals)
    : now === (equals ?? null);
}

/** The fields that are there while the rest of the form says this. */
export function visibleIn(fields: readonly TypeField[], held: FormValues): TypeField[] {
  const sent = asSent(fields, held, new Map());
  return fields.filter(({ visibleWhen }) => conditionMet(visibleWhen, sent));
}

/** Without what says nothing, so an untouched empty box is no change. */
function said(value: unknown): unknown {
  if (Array.isArray(value)) return value.length === 0 ? undefined : value.map(said);
  if (isObject(value)) {
    const own = Object.entries(value).flatMap(([key, one]) => {
      const inside = said(one);
      return inside === undefined ? [] : [[key, inside] as const];
    });
    return Object.fromEntries(own.toSorted(([a], [b]) => a.localeCompare(b)));
  }
  return value === null || value === "" || value === false ? undefined : value;
}
export const same = (one: unknown, other: unknown): boolean =>
  JSON.stringify(said(one)) === JSON.stringify(said(other));

/** The values the form opens on. */
export const heldIn = (
  fields: readonly TypeField[],
  data: Readonly<Record<string, unknown>>,
  known: Known,
): FormValues =>
  Object.fromEntries(fields.map((field) => [field.key, heldValue(field, data[field.key], known)]));

/**
 * The `data` to save, or `undefined` where nothing in it changed. It replaces
 * what is stored whole, so what was not touched goes back exactly as it came:
 * only fields the type still has, that are there, and that may be written.
 */
export function dataOf(
  fields: readonly TypeField[],
  held: FormValues,
  data: Readonly<Record<string, unknown>> = {},
  known: Known = NOTHING_KNOWN,
): Record<string, unknown> | undefined {
  const before = heldIn(fields, data, known);
  const now = asSent(fields, held, filesIn(data));
  let changed = false;
  const own = visibleIn(fields, held).flatMap((field) => {
    if (onlyShown(field)) return [];
    const { key } = field;
    if (!same(before[key], held[key])) {
      changed = true;
      return [[key, now[key]] as const];
    }
    return data[key] === undefined ? [] : [[key, data[key]] as const];
  });
  return changed ? Object.fromEntries(own) : undefined;
}

/** The ids whose names and files have to be read before the form can say them. */
export function idsIn(
  fields: readonly Described[],
  data: Readonly<Record<string, unknown>>,
): { assets: string[]; entries: string[] } {
  const assets = new Set<string>();
  const entries = new Set<string>();
  const walk = (field: Described, raw: unknown): void => {
    if (ONE_FILE.includes(field.type) || MANY_FILES.includes(field.type)) {
      for (const one of Array.isArray(raw) ? raw : [raw]) {
        const id = assetId(one);
        if (id) assets.add(id);
      }
    } else if (field.type === "REFERENCE" && typeof raw === "string" && raw) entries.add(raw);
    else if (field.type === "GROUP")
      for (const row of rowsOf(raw))
        for (const member of membersOf(field)) walk(member, row[member.key]);
  };
  for (const field of fields) walk(field, data[field.key]);
  return { assets: [...assets], entries: [...entries] };
}

/**
 * The server names a field by its key alone, and a row as `faqs[0].question`.
 * The form knows them as `data.faqs.0.question`.
 */
export function placed(
  errors: Readonly<Record<string, string>>,
  fields: readonly { key: string }[],
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([name, message]) => {
      const path = name.replace(/\[(\d+)\]/g, ".$1");
      const [head = ""] = path.split(".");
      return [fields.some(({ key }) => key === head) ? `data.${path}` : path, message];
    }),
  );
}

/* ---- Said in words ------------------------------------------------------ */

const EXCERPT = 240;

/** The first words of a text, without its markup. */
export function excerpt(text: string, most = EXCERPT): string {
  const plain = text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > most ? `${plain.slice(0, most).trimEnd()}…` : plain;
}

/** One value in a line. `null` where there is none. */
export function shownValue(
  field: Described | undefined,
  raw: unknown,
  reading: Reading,
  { assets, names }: Known = NOTHING_KNOWN,
): string | null {
  const { locale, words } = reading;
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "boolean") return words(raw ? "yes" : "no");
  if (typeof raw === "number") return formatNumber(raw, { locale });
  const type = field?.type;
  const label = (value: unknown) => {
    const options = rowsOf(field?.config?.options);
    const found = options.find((option) => option.value === value)?.label;
    return typeof found === "string" ? found : String(value);
  };
  if (type === "GROUP") return words("rows", { count: rowsOf(raw).length });
  if (type && MANY_FILES.includes(type))
    return words("files", { count: Array.isArray(raw) ? raw.length : 0 });
  if (type && ONE_FILE.includes(type)) {
    const id = assetId(raw);
    return id ? (assets[id]?.originalName ?? id) : null;
  }
  if (type === "TAXONOMY") return words("terms", { count: Array.isArray(raw) ? raw.length : 1 });
  if (type === "REFERENCE") return names[String(raw)] ?? String(raw);
  if (type === "DATE" && typeof raw === "string") return formatDay(raw.slice(0, 10), { locale });
  if (Array.isArray(raw))
    return raw.length === 0
      ? null
      : raw.every((one) => typeof one === "string")
        ? formatList(raw.map(label), { locale })
        : words("rows", { count: raw.length });
  if (typeof raw === "string")
    return type && !TEXTS.includes(type) ? raw : excerpt(type === "SELECT" ? label(raw) : raw);
  return JSON.stringify(raw);
}

/** Where the page above says something, whichever of the two wins. */
export function inheritedRows(
  { own = {}, inherited = {} }: Pick<Answer<"getEntryInheritance">, "own" | "inherited">,
  fields: readonly TypeField[],
  reading: Reading,
) {
  return Object.entries(inherited)
    .filter(([, value]) => !same(value, undefined))
    .map(([key, value]) => {
      const field = fields.find((one) => one.key === key);
      return {
        key,
        label: field?.label ?? key,
        own: shownValue(field, own[key], reading),
        inherited: shownValue(field, value, reading),
        // An empty value of its own still wins: only an absent one gives way.
        isOwn: own[key] !== undefined && own[key] !== null,
      };
    });
}

interface Written {
  title?: string;
  slug?: string;
  data?: Record<string, unknown>;
  seo?: { metaTitle?: string | null; metaDescription?: string | null } | null;
}

/** Everything that is not now as it was then, in the order of the form. */
export function compared(
  then: Written,
  now: Written,
  fields: readonly TypeField[],
  reading: Reading,
  known: Known = NOTHING_KNOWN,
) {
  const { words } = reading;
  const own = [
    { key: "entry-title", label: words("title"), of: ({ title }: Written) => title },
    { key: "entry-slug", label: words("slug"), of: ({ slug }: Written) => slug },
    { key: "seo-title", label: words("seo-title"), of: ({ seo }: Written) => seo?.metaTitle },
    {
      key: "seo-description",
      label: words("seo-description"),
      of: ({ seo }: Written) => seo?.metaDescription,
    },
    ...fields.map((field) => ({
      key: field.key,
      label: field.label,
      field,
      of: ({ data }: Written) => data?.[field.key],
    })),
  ];
  return own.flatMap(({ key, label, of, ...rest }) => {
    if (same(of(then), of(now))) return [];
    const field = "field" in rest ? rest.field : undefined;
    return [
      {
        key,
        label,
        then: shownValue(field, of(then), reading, known),
        now: shownValue(field, of(now), reading, known),
      },
    ];
  });
}
