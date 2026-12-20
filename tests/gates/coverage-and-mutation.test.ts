/**
 * The two measurements an earlier issue added, held in their pure halves.
 *
 * `coverage.mjs` and `mutation.mjs` both run the suite, which a test cannot
 * do inside the suite. What can be wrong without running anything is here:
 * whether a floor table is judged correctly, and whether a mutant is ever
 * made where it would change nothing — inside a string, a comment or a type,
 * where every "survivor" would be noise and the score a lie.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { groupOf, judge, mergeLcov } from "../../scripts/coverage.mjs";
import { mutantsOf } from "../../scripts/mutation.mjs";

const group = (over: Partial<Record<string, number>> = {}) => ({
  files: 4,
  loaded: 4,
  functions: 10,
  functionsHit: 9,
  branches: 10,
  branchesHit: 8,
  ...over,
});

test("a directory at or above every floor passes", () => {
  const groups = new Map([["src/lib/tree", group()]]);
  const table = {
    unmeasured: {},
    floors: { "src/lib/tree": { loaded: 100, functions: 90, branches: 80 } },
  };
  assert.deepEqual(judge(groups, table), []);
});

test("each metric below its floor is named, with the number", () => {
  const groups = new Map([["src/lib/tree", group({ loaded: 3, functionsHit: 5 })]]);
  const table = {
    unmeasured: {},
    floors: { "src/lib/tree": { loaded: 100, functions: 90, branches: 80 } },
  };
  const failures = judge(groups, table);
  assert.equal(failures.length, 2);
  assert.match(failures[0]!, /loaded 75\.0% is below its floor of 100%/);
  assert.match(failures[1]!, /functions 50\.0% is below its floor of 90%/);
});

test("a directory nobody decided about fails, rather than passing by default", () => {
  const groups = new Map([["src/lib/new-thing", group()]]);
  assert.match(judge(groups, { unmeasured: {}, floors: {} })[0]!, /has no floor/);
  // Unless it is exempted, with its reason.
  assert.deepEqual(judge(groups, { unmeasured: { "src/lib/new-thing": "why" }, floors: {} }), []);
});

test("a floor or an exemption for a directory that is gone fails", () => {
  const table = {
    unmeasured: { "src/gone": "was here" },
    floors: { "src/lib/removed": { loaded: 0, functions: 0, branches: 0 } },
  };
  const failures = judge(new Map(), table);
  assert.equal(failures.length, 2);
  for (const failure of failures) assert.match(failure, /not in src\//);
});

test("reports merge by function and branch: covered by either half is covered", () => {
  const unit =
    "SF:src/a.ts\nFN:1,f\nFN:2,g\nFNDA:0,f\nFNDA:1,g\nBRDA:1,0,0,0\nBRDA:1,0,1,-\nend_of_record\n";
  const dom =
    "SF:src/a.ts\nFN:1,f\nFN:2,g\nFNDA:3,f\nFNDA:0,g\nBRDA:1,0,0,2\nBRDA:1,0,1,-\nend_of_record\n";
  const merged = mergeLcov([unit, dom]).get("src/a.ts")!;
  assert.deepEqual([...merged.functions.values()], [3, 1]);
  // A branch neither half took stays at zero; "-" is zero, not NaN.
  assert.deepEqual([...merged.branches.values()], [2, 0]);
});

test("a branch is the same branch in both halves, whatever block V8 numbered it", () => {
  // V8 numbers blocks in the order a process met them, so a half that ran
  // fewer functions gives the same branch a different block. Merged on that
  // number, the DOM half's untaken copy counted as a second branch, missed.
  const unit = "SF:src/a.ts\nBRDA:22,14,0,3\nBRDA:22,15,0,1\nBRDA:30,16,0,0\nend_of_record\n";
  const dom = "SF:src/a.ts\nBRDA:22,11,0,0\nBRDA:22,12,0,0\nBRDA:30,13,0,2\nend_of_record\n";
  const merged = mergeLcov([unit, dom]).get("src/a.ts")!;
  assert.deepEqual([...merged.branches.values()], [3, 1, 2]);
});

test("a line is read from one half at a time, so a hit is never credited to a branch it missed", () => {
  // Each half took a different one of three branches on the line. Which is
  // which is not recorded, so the merge claims one covered, not two.
  const unit = "SF:src/a.ts\nBRDA:5,0,0,1\nBRDA:5,1,0,0\nBRDA:5,2,0,0\nend_of_record\n";
  const dom = "SF:src/a.ts\nBRDA:5,7,0,0\nBRDA:5,8,0,4\nend_of_record\n";
  const merged = mergeLcov([unit, dom]).get("src/a.ts")!;
  assert.deepEqual([...merged.branches.values()], [1, 0, 0]);
});

test("an anonymous function is the same function in both halves, whatever V8 numbered it", () => {
  // The flake this merge had: each process numbers anonymous functions in the
  // order it compiles them, so the same closure is anonymous_68 in one half
  // and anonymous_70 in the other. Merged by name, the hit landed on neither.
  const unit = "SF:src/a.ts\nFN:9,anonymous_68\nFNDA:0,anonymous_68\nend_of_record\n";
  const dom = "SF:src/a.ts\nFN:9,anonymous_70\nFNDA:4,anonymous_70\nend_of_record\n";
  const merged = mergeLcov([unit, dom]).get("src/a.ts")!;
  assert.deepEqual([...merged.functions.entries()], [["9:anonymous", 4]]);
});

test("a name that repeats is two functions, and the transform's helpers are none", () => {
  // `calendarFor` is both the function and the getter the transform writes for
  // its export; `__toCommonJS` is the transform's, not the source's.
  const report =
    "SF:src/a.ts\nFN:3,__toCommonJS\nFN:4,calendarFor\nFN:40,calendarFor\n" +
    "FNDA:1,__toCommonJS\nFNDA:0,calendarFor\nFNDA:5,calendarFor\nend_of_record\n";
  const merged = mergeLcov([report]).get("src/a.ts")!;
  assert.deepEqual(
    [...merged.functions.entries()],
    [
      ["4:calendarFor", 0],
      ["40:calendarFor", 5],
    ],
  );
});

test("a directory is grouped where it is floored", () => {
  assert.equal(groupOf("src/lib/palette/types.ts"), "src/lib/palette");
  assert.equal(groupOf("src/lib/format.ts"), "src/lib/format.ts");
  assert.equal(groupOf("src/components/ui/button.tsx"), "src/components/ui");
  assert.equal(groupOf("src/components/fields/RichTextView.tsx"), "src/components");
});

test("a mutant is made on an operator that runs, never in a string, a comment or a type", () => {
  const source = [
    "type Ok = A extends B ? true : false;",
    "// a === b && c",
    'const text = "x < y || z";',
    "function f(a: number, b: number): boolean {",
    "  return a < b && !done;",
    "}",
  ].join("\n");
  const labels = mutantsOf("sample.ts", source).map(
    (m: { line: number; label: string }) => `${m.line}:${m.label}`,
  );
  assert.deepEqual(labels, ["5:&& → ||", "5:< → <=", "5:! removed"]);
});

test("a mutant is exactly the one change it names", () => {
  const source = "export const x = (a: number) => a >= 1;";
  const [mutant] = mutantsOf("sample.ts", source);
  assert.ok(mutant);
  const changed = source.slice(0, mutant.start) + mutant.replacement + source.slice(mutant.end);
  assert.equal(changed, "export const x = (a: number) => a > 1;");
});
