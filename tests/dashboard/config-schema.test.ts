/**
 * The grammar is closed, and what falls outside it is refused by name.
 *
 * An earlier issue's own warning, checked against the vendored spec before anything was
 * written: `configSchema` is `{ "type": "object", "additionalProperties": true }`
 * described as *"a tiny JSON-schema subset"*. The contract does not constrain
 * the grammar at all, which is exactly why the panel has to — a real
 * JSON-Schema library works for the two widgets that exist today and then
 * quietly mis-saves the third.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  initialConfigValue,
  parseConfigSchema,
  type ConfigField,
} from "../../src/lib/dashboard/config-schema.ts";

const ok = (result: ReturnType<typeof parseConfigSchema>) => {
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.ok ? result.fields : [];
};
const refused = (result: ReturnType<typeof parseConfigSchema>) => {
  assert.equal(result.ok, false, JSON.stringify(result));
  return result.ok ? [] : result.refusals;
};

test("the four scalar types and their optional keywords are read", () => {
  const fields = ok(
    parseConfigSchema({
      type: "object",
      properties: {
        role: { type: "string", enum: ["ADMIN", "EDITOR"], default: "ADMIN", title: "Role" },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
        ratio: { type: "number", description: "A share" },
        compact: { type: "boolean", default: false },
      },
    }),
  );
  assert.deepEqual(
    fields.map((f) => [f.name, f.type]),
    [
      ["role", "string"],
      ["limit", "integer"],
      ["ratio", "number"],
      ["compact", "boolean"],
    ],
  );
  assert.deepEqual(fields[0].enum, ["ADMIN", "EDITOR"]);
  assert.equal(fields[1].maximum, 50);
  assert.equal(fields[3].default, false, "`false` is a default somebody chose");
});

test("a bare map of properties is read too, because the contract does not say which shape", () => {
  const fields = ok(parseConfigSchema({ limit: { type: "integer" } }));
  assert.deepEqual(
    fields.map((f) => f.name),
    ["limit"],
  );
});

test("an unknown keyword is refused, and the refusal names it", () => {
  const [refusal] = refused(
    parseConfigSchema({ properties: { window: { type: "string", pattern: "^[a-z]+$" } } }),
  );
  // "The option 'window' uses 'pattern', which this form does not understand"
  // is a bug report a backend engineer can act on. "Unsupported schema" is not.
  assert.deepEqual(refusal, { property: "window", detail: "pattern", reason: "unknown-keyword" });
});

test("nesting and an unknown type are refused separately, because one could grow", () => {
  const nested = refused(parseConfigSchema({ properties: { filters: { type: "object" } } }));
  assert.equal(nested[0].reason, "nested");

  const unknown = refused(parseConfigSchema({ properties: { when: { type: "date-time" } } }));
  assert.equal(unknown[0].reason, "unknown-type");
  assert.equal(unknown[0].detail, "date-time");

  const list = refused(parseConfigSchema({ properties: { tags: { type: "array", items: {} } } }));
  assert.equal(list[0].reason, "nested");
});

test("one bad option refuses the whole schema, not just its own control", () => {
  // A form showing four of five options is a form that *saves* four of five,
  // and the layout endpoint replaces the config rather than patching it. The
  // operator would have been shown a dialog that looked complete.
  const refusals = refused(
    parseConfigSchema({
      properties: {
        role: { type: "string" },
        window: { type: "string", pattern: "^x$" },
      },
    }),
  );
  assert.equal(refusals.length, 1);
  assert.equal(refusals[0].property, "window");
});

test("an enum with a member this form cannot render is refused, not trimmed", () => {
  // Three of four choices offered, with nothing saying the fourth existed, is
  // the quietest possible way to make somebody choose wrongly.
  const refusals = refused(
    parseConfigSchema({ properties: { role: { type: "string", enum: ["A", { deep: 1 }] } } }),
  );
  assert.equal(refusals[0].property, "role");
});

test("a schema that is not an object at all says so rather than rendering nothing", () => {
  assert.equal(refused(parseConfigSchema(null))[0].reason, "not-an-object");
  assert.equal(refused(parseConfigSchema("{}"))[0].reason, "not-an-object");
});

test("the stored setting wins over the default, and false and zero are settings", () => {
  const field: ConfigField = { name: "compact", type: "boolean", default: true };
  assert.equal(initialConfigValue(field, { compact: false }), false);
  assert.equal(initialConfigValue(field, {}), true, "no stored value falls back to the default");
  assert.equal(initialConfigValue({ name: "n", type: "integer", default: 10 }, { n: 0 }), 0);
  assert.equal(initialConfigValue({ name: "n", type: "integer" }, {}), undefined);
});
