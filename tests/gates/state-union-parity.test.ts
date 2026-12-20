/**
 * The lists this repo has to declare twice, held to each other.
 *
 * `CatalogState` is a TypeScript union and `CATALOG_STATES` is a JavaScript
 * array, and they are the same list. The second exists because
 * `scripts/catalog-rules.mjs` is plain JavaScript a scanner runs and a union is
 * erased before anything can read it — a real constraint. Keeping the two in
 * step **by hand** is not an answer to it, and it has already gone wrong once:
 * while `confirmed` was being added the state went into the type and
 * not into the array, and the symptom was a legitimate `undemonstrated`
 * exemption rejected as a typo.
 *
 * The loudness of that was accidental. It depended on the missing state being
 * one an entry immediately excused. Add a state to the type, declare it on an
 * entry, never write an exemption for it, and the array never sees it: nothing
 * fails, and the scanner is quietly checking a smaller set than the type
 * allows. That is the shape this repo has twice decided to gate rather than
 * document — `NOT_A_PRIMITIVE` was folded into `catalog-rules.mjs` because the
 * gate and the MCP server "had a copy each, and the copies disagreed", and an earlier issue
 * and an earlier issue both ended as a declaration plus a gate because "the number stopped
 * mattering the moment it became a build failure".
 *
 * A test rather than a scanner, because a test is the thing here that can read
 * both files: `tests/gates/` already imports from `scripts/catalog-rules.mjs`
 * and from `src/catalog/`, and the union comes out of `types.ts` as source
 * text the way `check-messages.mjs` follows a key it cannot execute.
 *
 * ## The four pairs, and the one that was three
 *
 * | | |
 * |---|---|
 * | `CatalogState` | `CATALOG_STATES` |
 * | `FormControlState` | `FORM_CONTROL_STATES` |
 * | `CatalogOverlay["open"]` | `OVERLAY_GESTURES` |
 * | `LIVE_ONLY_STATES` in `src/catalog/states.ts` | `LIVE_ONLY_STATES` in `catalog-rules.mjs` |
 *
 * The issue named two candidates for the last row and there were **three**
 * copies of it, not two: `catalog-rules.mjs`, `e2e/state-demonstration.ts`,
 * and a fourth reader nobody had counted — `src/catalog/CatalogEntryView.tsx`,
 * which is what actually draws the *try it* label. Two of the three are now
 * one import from `src/catalog/states.ts`. The third stays a copy on purpose:
 * `catalog-rules.mjs` is imported by `catalog-mcp.mjs`, which `.mcp.json`
 * launches as plain `node scripts/catalog-mcp.mjs` with no type stripping, so
 * a `.ts` import there is a server that does not start.
 *
 * Folded where the module system allowed it, gated where it did not — which is
 * the same order `NOT_A_PRIMITIVE` was decided in.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  CATALOG_STATES,
  FORM_CONTROL_STATES,
  LIVE_ONLY_STATES as RULES_LIVE_ONLY,
  OVERLAY_GESTURES,
} from "../../scripts/catalog-rules.mjs";
import { LIVE_ONLY_STATES } from "../../src/catalog/states.ts";
import {
  interfacePropertyUnion,
  parity,
  stripComments,
  typeAliasUnion,
} from "../support/type-union.ts";

const TYPES = readFileSync("src/catalog/types.ts", "utf8");

const clear = (left: Parameters<typeof parity>[0], right: Parameters<typeof parity>[1]) =>
  assert.deepEqual(parity(left, right), [], `${left.label} and ${right.label} have drifted`);

/* ---- The real pairs ---------------------------------------------------- */

test("CatalogState and CATALOG_STATES are the same list", () => {
  clear(
    {
      label: "CatalogState in src/catalog/types.ts",
      members: typeAliasUnion(TYPES, "CatalogState"),
    },
    { label: "CATALOG_STATES in scripts/catalog-rules.mjs", members: CATALOG_STATES },
  );
});

test("FormControlState and FORM_CONTROL_STATES are the same list", () => {
  clear(
    {
      label: "FormControlState in src/catalog/types.ts",
      members: typeAliasUnion(TYPES, "FormControlState"),
    },
    { label: "FORM_CONTROL_STATES in scripts/catalog-rules.mjs", members: FORM_CONTROL_STATES },
  );
});

test("CatalogOverlay.open and OVERLAY_GESTURES are the same list", () => {
  clear(
    {
      label: "CatalogOverlay.open in src/catalog/types.ts",
      members: interfacePropertyUnion(TYPES, "CatalogOverlay", "open"),
    },
    { label: "OVERLAY_GESTURES in scripts/catalog-rules.mjs", members: OVERLAY_GESTURES },
  );
});

test("the two live-only lists are the same list", () => {
  clear(
    { label: "LIVE_ONLY_STATES in src/catalog/states.ts", members: LIVE_ONLY_STATES },
    { label: "LIVE_ONLY_STATES in scripts/catalog-rules.mjs", members: RULES_LIVE_ONLY },
  );
});

test("the union really is the eighteen states, not an empty read that passed", () => {
  // The failure this whole file exists to catch, wearing its other hat: a
  // parity check that finds nothing on both sides agrees with itself. Both
  // extractors throw rather than return `[]`, and this pins the count so a
  // silent half-read cannot look like agreement either.
  assert.equal(typeAliasUnion(TYPES, "CatalogState").length, CATALOG_STATES.length);
  assert.ok(CATALOG_STATES.length >= 18, "CatalogState has shrunk — is that deliberate?");
});

/* ---- Proved in both directions, against fixtures ----------------------- */

const FIXTURE = `
/** A state, one of these. */
export type ProbeState =
  // the ones a pointer owns
  | "hover"
  /**
   * Not called \`success\`, for the reason the real one is not.
   */
  | "confirmed"
  | "long";

export interface ProbeOverlay {
  /** What a reader does. */
  open: "click" | "right-click";
  states: ProbeState[];
}
`;

test("a union member the array lacks fails, and the message names it", () => {
  const failures = parity(
    { label: "ProbeState", members: typeAliasUnion(FIXTURE, "ProbeState") },
    { label: "PROBE_STATES", members: ["hover", "long"] },
  );
  assert.match(failures.join("\n"), /ProbeState has "confirmed" and PROBE_STATES does not/);
});

test("an array member the union lacks fails too", () => {
  const failures = parity(
    { label: "ProbeState", members: typeAliasUnion(FIXTURE, "ProbeState") },
    { label: "PROBE_STATES", members: ["hover", "confirmed", "long", "shimmering"] },
  );
  assert.match(failures.join("\n"), /PROBE_STATES has "shimmering" and ProbeState does not/);
});

test("a list that repeats a member fails", () => {
  const failures = parity(
    { label: "ProbeState", members: typeAliasUnion(FIXTURE, "ProbeState") },
    { label: "PROBE_STATES", members: ["hover", "confirmed", "long", "long"] },
  );
  assert.match(failures.join("\n"), /PROBE_STATES lists "long" twice/);
});

test("a fixture pair that agrees passes", () => {
  assert.deepEqual(
    parity(
      { label: "ProbeState", members: typeAliasUnion(FIXTURE, "ProbeState") },
      { label: "PROBE_STATES", members: ["confirmed", "long", "hover"] },
    ),
    [],
  );
});

/* ---- The extractor, on the ways source is actually written -------------- */

test("comments between members are not members", () => {
  assert.deepEqual(typeAliasUnion(FIXTURE, "ProbeState"), ["hover", "confirmed", "long"]);
});

test("an Extract<> alias reads as the members it names", () => {
  const source = `export type Narrow = Extract<ProbeState, "hover" | "long">;`;
  assert.deepEqual(typeAliasUnion(source, "Narrow"), ["hover", "long"]);
});

test("an interface property reads past its siblings and its doc comment", () => {
  assert.deepEqual(interfacePropertyUnion(FIXTURE, "ProbeOverlay", "open"), [
    "click",
    "right-click",
  ]);
});

test("a quoted comment marker is text, not a comment", () => {
  // The stripper's own way of being wrong: a `//` inside a string is a string.
  assert.equal(stripComments(`const a = "http://x"; // gone`).trim(), `const a = "http://x";`);
});

test("a renamed or missing declaration throws rather than passing vacuously", () => {
  // The whole point. A parity check that cannot find one side and reports no
  // failures is worse than no check: it is a green tick over a list nobody is
  // comparing any more.
  assert.throws(() => typeAliasUnion(FIXTURE, "RenamedState"), /No `export type RenamedState`/);
  assert.throws(
    () => interfacePropertyUnion(FIXTURE, "ProbeOverlay", "gesture"),
    /has no property `gesture`/,
  );
  assert.throws(
    () => typeAliasUnion(`export type Empty = string;`, "Empty"),
    /holds no string literals/,
  );
});
