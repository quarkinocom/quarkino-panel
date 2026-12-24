import type { FieldMetadata, FormValues } from "@/lib/forms/types";

import { FIELD_TYPES } from "./field-types";

/**
 * Settings a server describes itself: each one's name, the kind of control it
 * takes, and what it holds the value to. One shape for every list of settings
 * a backend publishes this way, so a form is drawn from the answer rather than
 * from a copy of it that drifts.
 */
export interface DescribedField {
  name?: string;
  /**
   * Which control. Absent, it is worked out from `type`, `secret` and `options`.
   * `url` is a text that must be a web address.
   */
  kind?: "text" | "url" | "secret" | "number" | "boolean" | "select";
  type?: "string" | "number" | "boolean";
  required?: boolean;
  /** Written and never read back: the server says only whether it holds one. */
  secret?: boolean;
  /** A text or a secret that runs over many lines, such as a key file, which one line would flatten. */
  multiline?: boolean;
  /** The server fills it in itself, so the form does not show it. */
  systemOwned?: boolean;
  /**
   * A stored secret is only good for where this says: change it, and the
   * server asks for every secret it holds again rather than send one to the
   * new place. A secret never scopes itself.
   */
  scopesSecret?: boolean;
  min?: number;
  max?: number;
  options?: readonly string[];
  /** A regular expression source the server checks a text against. */
  pattern?: string;
  /** The server's key for the sentence that says what `pattern` asks. */
  patternMessageKey?: string;
  /** The server's key for the label. */
  labelKey?: string;
}

export type DescribedKind = NonNullable<DescribedField["kind"]>;

/** A described setting with its name, which is all a form can address it by. */
export type NamedField = DescribedField & { name: string };

/** The words a form needs, which the screen has and this module does not. */
export interface DescribedWording {
  label(field: NamedField): string;
  help?(field: NamedField): string | undefined;
  placeholder?(field: NamedField): string | undefined;
  /** One choice of a `select`. Absent, the value is shown as it is. */
  option?(field: NamedField, value: string): string;
  /** The sentence for the shape a pattern asks. Absent, the form's own is said. */
  shape?(field: NamedField): string | undefined;
  /** Said in a secret's box when one is held: leaving it empty keeps it. */
  kept: string;
  /**
   * Said under a field a held secret is scoped to: changing it means typing
   * the secret again. Absent, nothing is added.
   */
  rebinds?(field: NamedField): string | undefined;
}

/** What the form is drawn over. */
export interface DescribedState {
  /** The values the server holds now, where the settings already exist. */
  stored?: Readonly<Record<string, unknown>>;
  /** Whether a secret is held. Without it, a stored secret is never assumed. */
  holds?(name: string): boolean;
  /** A secret that runs over many lines, such as a key file, and a one-line box would flatten. */
  multiline?(field: NamedField): boolean;
}

/** The control a field takes, as its server would choose it. */
export function kindOf(field: DescribedField): DescribedKind {
  if (field.kind) return field.kind;
  if (field.secret) return "secret";
  if (field.options && field.options.length > 0) return "select";
  if (field.type === "number") return "number";
  if (field.type === "boolean") return "boolean";
  return "text";
}

/** The fields an operator sets: named, and not filled in by the server itself. */
export const drawnFields = (fields: readonly DescribedField[] | null | undefined): NamedField[] =>
  (fields ?? []).flatMap((field) =>
    typeof field.name === "string" && field.name !== "" && !field.systemOwned
      ? [{ ...field, name: field.name }]
      : [],
  );

const isSecret = (field: DescribedField) => field.secret === true || kindOf(field) === "secret";

const absent = (value: unknown) => value === undefined || value === null || value === "";

/** The secrets a form may type, which the server holds now. */
const heldSecrets = (drawn: readonly NamedField[], state: DescribedState) =>
  drawn.filter((field) => isSecret(field) && state.holds?.(field.name) === true);

/** One setting as a control, with the rules its server holds it to. */
function controlOf(
  field: NamedField,
  words: DescribedWording,
  state: DescribedState,
  holdsAny: boolean,
) {
  const said = [
    words.help?.(field),
    field.scopesSecret && !isSecret(field) && holdsAny ? words.rebinds?.(field) : undefined,
  ].filter((part): part is string => Boolean(part));
  const base = {
    key: field.name,
    label: words.label(field),
    help: said.length > 0 ? said.join(" ") : undefined,
    required: field.required === true,
  };
  const kind = kindOf(field);
  if (isSecret(field)) {
    const kept = state.holds?.(field.name) === true;
    return {
      ...base,
      type: field.multiline || state.multiline?.(field) ? FIELD_TYPES.code : FIELD_TYPES.password,
      // One held is kept by leaving the box empty, so it is not asked for again.
      required: base.required && !kept,
      config: { autocomplete: "new-password", placeholder: kept ? words.kept : undefined, rows: 6 },
    } satisfies FieldMetadata;
  }
  if (kind === "boolean") return { ...base, type: FIELD_TYPES.toggle, required: false };
  if (kind === "number") {
    return { ...base, type: FIELD_TYPES.number, config: { min: field.min, max: field.max } };
  }
  if (kind === "select") {
    return {
      ...base,
      type: FIELD_TYPES.select,
      config: {
        options: (field.options ?? []).map((value) => ({
          value,
          label: words.option?.(field, value) ?? value,
        })),
      },
    };
  }
  if (kind === "url") {
    return { ...base, type: "URL", config: { placeholder: words.placeholder?.(field) } };
  }
  if (field.multiline) {
    return {
      ...base,
      type: FIELD_TYPES.textarea,
      config: { placeholder: words.placeholder?.(field), rows: 6 },
    };
  }
  return {
    ...base,
    // A value with a shape is a code, an address or a key: it reads left to right.
    type: field.pattern ? "PAGE_LATIN" : FIELD_TYPES.text,
    config: {
      pattern: field.pattern,
      patternMessage: field.pattern ? words.shape?.(field) : undefined,
      placeholder: words.placeholder?.(field),
    },
  };
}

/** The described settings as form fields, in the order the server lists them. */
export function describedFields(
  fields: readonly DescribedField[] | null | undefined,
  words: DescribedWording,
  state: DescribedState = {},
): FieldMetadata[] {
  const drawn = drawnFields(fields);
  const holdsAny = heldSecrets(drawn, state).length > 0;
  return drawn.map((field) => controlOf(field, words, state, holdsAny));
}

const nothing = (value: unknown) => (absent(value) ? null : value);

/**
 * The held secrets the server will ask for again before it saves these values:
 * every one not typed anew, once a field they are scoped to is not what it
 * was. None while those fields are as stored, and none where no secret is held.
 * What the form says before the server has to.
 */
export function describedRebinds(
  fields: readonly DescribedField[] | null | undefined,
  values: unknown,
  state: DescribedState,
): NamedField[] {
  const drawn = drawnFields(fields);
  const changes = describedChanges(fields, values, state.stored);
  const moved = drawn.some(
    (field) =>
      field.scopesSecret === true &&
      !isSecret(field) &&
      field.name in changes &&
      (kindOf(field) === "boolean"
        ? changes[field.name] !== (state.stored?.[field.name] === true)
        : nothing(changes[field.name]) !== nothing(state.stored?.[field.name])),
  );
  if (!moved) return [];
  return heldSecrets(drawn, state).filter((field) => !(field.name in changes));
}

/** What a form opens on: the stored values it draws. A secret is never among them. */
export function describedValues(
  fields: readonly DescribedField[] | null | undefined,
  stored: Readonly<Record<string, unknown>> | null | undefined,
): FormValues {
  return Object.fromEntries(
    drawnFields(fields).flatMap((field) =>
      isSecret(field) || absent(stored?.[field.name]) ? [] : [[field.name, stored![field.name]]],
    ),
  );
}

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : value);

/**
 * The settings as they are sent.
 *
 * - A secret goes only when something was typed: an empty box keeps the one held.
 * - A value the operator emptied, where one was stored, goes as `null`, which
 *   clears it. Where nothing was stored it is left out.
 * - What the form does not draw is not sent, so the server keeps it as it is.
 */
export function describedChanges(
  fields: readonly DescribedField[] | null | undefined,
  values: unknown,
  stored?: Readonly<Record<string, unknown>> | null,
): Record<string, unknown> {
  const typed =
    values !== null && typeof values === "object" ? (values as Record<string, unknown>) : {};
  return Object.fromEntries(
    drawnFields(fields).flatMap((field): [string, unknown][] => {
      const value = typed[field.name];
      // A key may begin or end with a space, so a secret goes as it was typed.
      if (isSecret(field))
        return typeof value === "string" && value !== "" ? [[field.name, value]] : [];
      const kind = kindOf(field);
      if (kind === "boolean") return [[field.name, value === true]];
      const own = kind === "number" ? (typeof value === "number" ? value : null) : trimmed(value);
      if (!absent(own)) return [[field.name, own]];
      return absent(stored?.[field.name]) ? [] : [[field.name, null]];
    }),
  );
}

/**
 * The settings whole, for a server that replaces what it holds rather than
 * laying the changes over it: what the form does not draw is carried as it
 * was, and a cleared one is dropped.
 */
export function describedWhole(
  fields: readonly DescribedField[] | null | undefined,
  values: unknown,
  stored?: Readonly<Record<string, unknown>> | null,
): Record<string, unknown> {
  const whole: Record<string, unknown> = { ...stored };
  for (const [name, value] of Object.entries(describedChanges(fields, values, stored))) {
    if (value === null) delete whole[name];
    else whole[name] = value;
  }
  return whole;
}

/** A setting's name as words, where its screen has none for it: `fromEmail` reads "From email". */
export function humanised(name: string): string {
  const spaced = name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
