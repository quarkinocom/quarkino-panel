import assert from "node:assert/strict";
import test from "node:test";

import { fieldMetadata, instantOf, validateCode } from "../../src/lib/pages/fields.tsx";
import { placeRefusal } from "../../src/lib/pages/PageForm.tsx";

test("a day and a time are read on the panel's clock, across a change of clocks", () => {
  assert.equal(instantOf("2026-03-01", "12:00", "Asia/Tehran"), "2026-03-01T08:30:00.000Z");
  assert.equal(instantOf("2026-03-29", "12:00", "Europe/Berlin"), "2026-03-29T10:00:00.000Z");
  assert.equal(instantOf("2026-03-28", "12:00", "Europe/Berlin"), "2026-03-28T11:00:00.000Z");
});

test("what is written as JSON has to parse, and other code is left alone", () => {
  const json = { config: { language: "json" } };
  assert.equal(validateCode('{ "poster": {} }', json), null);
  assert.deepEqual(validateCode("{ poster }", json), { key: "pattern" });
  assert.equal(validateCode("{ poster }", {}), null);
});

test("a binding that names a control draws the field with it, whatever its kind", () => {
  const drawn = (control?: string) =>
    fieldMetadata(
      { id: "from", label: "From", kind: "text", ltr: true },
      { name: "startTime", control },
      {
        t: (key: string) => key,
        editing: false,
        reading: { words: (key) => key, locale: "en", money: String },
        describe: (label) => label,
      },
    ).type;
  assert.equal(drawn(), "PAGE_LATIN");
  assert.equal(drawn("PAGE_TIME"), "PAGE_TIME");
});

const paths = new Map([
  ["name", "main.name"],
  ["code", "code"],
]);
const bindings = [{ name: "name" }, { name: "code", errors: ["thing.code_taken"] }];

test("a refusal goes to the fields it names, by either name", () => {
  const byField = { code: "X", message: "No.", status: 422, fields: { name: "Too plain." } };
  assert.deepEqual(placeRefusal(byField, paths, bindings).fields, { "main.name": "Too plain." });
  const byKey = { code: "X", key: "thing.code_taken", message: "Taken.", status: 409 };
  assert.deepEqual(placeRefusal(byKey, paths, bindings).fields, { code: "Taken." });
});

test("one cell of a list of rows is refused on the field that holds the rows", () => {
  const cell = {
    code: "X",
    message: "No.",
    status: 422,
    fields: { "name[0].percent": "Over 100." },
  };
  assert.deepEqual(placeRefusal(cell, paths, bindings).fields, { "main.name": "Over 100." });
});

test("a field that stands for a part of the request is told of everything inside it", () => {
  const options = [{ name: "code", errors: ["config.options"] }];
  const refused = (name: string) =>
    placeRefusal(
      { code: "X", message: "No.", status: 422, fields: { [name]: "?" } },
      paths,
      options,
    ).fields;
  assert.deepEqual(refused("config.options[2].value"), { code: "?" });
  assert.deepEqual(refused("config.options.2"), { code: "?" });
  assert.deepEqual(refused("config.optionsFrom"), { "config.optionsFrom": "?" });
});

test("and what names none the form draws is left for the form to say", () => {
  const hidden = { code: "X", message: "No.", status: 422, fields: { hidden: "?" } };
  assert.deepEqual(placeRefusal(hidden, paths, bindings).fields, { hidden: "?" });
  const whole = { code: "X", message: "No.", status: 500 };
  assert.equal(placeRefusal(whole, paths, bindings), whole);
});

test("a value that misses its pattern is told the field's own shape, before the generic one", () => {
  const options = {
    t: (key: string) => `t:${key}`,
    editing: false,
    reading: { words: (key: string) => `w:${key}`, locale: "en", money: String },
    describe: (label: string) => label,
  };
  const bare = { id: "key", label: "Key", kind: "text" as const };
  const field = { ...bare, help: "key-help" };
  const said = (rules: Record<string, unknown>, own: typeof bare = field) =>
    fieldMetadata(own, { name: "key", rules: rules as { pattern?: string } }, options).config
      ?.patternMessage;
  assert.equal(said({ pattern: "^[a-z-]+$", patternMessage: "key-shape" }), "w:key-shape");
  assert.equal(said({ pattern: "^[a-z-]+$" }), "t:key-help");
  assert.equal(said({ pattern: "^[a-z-]+$" }, bare), undefined);
  assert.equal(said({}), undefined);
});
