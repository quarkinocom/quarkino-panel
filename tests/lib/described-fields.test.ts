import assert from "node:assert/strict";
import test from "node:test";

import { validateField } from "../../src/lib/forms/validate.ts";
import {
  describedChanges,
  describedFields,
  describedRebinds,
  describedValues,
  describedWhole,
  drawnFields,
  humanised,
  kindOf,
  type DescribedField,
  type DescribedWording,
} from "../../src/lib/pages/described-fields.ts";

const FIELDS: DescribedField[] = [
  { name: "host", kind: "text", type: "string", required: true },
  { name: "port", kind: "number", type: "number", required: true, min: 1, max: 65535 },
  { name: "password", kind: "secret", type: "string", required: true, secret: true },
  { name: "code", type: "string", pattern: "^[A-Z]{3}$", patternMessageKey: "x.code" },
  { name: "tls", type: "boolean" },
  { name: "region", type: "string", options: ["eu", "asia"] },
  { name: "hook", type: "string", systemOwned: true },
  { type: "string" },
];

const words: DescribedWording = {
  label: ({ name }) => humanised(name),
  option: (_field, value) => value.toUpperCase(),
  shape: ({ patternMessageKey }) => (patternMessageKey ? "Three capitals." : undefined),
  kept: "Leave empty to keep it",
};

test("a field takes the control its server would choose, from its kind or its type", () => {
  assert.equal(kindOf({ type: "number" }), "number");
  assert.equal(kindOf({ type: "string", secret: true }), "secret");
  assert.equal(kindOf({ type: "string", options: ["a"] }), "select");
  assert.equal(kindOf({ type: "boolean" }), "boolean");
  assert.equal(kindOf({ kind: "text", type: "number" }), "text");
  assert.equal(kindOf({}), "text");
});

test("what the server fills in itself, and a field with no name, are not drawn", () => {
  assert.deepEqual(
    drawnFields(FIELDS).map(({ name }) => name),
    ["host", "port", "password", "code", "tls", "region"],
  );
  assert.deepEqual(drawnFields(null), []);
});

test("each field is a real control with the bounds, choices and shape it is held to", () => {
  const [host, port, password, code, tls, region] = describedFields(FIELDS, words);
  assert.equal(host!.type, "TEXT");
  assert.equal(host!.required, true);
  assert.deepEqual(port!.config, { min: 1, max: 65535 });
  assert.equal(password!.type, "PAGE_PASSWORD");
  assert.equal(code!.type, "PAGE_LATIN");
  assert.equal(code!.config!.pattern, "^[A-Z]{3}$");
  assert.equal(tls!.type, "BOOLEAN");
  assert.equal(region!.type, "SELECT");
  assert.deepEqual(region!.config!.options, [
    { value: "eu", label: "EU" },
    { value: "asia", label: "ASIA" },
  ]);
});

test("a value of the wrong shape is said in the words of that shape", () => {
  const code = describedFields(FIELDS, words)[3]!;
  assert.deepEqual(validateField(code, "eur"), {
    key: "pattern-shape",
    values: { shape: "Three capitals." },
  });
  assert.equal(validateField(code, "EUR"), null);
  // Without a sentence of its own, the form's own is said.
  const plain = describedFields([{ name: "x", pattern: "^a$" }], { ...words, shape: undefined });
  assert.deepEqual(validateField(plain[0]!, "b"), { key: "pattern" });
});

test("a pattern this engine cannot read does not lock the form", () => {
  const broken = describedFields([{ name: "x", pattern: "([" }], words)[0]!;
  assert.equal(validateField(broken, "anything"), null);
});

test("a secret already held is not asked for again, and says how it is kept", () => {
  const held = describedFields(FIELDS, words, { holds: (name) => name === "password" })[2]!;
  assert.equal(held.required, false);
  assert.equal(held.config!.placeholder, "Leave empty to keep it");
  const many = describedFields(FIELDS, words, { multiline: ({ name }) => name === "password" });
  assert.equal(many[2]!.type, "PAGE_CODE");
});

test("a form opens on what is stored, never on a secret", () => {
  assert.deepEqual(
    describedValues(FIELDS, { host: "a.test", port: 25, password: "x", region: "", hook: "h" }),
    { host: "a.test", port: 25 },
  );
});

test("an untouched secret is kept, a cleared field is cleared, and what is not drawn is not sent", () => {
  const stored = { host: "a.test", port: 25, code: "EUR", region: "eu", hook: "h", other: 1 };
  assert.deepEqual(
    describedChanges(
      FIELDS,
      { host: " b.test ", port: 26, password: "", code: "", tls: false, region: "" },
      stored,
    ),
    { host: "b.test", port: 26, code: null, tls: false, region: null },
  );
  // Nothing was stored, so an empty field is left out rather than cleared.
  assert.deepEqual(describedChanges(FIELDS, { host: "", password: " s3cret " }), {
    tls: false,
    password: " s3cret ",
  });
  assert.deepEqual(describedChanges(FIELDS, "not an object"), { tls: false });
});

test("sent whole, the settings keep what the form does not know and drop what was cleared", () => {
  assert.deepEqual(
    describedWhole(FIELDS, { host: "b.test", code: "" }, { code: "EUR", other: [1] }),
    { other: [1], host: "b.test", tls: false },
  );
});

test("a name with no words of its own is made readable", () => {
  assert.equal(humanised("fromEmail"), "From email");
  assert.equal(humanised("api_key"), "Api key");
  assert.equal(humanised("sender-line"), "Sender line");
});

/** A destination the stored secret is good for alone, and a second secret beside it. */
const SCOPED: DescribedField[] = [
  { name: "host", kind: "text", type: "string", required: true, scopesSecret: true },
  { name: "port", kind: "number", type: "number" },
  { name: "secure", type: "boolean", scopesSecret: true },
  { name: "password", kind: "secret", type: "string", secret: true },
  { name: "apiKey", kind: "secret", type: "string", secret: true },
  { name: "hook", kind: "secret", type: "string", secret: true, systemOwned: true },
];
const STORED = { stored: { host: "a.test", port: 25 }, holds: (name: string) => name !== "apiKey" };

test("a field a held secret is scoped to says that changing it asks for the secret again", () => {
  const scoped = { ...words, rebinds: () => "Changing this asks for the secret again." };
  const [host, port] = describedFields(SCOPED, scoped, STORED);
  assert.equal(host!.help, "Changing this asks for the secret again.");
  assert.ok(port!.help === undefined);
  // With no secret held there is nothing to ask for again, and nothing is said.
  assert.ok(describedFields(SCOPED, scoped, { stored: STORED.stored })[0]!.help === undefined);
  // Nor where the screen has no words for it.
  assert.ok(describedFields(SCOPED, words, STORED)[0]!.help === undefined);
});

test("a held secret is to be typed again once a field it is scoped to changes", () => {
  const names = (values: Record<string, unknown>) =>
    describedRebinds(SCOPED, values, STORED).map(({ name }) => name);
  // As stored, written again, or with only a field that scopes nothing changed: nothing.
  assert.deepEqual(names({ host: "a.test", port: 25 }), []);
  assert.deepEqual(names({ host: " a.test ", port: 26 }), []);
  // Moved: every secret held and not typed anew, never one the server fills in itself.
  assert.deepEqual(names({ host: "b.test", port: 25 }), ["password"]);
  assert.deepEqual(names({ host: "b.test", password: "new" }), []);
  assert.deepEqual(names({ host: "a.test", secure: true }), ["password"]);
  // Emptied is changed too.
  assert.deepEqual(names({ host: "" }), ["password"]);
  // With nothing held there is nothing to type again.
  assert.deepEqual(describedRebinds(SCOPED, { host: "b.test" }, { stored: STORED.stored }), []);
});

test("an address is a web address box, and a long text or a key file has room for its lines", () => {
  const [hook, notes, key, plain] = describedFields(
    [
      { name: "hook", kind: "url" },
      { name: "notes", kind: "text", multiline: true },
      { name: "key", kind: "secret", multiline: true, required: true },
      { name: "token", kind: "secret" },
    ],
    words,
    { holds: (name) => name === "key" },
  );
  assert.equal(hook!.type, "URL");
  assert.equal(notes!.type, "TEXTAREA");
  assert.equal(key!.type, "PAGE_CODE");
  // Held already, so leaving it empty keeps it.
  assert.equal(key!.required, false);
  assert.equal(plain!.type, "PAGE_PASSWORD");
});

test("an address and a long text are sent like any text, and a blank one clears what was stored", () => {
  const fields: DescribedField[] = [
    { name: "hook", kind: "url" },
    { name: "notes", multiline: true },
  ];
  assert.deepEqual(
    describedChanges(fields, { hook: " https://a.example/x ", notes: "" }, { notes: "old" }),
    { hook: "https://a.example/x", notes: null },
  );
});
