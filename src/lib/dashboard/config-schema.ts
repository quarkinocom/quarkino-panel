/**
 * A widget's settings schema, parsed into fields — or refused, by name.
 *
 * `WidgetCatalogEntry.configSchema` is described in the contract as *"the
 * widget's own settings schema (a tiny JSON-schema subset)"*, and that
 * parenthesis is the whole design of this file. **It is not JSON Schema.** It
 * spells its keywords the JSON-Schema way and the backend's validator is
 * hand-written, so a real JSON-Schema library pointed at it works for the two
 * widgets that exist today and then quietly mis-saves the third: it would
 * accept `pattern`, `allOf`, `$ref` and nested objects, render controls for
 * them, and save values the widget's own validator will reject or ignore.
 *
 * Checked against the vendored spec before this was written, as asked.
 * `configSchema` is `{ "type": "object", "additionalProperties": true }` with
 * that description and nothing more — the contract does not constrain the
 * grammar at all, which is precisely why the panel has to.
 *
 * ## The grammar, closed
 *
 * One level deep. Four scalar types — `string`, `number`, `integer`,
 * `boolean` — and the optional keywords `enum`, `default`, `minimum`,
 * `maximum`, `description`, `title`. Nothing else.
 *
 * ## And everything outside it is refused **by name**
 *
 * A refusal carries the property and the keyword:
 *
 *     The option "window" uses "pattern", which this form does not understand.
 *
 * That is a bug report a backend engineer can act on. "Unsupported schema" is
 * not, and neither is a form that silently drops the option — the operator
 * would then save a config missing a value the widget needs, having been shown
 * a dialog that looked complete.
 *
 * A refusal is a *whole-schema* verdict rather than a per-field one. A form
 * showing four of five options is a form that saves four of five options, and
 * `PUT` replaces the config rather than patching it.
 */

/** The four scalar types, and no fifth. */
export const CONFIG_FIELD_TYPES = ["string", "number", "integer", "boolean"] as const;

export type ConfigFieldType = (typeof CONFIG_FIELD_TYPES)[number];

/**
 * Every keyword this form understands. A keyword outside this set is refused
 * rather than ignored — ignoring one is how a `pattern` the backend enforces
 * becomes a value the operator cannot save and cannot see why.
 */
const KNOWN_KEYWORDS = new Set([
  "type",
  "enum",
  "default",
  "minimum",
  "maximum",
  "description",
  "title",
  "label",
  "labelKey",
  "descriptionKey",
  "options",
]);

export interface ConfigField {
  name: string;
  type: ConfigFieldType;
  title?: string;
  description?: string;
  /** Present only for `string` and `number`/`integer`; a closed set of choices. */
  enum?: (string | number)[];
  /** What each choice is called, by its value, where the server says. */
  optionLabels?: Readonly<Record<string, string>>;
  default?: string | number | boolean;
  minimum?: number;
  maximum?: number;
}

export interface ConfigRefusal {
  /** The property the trouble is in, or null when the schema itself is wrong. */
  property: string | null;
  /** The keyword or value that caused it — the half a backend engineer needs. */
  detail: string;
  /** Which message explains it. A key and its values, never a sentence. */
  reason: "unknown-keyword" | "unknown-type" | "not-an-object" | "nested";
}

export type ConfigSchemaResult =
  { ok: true; fields: ConfigField[] } | { ok: false; refusals: ConfigRefusal[] };

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function parseConfigSchema(schema: unknown): ConfigSchemaResult {
  if (!isObject(schema)) {
    return {
      ok: false,
      refusals: [{ property: null, detail: typeof schema, reason: "not-an-object" }],
    };
  }
  // JSON Schema's own shape for an object: `{ type: "object", properties: {…} }`.
  // A schema that is a bare map of properties is accepted too, because the
  // contract does not say which and both are in the wild.
  const properties = isObject(schema.properties) ? schema.properties : schema;

  const refusals: ConfigRefusal[] = [];
  const fields: ConfigField[] = [];

  for (const [name, raw] of Object.entries(properties)) {
    if (name === "type" && raw === "object") continue;
    if (!isObject(raw)) {
      refusals.push({ property: name, detail: typeof raw, reason: "not-an-object" });
      continue;
    }

    // Shape first, keywords second, and at most one refusal per property. An
    // array refused for nesting would otherwise also be refused for carrying
    // `items`, and two lines about one option read as two problems.
    const type = raw.type;
    if (type === "object" || type === "array" || isObject(raw.properties) || isObject(raw.items)) {
      // Named separately from an unknown type: "nested" is a shape this form
      // could grow into one day, and an unknown type never will be.
      refusals.push({ property: name, detail: String(type), reason: "nested" });
      continue;
    }
    if (typeof type !== "string" || !CONFIG_FIELD_TYPES.includes(type as ConfigFieldType)) {
      refusals.push({ property: name, detail: String(type), reason: "unknown-type" });
      continue;
    }

    const unknown = Object.keys(raw).find((keyword) => !KNOWN_KEYWORDS.has(keyword));
    if (unknown !== undefined) {
      refusals.push({ property: name, detail: unknown, reason: "unknown-keyword" });
      continue;
    }

    const field: ConfigField = { name, type: type as ConfigFieldType };
    const title = raw.label ?? raw.title;
    if (typeof title === "string") field.title = title;
    if (Array.isArray(raw.options)) {
      field.optionLabels = Object.fromEntries(
        raw.options.flatMap((option: { value?: unknown; label?: unknown } | null) =>
          option && typeof option.label === "string" ? [[String(option.value), option.label]] : [],
        ),
      );
    }
    if (typeof raw.description === "string") field.description = raw.description;
    if (typeof raw.minimum === "number") field.minimum = raw.minimum;
    if (typeof raw.maximum === "number") field.maximum = raw.maximum;
    if (Array.isArray(raw.enum)) {
      const members = raw.enum.filter(
        (member): member is string | number =>
          typeof member === "string" || typeof member === "number",
      );
      // A partially-readable enum is worse than none: the operator would be
      // offered three of four choices with nothing saying the fourth existed.
      if (members.length !== raw.enum.length) {
        refusals.push({ property: name, detail: "enum", reason: "unknown-type" });
        continue;
      }
      field.enum = members;
    }
    if (
      typeof raw.default === "string" ||
      typeof raw.default === "number" ||
      typeof raw.default === "boolean"
    ) {
      field.default = raw.default;
    }
    fields.push(field);
  }

  if (refusals.length) return { ok: false, refusals };
  return { ok: true, fields };
}

/**
 * The value a control starts with: the operator's stored setting, then the
 * schema's default, then nothing.
 *
 * Deliberately not "the schema default whenever the stored value is falsy" —
 * `false` and `0` are settings somebody chose.
 */
export function initialConfigValue(
  field: ConfigField,
  config: Record<string, unknown> | undefined,
): string | number | boolean | undefined {
  const stored = config?.[field.name];
  if (stored !== undefined && stored !== null) {
    if (typeof stored === "string" || typeof stored === "number" || typeof stored === "boolean") {
      return stored;
    }
  }
  return field.default;
}
