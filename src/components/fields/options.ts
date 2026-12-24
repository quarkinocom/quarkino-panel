/**
 * Where a field's options come from, and why this is a convention.
 *
 * `config` is `additionalProperties: true` in every Quarkino schema that
 * carries it, so SELECT, MULTISELECT, RADIO and PHONE's country list have no
 * declared shape. The base reads `config.options` as `[{ value, label }]` and
 * does it in exactly one place, defensively — the same posture taken for
 * bounds. A `config` that says something unexpected must not throw a form away.
 *
 * `label` here is **server text, already localised per request**. It does not
 * go through `messages/*.json`; translating a list the server owns would mean
 * keeping a second copy of it.
 */
import type { DiallingCode } from "@/components/ui/phone-input-value";
import type { FieldMetadata } from "@/lib/forms/types";

export interface FieldOption {
  value: string;
  label: string;
  /** A line under the label, for a control that draws one (a radio card). */
  description?: string;
}

export function optionsOf(field: FieldMetadata): FieldOption[] {
  const raw = field.config?.options;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): FieldOption[] => {
    if (typeof entry === "string") return [{ value: entry, label: entry }];
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const value = record.value ?? record.key ?? record.id;
    if (typeof value !== "string" && typeof value !== "number") return [];
    const label = record.label ?? record.name ?? value;
    const description = record.description ?? record.hint;
    return [
      {
        value: String(value),
        label: String(label),
        ...(typeof description === "string" && description ? { description } : {}),
      },
    ];
  });
}

/** A string a control can put in an input, whatever the server stored. */
export function asText(value: unknown): string {
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : String(value);
}

/** A list of strings, whatever the server stored. */
export function asList(value: unknown): string[] {
  if (Array.isArray(value))
    return value.filter((entry): entry is string => typeof entry === "string");
  return [];
}

/**
 * The three things a text-shaped field reads off `config`, in one place.
 *
 * Read once and shared because until recently only `TEXT` read any of them:
 * `EmailField` and `UrlField` render the same `<Input>` and never opened
 * `field.config` at all, so a server sending `maxLength` on an address got the
 * rule and not the native cap. `TextField`'s own comment is the argument, and
 * it is about typing rather than about a field's type:
 *
 * > A native cap as well as the rule: `maxLength` stops the keystroke, which is
 * > kinder than telling somebody afterwards that they typed too much.
 *
 * The rule in `src/lib/forms/validate.ts` still applies to every string field
 * and still has to, because a **paste** can exceed a `maxLength` the keyboard
 * respects. This is the second half, not a replacement.
 *
 * `autocomplete` takes a default from the caller, which is the one of the three
 * that cannot simply be read. `TextField` passes `"off"` and says why — *"a
 * password manager offers to fill a field it recognises, and one that guesses
 * wrong offers to fill a slug with somebody's street address"* — while `EMAIL`
 * and `URL` are types the panel may safely name. The server still wins, because
 * only the server knows this address is the *billing* one.
 */
export interface TextFieldConfig {
  autoComplete: string;
  placeholder: string | undefined;
  maxLength: number | undefined;
}

export function textConfigOf(field: FieldMetadata, autoComplete: string): TextFieldConfig {
  const config = field.config ?? {};
  return {
    autoComplete: typeof config.autocomplete === "string" ? config.autocomplete : autoComplete,
    placeholder: typeof config.placeholder === "string" ? config.placeholder : undefined,
    maxLength: typeof config.maxLength === "number" ? config.maxLength : undefined,
  };
}

/**
 * `config.options` as dialling codes, keeping what a fork's server says about
 * each: `{ value: "+98", pattern: "^9\\d{9}$", grouping: [3, 3, 4] }`.
 * Read defensively, as everything in `config` is: a pattern that is not a
 * string or a grouping that is not a list of positive whole numbers is left
 * out rather than trusted.
 */
export function diallingCodesOf(field: FieldMetadata): DiallingCode[] {
  const raw = field.config?.options;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): DiallingCode[] => {
    if (typeof entry === "string") return [{ code: entry }];
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const code = record.value ?? record.key ?? record.id;
    if (typeof code !== "string") return [];
    const grouping = Array.isArray(record.grouping)
      ? record.grouping.filter((size): size is number => Number.isInteger(size) && size > 0)
      : undefined;
    return [
      {
        code,
        pattern: typeof record.pattern === "string" ? record.pattern : undefined,
        grouping: grouping?.length ? grouping : undefined,
      },
    ];
  });
}

/** A string `config` value, or nothing. Read defensively, as everything in `config` is. */
export function configText(field: FieldMetadata, key: string): string | undefined {
  const raw = field.config?.[key];
  return typeof raw === "string" && raw !== "" ? raw : undefined;
}

/** A finite number `config` value, or nothing. */
export function configNumber(field: FieldMetadata, key: string): number | undefined {
  const raw = field.config?.[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
}

/** A fixed piece of text a field offers to put in at the caret. */
export interface FieldInsertion {
  key: string;
  /** What the menu says. Server text, or the caller's, already localised. */
  label: string;
  /** What lands in the value. */
  text: string;
  /**
   * A second, quieter line under the label: what a value looks like, say. It
   * describes the item rather than naming it, so the item is still called by
   * its label alone.
   */
  description?: string;
}

/**
 * `config.insert`: the pieces of text a TEXT, TEXTAREA or RICHTEXT offers from
 * a menu — placeholders a template fills in, a signature, anything somebody
 * would otherwise have to type from memory and could get wrong.
 *
 * Read as defensively as `options`: an entry without text is not offered, a
 * label falls back to the text, and anything that is not a list is none.
 */
export function insertionsOf(field: FieldMetadata): FieldInsertion[] {
  const raw = field.config?.insert;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry, index): FieldInsertion[] => {
    if (typeof entry === "string") return entry ? [{ key: entry, label: entry, text: entry }] : [];
    if (!entry || typeof entry !== "object") return [];
    const { text, label, key, description } = entry as Record<string, unknown>;
    if (typeof text !== "string" || !text) return [];
    return [
      {
        key: typeof key === "string" && key ? key : `${index}:${text}`,
        label: typeof label === "string" && label ? label : text,
        text,
        ...(typeof description === "string" && description ? { description } : {}),
      },
    ];
  });
}

/** What `TextareaField` counts a value in: characters, or the text messages it is sent as. */
export type TextMeasureKind = "length" | "sms";

/** `config.measure`, read defensively. */
export function measureOf(field: FieldMetadata): TextMeasureKind | undefined {
  const raw = field.config?.measure;
  return raw === "sms" || raw === "length" ? raw : undefined;
}
