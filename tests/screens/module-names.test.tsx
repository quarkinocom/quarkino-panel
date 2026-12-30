/**
 * An audience core's module declares may come in English whatever the language
 * asked for. The panel names the ones it knows in the reader's language, and
 * keeps core's name for any it does not.
 */
import assert from "node:assert/strict";
import test from "node:test";

import fa from "../../messages/fa.json" with { type: "json" };
import { audienceName } from "../../src/screens/broadcasts/broadcasts.ts";

/** The screen's own words, read as the page engine reads them. */
const words = (key: string) => {
  let at: unknown = (fa.screens.broadcasts as { words: unknown }).words;
  for (const part of key.split(".")) at = (at as Record<string, unknown>)[part];
  assert.equal(typeof at, "string", `no words for ${key}`);
  return at as string;
};

test("a known audience is named in Persian", () => {
  assert.equal(audienceName({ key: "all_users", label: "Every customer" }, words), "همهٔ مشتریان");
});

test("one the panel does not know keeps core's name", () => {
  const never = () => assert.fail("asked for words it does not have");
  assert.equal(audienceName({ key: "vip", label: "VIPs" }, never), "VIPs");
});
