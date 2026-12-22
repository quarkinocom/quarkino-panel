/**
 * Validation derived from field metadata, returning keys rather than messages.
 *
 * `schema-forms` calls for Zod here and this does not use it. The reason is
 * not weight, it is the messages: non-negotiable #2 says every word a person
 * reads comes from `messages/*.json`, and Zod's are English strings — so using
 * it would mean overriding every message, which is most of the work it was
 * brought in to do. There is also no type inference to gain, because the
 * schema is built from *runtime* metadata and the value is
 * `Record<string, unknown>` either way.
 *
 * So a rule returns `{ key, values }` and the renderer resolves it against the
 * catalogue. A validator that returns text cannot be translated, and that is
 * the failure this shape exists to make impossible.
 */
import { getField, isFieldEmpty } from "./registry.ts";
import { joinPath } from "./paths.ts";
import type { FieldIssue, FieldMetadata, FormIssues, FormValues, RuleContext } from "./types.ts";

/**
 * The `config` keys the base reads.
 *
 * A convention, and it has to be, because the field-metadata surface declares
 * **only `required`** as a constraint — `minLength` and `maxLength` exist on
 * `/admin/content-fields`, a different endpoint, and everything else lives in
 * a `config` typed `additionalProperties: true`. Read defensively: a `config`
 * that says something unexpected must not throw a form away.
 */
export interface FieldConstraints {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  /** A regular expression source. Compiled once and never trusted. */
  pattern?: string;
  /**
   * The sentence that says what shape `pattern` asks for, already in the
   * reader's language. Absent, a mismatch says only that the format is wrong.
   */
  patternMessage?: string;
  /**
   * The key of a sibling this value must equal — *confirm password*, *repeat
   * the email*. A sibling rather than any path: the confirmation sits
   * beside what it confirms, and a reference that could reach across the
   * form is a rule nobody can read off the form.
   */
  equals?: string;
}

export function constraintsOf(field: FieldMetadata): FieldConstraints {
  const config = field.config ?? {};
  const number = (key: string): number | undefined => {
    const value = config[key];
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  };
  const text = (key: string): string | undefined => {
    const value = config[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  };
  return {
    minLength: number("minLength"),
    maxLength: number("maxLength"),
    min: number("min"),
    max: number("max"),
    pattern: text("pattern"),
    patternMessage: text("patternMessage"),
    equals: text("equals"),
  };
}

/**
 * A pattern from a server is untrusted input, and a bad one must not take the
 * form down.
 *
 * Compiled lazily and cached by source, because a rule runs on every blur and
 * `new RegExp` on every keystroke of a long form is work for one answer.
 */
const patterns = new Map<string, RegExp | null>();

function compile(source: string): RegExp | null {
  if (!patterns.has(source)) {
    try {
      patterns.set(source, new RegExp(source));
    } catch {
      // A pattern the server sent that this engine cannot compile is a server
      // bug. Failing every value against it would block the operator from a
      // form they have no way to fix.
      patterns.set(source, null);
    }
  }
  return patterns.get(source) ?? null;
}

/** One field. Returns the first issue, because a field shows one message. */
export function validateField(
  field: FieldMetadata,
  value: unknown,
  context?: RuleContext,
): FieldIssue | null {
  const empty = isFieldEmpty(field, value);

  if (field.required && empty) return { key: "required" };
  // Nothing else applies to an absent optional value. Running a length rule
  // over "" would report "too short" on a field the operator left alone.
  if (empty) return null;

  const limits = constraintsOf(field);

  if (typeof value === "string") {
    if (limits.minLength !== undefined && value.length < limits.minLength) {
      return { key: "too-short", values: { min: limits.minLength } };
    }
    if (limits.maxLength !== undefined && value.length > limits.maxLength) {
      return { key: "too-long", values: { max: limits.maxLength } };
    }
    if (limits.pattern) {
      const expression = compile(limits.pattern);
      if (expression && !expression.test(value)) {
        return limits.patternMessage
          ? { key: "pattern-shape", values: { shape: limits.patternMessage } }
          : { key: "pattern" };
      }
    }
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { key: "not-a-number" };
    if (limits.min !== undefined && value < limits.min) {
      return { key: "too-small", values: { min: limits.min } };
    }
    if (limits.max !== undefined && value > limits.max) {
      return { key: "too-large", values: { max: limits.max } };
    }
  }

  // The type's own rule: everything above is derivable from metadata, and
  // this is where a type says something only it knows — that a URL's scheme is
  // not `javascript:`, that a phone number is not a country code alone.
  const typed = getField(field.type)?.validate?.(value, field, context) ?? null;
  if (typed) return typed;

  // Last, because a confirmation that does not match a malformed address says
  // less than the address being malformed. The other field is named in the
  // message by its own label, which is server text and needs no translating —
  // `values` carries it, and the sentence around it is the catalogue's.
  if (limits.equals && context) {
    const other = context.siblings?.[limits.equals];
    if (!sameValue(value, other)) {
      const label = context.fields.find((entry) => entry.key === limits.equals)?.label;
      return { key: "must-match", values: { other: label ?? limits.equals } };
    }
  }
  return null;
}

/** Equal as a form means it: the same text, the same number, the same list. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((entry, index) => sameValue(entry, b[index]));
  }
  return Object.is(a, b);
}

/**
 * A whole form, recursing into containers.
 *
 * Paths are dotted and indexed exactly as `AppError.fields` is, so a client
 * issue and a server one are indistinguishable to the renderer — which is what
 * lets one piece of code put both under the same input.
 */
export function validateForm(
  fields: readonly FieldMetadata[],
  values: FormValues,
  parents: readonly (string | number)[] = [],
): FormIssues {
  const issues: FormIssues = {};

  for (const field of fields) {
    const path = joinPath(parents, field.key);
    const value = values?.[field.key];
    const entry = getField(field.type);

    if (entry?.container && field.fields?.length) {
      // A required group is required as a *whole*: the children then answer
      // for themselves, and reporting both would show two messages for one
      // omission.
      if (field.required && isFieldEmpty(field, value)) {
        issues[path] = { key: "required" };
        continue;
      }
      if (field.repeatable) {
        const rows = Array.isArray(value) ? value : [];
        rows.forEach((row, index) => {
          Object.assign(
            issues,
            validateForm(field.fields!, (row ?? {}) as FormValues, [...parents, field.key, index]),
          );
        });
      } else {
        Object.assign(
          issues,
          validateForm(field.fields, (value ?? {}) as FormValues, [...parents, field.key]),
        );
      }
      continue;
    }

    const issue = validateField(field, value, { siblings: values ?? {}, fields });
    if (issue) issues[path] = issue;
  }

  return issues;
}
