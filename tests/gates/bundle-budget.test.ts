import assert from "node:assert/strict";
import test from "node:test";

/**
 * The bundle budget's rules, without a build.
 *
 * `scripts/bundle-report.mjs` measures a served build and hands the numbers to
 * `problems()`; this hands it numbers directly, so each rule is proved in both
 * directions without a server.
 */
import { ROUTE_CEILING_KB, notices, problems, spend } from "../../scripts/bundle-budget.mjs";

const KB = 1024;
const build = (totalKb: number, routes: Record<string, number>) => ({
  totalBytes: totalKb * KB,
  largest: [],
  routes: Object.fromEntries(Object.entries(routes).map(([r, k]) => [r, k * KB])),
});

test("the route ceiling holds with no baseline to compare against", () => {
  const found = problems(build(1200, { "/": ROUTE_CEILING_KB + 1 }), null);
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0]!, new RegExp(`^/ loads .* past the ${ROUTE_CEILING_KB} KB ceiling`));
});

test("a build under the ceilings and on its baseline has nothing to say", () => {
  const now = build(1226, { "/": ROUTE_CEILING_KB - 50, "/signin": ROUTE_CEILING_KB - 100 });
  assert.deepEqual(problems(now, { ...now, overrides: [] }), []);
});

test("the sum of every chunk is reported, not judged", () => {
  // Far past what the old total ceiling allowed, and grown far past the old
  // total growth budget, with every route where it was: nothing to say.
  const before = { ...build(1300, { "/": 300 }), overrides: [] };
  assert.deepEqual(problems(build(5000, { "/": 300 }), before), []);
});

test("the baseline is stale when a route moves, whatever the total does, and that is a note", () => {
  const before = { ...build(1300, { "/": 300, "/a": 300 }), overrides: [] };
  const moved = build(1300, { "/": 300, "/a": 305 });
  const found = notices(moved, before);
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0]!, /stale: 1 route\(s\) differ from it \(\/a\)/);
  assert.match(notices(build(1300, { "/": 300 }), before)[0]!, /stale.*\(\/a\)/);
  assert.deepEqual(notices(build(1300.4, { "/": 300.2, "/a": 300 }), before), []);
  assert.deepEqual(problems(moved, before), [], "a moved route under every budget fails nothing");
  assert.deepEqual(notices(moved, null), []);
});

test("a ceiling override excuses only as far as it says", () => {
  const overrides = [{ kind: "route-ceiling:/catalog", reason: "a development tool", upToKb: 520 }];
  const at = (kb: number) =>
    problems(build(1200, { "/catalog": kb }), { ...build(1200, { "/catalog": kb }), overrides });
  assert.deepEqual(at(510), []);
  assert.equal(at(530).length, 1, "past the override's own figure, the ceiling fails again");
});

test("a ceiling override without a figure excuses nothing", () => {
  const overrides = [{ kind: "route-ceiling:/", reason: "no figure given" }];
  const now = build(1200, { "/": ROUTE_CEILING_KB + 50 });
  assert.equal(problems(now, { ...now, overrides }).length, 1);
});

/* ---- an earlier issue: an override excuses what it was written for, and no more ---- */

const withChunk = (kb: number, routes: string[] | undefined) => ({
  ...build(1200, { "/": 300 }),
  largest: [{ file: "big.js", bytes: kb * KB, ...(routes ? { routes } : {}) }],
});

test("a chunk past the ceiling that no route loads at first paint is dynamic, and passes", () => {
  assert.deepEqual(problems(withChunk(150, []), null), []);
});

test("one that a route loads at first paint fails, naming the route", () => {
  const found = problems(withChunk(110, ["/", "/catalog"]), null);
  assert.equal(found.length, 1);
  assert.match(found[0]!, /first load of \/, \/catalog/);
});

test("the old unscoped chunk-ceiling override excuses nothing", () => {
  const now = withChunk(110, ["/"]);
  const overrides = [{ kind: "chunk-ceiling", reason: "ApexCharts" }];
  assert.equal(problems(now, { ...now, overrides }).length, 1);
});

test("a chunk-ceiling override names each route and how far it goes", () => {
  const now = withChunk(110, ["/", "/catalog"]);
  const one = [{ kind: "chunk-ceiling:/", reason: "…", upToKb: 120 }];
  assert.match(problems(now, { ...now, overrides: one })[0]!, /first load of \/catalog fetches/);
  const both = [...one, { kind: "chunk-ceiling:/catalog", reason: "…", upToKb: 120 }];
  assert.deepEqual(problems(now, { ...now, overrides: both }), []);
  assert.equal(problems(withChunk(130, ["/", "/catalog"]), { ...now, overrides: both }).length, 1);
});

test("a measurement with no record of which routes load a chunk is judged as eager", () => {
  assert.equal(problems(withChunk(110, undefined), null).length, 1);
});

test("a growth override lets its step through, and bundle:update spends it", () => {
  const before = {
    ...build(1200, { "/": 300 }),
    overrides: [{ kind: "route:/", reason: "the editor" }],
  };
  const grown = build(1240, { "/": 340 });
  assert.equal(
    problems(grown, before).filter((p) => /gained/.test(p)).length,
    0,
    "the step it was written for",
  );

  const spent = spend(before.overrides, "2026-09-27");
  assert.deepEqual(spent, [{ kind: "route:/", reason: "the editor", spent: "2026-09-27" }]);
  const next = { ...grown, overrides: spent };
  assert.equal(
    problems(build(1280, { "/": 380 }), next).filter((p) => /gained/.test(p)).length,
    1,
    "the next step owes its own reason",
  );
});

test("spend leaves a ceiling override alone, and an already spent one as it was", () => {
  const overrides = [
    { kind: "route-ceiling:/catalog", reason: "…", upToKb: 520 },
    { kind: "route:/catalog", reason: "…", spent: "2026-01-01" },
    { kind: "route:/users", reason: "…" },
  ];
  assert.deepEqual(spend(overrides, "2026-09-27"), [
    overrides[0],
    overrides[1],
    { kind: "route:/users", reason: "…", spent: "2026-09-27" },
  ]);
});
