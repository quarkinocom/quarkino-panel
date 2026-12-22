/**
 * Whether a body is one the contract describes.
 *
 * Stricter than JSON Schema in one way, on purpose: a key the schema does not
 * declare is an offence even where the schema leaves the object open. A server
 * may send one; a fixture that does is showing the panel something it will not
 * get, and a screen built on it breaks on the first real answer.
 *
 * A keyword this does not read throws rather than being passed over, so a
 * regenerated spec cannot quietly turn a check into no check.
 */
import { loadSpec, type Backend } from "./specs.ts";

export type Schema = Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Read below, or say nothing about what is valid. */
const KNOWN = new Set([
  "$ref",
  "type",
  "enum",
  "const",
  "anyOf",
  "oneOf",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "maxItems",
  "minItems",
  "minProperties",
  "maxProperties",
  "propertyNames",
  "uniqueItems",
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "format",
  "description",
  "title",
  "examples",
  "example",
  "default",
  "deprecated",
]);

/** Of those, the ones that hold a value to nothing. */
const SAYS_NOTHING = new Set([
  "description",
  "title",
  "examples",
  "example",
  "default",
  "deprecated",
]);

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function resolve(schema: Schema, schemas: Record<string, unknown>): Schema {
  if (typeof schema.$ref !== "string") return schema;
  const name = schema.$ref.replace("#/components/schemas/", "");
  const target = schemas[name];
  if (!isRecord(target)) throw new Error(`${schema.$ref} is not in the spec.`);
  return resolve(target, schemas);
}

/** Everything about `value` the schema does not allow, each with where it is. */
export function offences(
  unresolved: Schema,
  value: unknown,
  schemas: Record<string, unknown> = {},
  at = "body",
): string[] {
  const schema = resolve(unresolved, schemas);
  for (const keyword of Object.keys(schema)) {
    if (!KNOWN.has(keyword)) throw new Error(`${at}: this check does not read \`${keyword}\`.`);
  }

  // No type and no rule, only words about it: the contract leaves it open by design.
  if (Object.keys(schema).every((keyword) => SAYS_NOTHING.has(keyword))) return [];

  for (const keyword of ["anyOf", "oneOf"] as const) {
    const branches = schema[keyword];
    if (!Array.isArray(branches)) continue;
    const passing = (branches as Schema[]).filter(
      (branch) => offences(branch, value, schemas, at).length === 0,
    ).length;
    if (keyword === "anyOf" ? passing === 0 : passing !== 1) {
      return [`${at}: matches ${passing} branches of its ${keyword}`];
    }
  }

  const actual = typeOf(value);
  if (schema.type !== undefined) {
    const allowed = [schema.type].flat() as string[];
    if (!allowed.includes(actual) && !(actual === "integer" && allowed.includes("number"))) {
      return [`${at}: ${actual}, not ${allowed.join(" or ")}`];
    }
  }

  const found: string[] = [];
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    found.push(`${at}: ${JSON.stringify(value)} is not one of its values`);
  }
  if ("const" in schema && schema.const !== value) {
    found.push(`${at}: not ${JSON.stringify(schema.const)}`);
  }

  const within = (size: number, least: unknown, most: unknown, what: string) => {
    if (typeof least === "number" && size < least) found.push(`${at}: ${what} under ${least}`);
    if (typeof most === "number" && size > most) found.push(`${at}: ${what} over ${most}`);
  };
  if (typeof value === "number") {
    within(value, schema.minimum, schema.maximum, "value");
    const { exclusiveMinimum: above, exclusiveMaximum: below } = schema;
    if (typeof above === "number" && value <= above) found.push(`${at}: value not over ${above}`);
    if (typeof below === "number" && value >= below) found.push(`${at}: value not under ${below}`);
  }
  if (typeof value === "string") {
    within(value.length, schema.minLength, schema.maxLength, "length");
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(value)) {
      found.push(`${at}: does not match ${schema.pattern}`);
    }
    if (schema.format === "date-time" && !/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(value)) {
      found.push(`${at}: not a date and time`);
    }
  }

  if (Array.isArray(value)) {
    within(value.length, schema.minItems, schema.maxItems, "items");
    if (
      schema.uniqueItems === true &&
      new Set(value.map((one) => JSON.stringify(one))).size < value.length
    )
      found.push(`${at} says the same thing twice`);
    const items = schema.items;
    if (isRecord(items)) {
      value.forEach((item, i) => found.push(...offences(items, item, schemas, `${at}[${i}]`)));
    }
  }

  if (isRecord(value)) {
    within(Object.keys(value).length, schema.minProperties, schema.maxProperties, "properties");
    const properties = isRecord(schema.properties) ? schema.properties : {};
    const rest = schema.additionalProperties;
    // The branch that passed has read every key already.
    const judged = !isRecord(schema.properties) && ("anyOf" in schema || "oneOf" in schema);
    for (const key of (schema.required as string[] | undefined) ?? []) {
      if (!(key in value)) found.push(`${at}.${key}: missing`);
    }
    const names = schema.propertyNames;
    if (isRecord(names)) {
      for (const key of Object.keys(value)) {
        found.push(...offences(names, key, schemas, `${at}, its key ${key}`));
      }
    }
    for (const [key, entry] of Object.entries(value)) {
      const declared = properties[key] ?? (isRecord(rest) ? rest : undefined);
      if (isRecord(declared)) found.push(...offences(declared, entry, schemas, `${at}.${key}`));
      else if (rest !== true && !judged) found.push(`${at}.${key}: not in the contract`);
    }
  }
  return found;
}

/** The same for one answer of one operation, by its status. */
export function answerOffences(
  backend: Backend,
  method: string,
  path: string,
  status: number,
  body: unknown,
): string[] {
  const spec = loadSpec(backend);
  const operation = spec.paths[path]?.[method.toLowerCase()];
  if (!operation) return [`${method} ${path} is not in the contract`];

  const declared = operation.responses?.[String(status)] as
    { $ref?: string; content?: Record<string, { schema?: Schema }> } | undefined;
  // A shared answer, such as the 429 every route gives, is named once and referred to.
  const response = declared?.$ref
    ? (spec.components?.responses?.[declared.$ref.split("/").at(-1)!] as typeof declared)
    : declared;
  if (!response) return [`${method} ${path} does not document a ${status}`];

  const schema = response.content?.["application/json"]?.schema;
  // Said rather than passed: with no shape there is nothing this can vouch for.
  if (!schema) return [`${method} ${path} gives its ${status} no shape`];
  return offences(schema, body, spec.components?.schemas ?? {});
}
