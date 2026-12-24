import assert from "node:assert/strict";
import test from "node:test";

import { defaultLocale, panelLocale } from "../../src/i18n/config.ts";

test("the operator's choice wins over the browser's languages", () => {
  assert.equal(panelLocale("fa", "en-GB,en;q=0.9"), "fa");
  assert.equal(panelLocale("en", "fa-IR"), "en");
});

test("with no choice, the first of the browser's languages the panel has is taken", () => {
  assert.equal(panelLocale(undefined, "de-DE,fa;q=0.8,en;q=0.5"), "fa");
  assert.equal(panelLocale(undefined, "EN-us"), "en");
});

test("a choice the panel does not have, or a browser asking for none of its languages, is the default", () => {
  assert.equal(panelLocale("de", null), defaultLocale);
  assert.equal(panelLocale(undefined, "de-DE,fr"), defaultLocale);
  assert.equal(panelLocale(undefined, ""), defaultLocale);
});
