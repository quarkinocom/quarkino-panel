import assert from "node:assert/strict";
import test from "node:test";

import { instantOf } from "../../src/lib/pages/fields.tsx";
import { placeRefusal } from "../../src/lib/pages/PageForm.tsx";

test("a day and a time are read on the panel's clock, across a change of clocks", () => {
  assert.equal(instantOf("2026-03-01", "12:00", "Asia/Tehran"), "2026-03-01T08:30:00.000Z");
  assert.equal(instantOf("2026-03-29", "12:00", "Europe/Berlin"), "2026-03-29T10:00:00.000Z");
  assert.equal(instantOf("2026-03-28", "12:00", "Europe/Berlin"), "2026-03-28T11:00:00.000Z");
});

const paths = new Map([
  ["name", "main.name"],
  ["code", "code"],
]);
const bindings = [{ name: "name" }, { name: "code", errors: ["thing.code_taken"] }];

test("a refusal goes to the fields it names, by either name", () => {
  const byField = { code: "X", message: "No.", status: 422, fields: { name: "Too plain." } };
  assert.deepEqual(placeRefusal(byField, paths, bindings), {
    fields: { "main.name": "Too plain." },
    whole: false,
  });
  const byKey = { code: "X", key: "thing.code_taken", message: "Taken.", status: 409 };
  assert.deepEqual(placeRefusal(byKey, paths, bindings), {
    fields: { code: "Taken." },
    whole: false,
  });
});

test("and to the whole form when it names none it draws", () => {
  const { whole } = placeRefusal(
    { code: "X", message: "No.", status: 422, fields: { hidden: "?" } },
    paths,
    bindings,
  );
  assert.equal(whole, true);
  assert.equal(
    placeRefusal({ code: "X", message: "No.", status: 500 }, paths, bindings).whole,
    true,
  );
});
