/**
 * Names core's modules declare come in English whatever the language asked
 * for. The panel names the ones it knows in the reader's language, and keeps
 * core's name for any it does not.
 */
import assert from "node:assert/strict";
import test from "node:test";

import fa from "../../messages/fa.json" with { type: "json" };
import { audienceName } from "../../src/screens/broadcasts/broadcasts.ts";
import { exporterWords } from "../../src/screens/exports/jobs.ts";
import { reportWords } from "../../src/screens/reports/reports.ts";

/** The screen's own words, read as the page engine reads them. */
const wordsOf = (screen: "broadcasts" | "exports" | "reports") => (key: string) => {
  let at: unknown = (fa.screens[screen] as { words: unknown }).words;
  for (const part of key.split(".")) at = (at as Record<string, unknown>)[part];
  assert.equal(typeof at, "string", `no words for ${screen} ${key}`);
  return at as string;
};

test("a known audience, exporter and report are named in Persian", () => {
  assert.equal(
    audienceName({ key: "all_users", label: "Every customer" }, wordsOf("broadcasts")),
    "همهٔ مشتریان",
  );
  assert.equal(
    exporterWords.label("system.audit_logs", "Audit log", wordsOf("exports")),
    "گزارش رویدادها",
  );
  assert.equal(
    reportWords.label("commerce.best_sellers", "Best sellers", wordsOf("reports")),
    "پرفروش‌ها",
  );
});

test("one the panel does not know keeps core's name", () => {
  const never = () => assert.fail("asked for words it does not have");
  assert.equal(audienceName({ key: "vip", label: "VIPs" }, never), "VIPs");
  assert.equal(exporterWords.label("x.y", "X", never), "X");
  assert.equal(reportWords.label("x.y", null, never), "x.y");
});
