/**
 * The no-literals rule, proved in both directions.
 *
 * Four gates in this repo have been wrong — two crying wolf, one silent while
 * an entire English sidebar shipped, one flagging the example inside its own
 * doc comment. Three of the four were caught by accident.
 *
 * A gate is a claim about source it has never seen. This file is the source it
 * has never seen: everything the rule must catch, and everything it must let
 * through. The second list is the one that matters — a rule people argue with
 * gets switched off, and every false positive above was found because someone
 * was arguing with it.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { scanForLiterals } from "../support/literals.ts";

const found = (source: string) => scanForLiterals(source).literals.map((literal) => literal.text);

/* ---- What it must catch ----------------------------------------------- */

const CAUGHT: Array<[name: string, source: string, expected: string]> = [
  ["a hex fill", '<path fill="#F04438" />', "#F04438"],
  // Both rules match this one; it is reported once, as the larger of the two.
  ["a hex in a bracket", '<span className="bg-[#fff]" />', "bg-[#fff]"],
  ["a hex with alpha", 'style={{ color: "#465fff80" }}', "#465fff80"],
  // The exemption above is narrow on purpose: against a delimiter it is still
  // a colour, and letters or six digits are a colour wherever they sit.
  ["a decimal hex against a quote", 'style={{ color: "#125" }}', "#125"],
  ["a decimal hex in an array", 'const colours = ["#123"];', "#123"],
  // Widening for `(` must not reach a colour: these still have a quote in
  // front of the hex, which is what a colour is always written against.
  ["a decimal hex inside a call", 'setColour("#125");', "#125"],
  ["a six-digit hex after a space", "const css = `color: #001122`;", "#001122"],
  ["a short hex with a letter after a space", "const css = `color: #0f0`;", "#0f0"],
  ["an arbitrary size", '<div className="text-[10px]" />', "text-[10px]"],
  ["an arbitrary width", '<div className="max-w-[250px]" />', "max-w-[250px]"],
  ["a negative arbitrary value", '<div className="-tracking-[0.2px]" />', "-tracking-[0.2px]"],
  ["an arbitrary border", '<div className="border-[1.25px]" />', "border-[1.25px]"],
  ["an arbitrary opacity", '<div className="bg-white/[0.03]" />', "/[0.03]"],
  ["a colour function", '<div style={{ background: "rgb(1 2 3)" }} />', "rgb(…)"],
  ["oklch", '<div style={{ background: "oklch(0.7 0.1 200)" }} />', "oklch(…)"],
];

for (const [name, source, expected] of CAUGHT) {
  test(`catches ${name}`, () => {
    assert.deepEqual(found(source), [expected], `did not catch: ${source}`);
  });
}

/* ---- What it must not ------------------------------------------------- */

const ALLOWED: Array<[name: string, source: string]> = [
  // The distinction the whole rule turns on: brackets in a variant are a
  // selector, brackets in a utility are a value.
  ["a data variant", '<div className="data-[state=open]:bg-surface" />'],
  ["a group data variant", '<div className="group-data-[state=open]:rotate-180" />'],
  // A named group puts an identifier between the bracket and the colon, which
  // is the one place this rule mistook a selector for a value.
  [
    "a named group data variant",
    '<div className="group-data-[state=checked]/checkbox:bg-primary" />',
  ],
  ["a named peer variant", '<div className="peer-data-[state=on]/row:text-foreground" />'],
  ["a highlighted variant", '<div className="data-[highlighted]:bg-primary-subtle" />'],
  ["an aria variant", '<div className="aria-[current=page]:font-semibold" />'],
  ["a has variant", '<div className="has-[input:focus]:ring-2" />'],
  ["a supports variant", '<div className="supports-[backdrop-filter]:bg-surface/60" />'],
  ["an arbitrary selector", '<div className="[&_svg]:size-4" />'],
  ["a container query variant", '<div className="@[36rem]:grid-cols-2" />'],

  // Brackets that point outside the design system rather than around it.
  ["inheriting a radius", '<div className="rounded-[inherit]" />'],
  ["a library variable", '<div className="w-[var(--radix-select-trigger-width)]" />'],
  ["a safe-area inset", '<div className="pb-[env(safe-area-inset-bottom)]" />'],

  // Values that are on a scale, including the fractional steps this repo uses.
  ["a fractional scale step", '<div className="w-87.5 border-control py-1.125" />'],
  ["an opacity on the scale", '<div className="bg-white/3 ring-primary/10" />'],
  ["a v4 variable shorthand", '<div className="w-(--radix-popover-trigger-width)" />'],

  // Things that merely look like colours.
  ["a fragment link", '<Link href="#" />'],
  ["a named anchor", '<Link href="#pricing" />'],
  ["svg path data", '<path d="M11.6666 3.5L5.24992 9.91667L2.33325 7" />'],

  // Three digits, all decimal, after a space: this repo's issue references
  // reached three digits and started colliding with CSS's shortest hex.
  ["an issue reference in prose", 'summary: "The panel is inside the panel. #125",'],
  ["an issue reference mid-sentence", 'reason: "see #126 for the fix",'],
  ["a four-digit issue reference", 'reason: "tracked as #1204",'],
  // `(` is prose punctuation, not a delimiter a colour is written against:
  // nothing here puts a colour after one, and a colour function spells its
  // own name first. This is how the repo writes a reference most often.
  ["an issue reference in parentheses", 'reason: "the fix is elsewhere (#192).",'],
  ["a parenthesised reference at the end", 'summary: "held by tests instead (#192)",'],

  // A rule that reports its own explanation is a rule people delete the
  // explanation from. This one has happened.
  ["a hex inside a line comment", "// the old value was #465fff"],
  ["a hex inside a block comment", "/* was bg-[#fff] before the token */"],
];

for (const [name, source] of ALLOWED) {
  test(`allows ${name}`, () => {
    assert.deepEqual(found(source), [], `false positive on: ${source}`);
  });
}

/* ---- The escape hatch -------------------------------------------------- */

test("an escape covers the line it sits on", () => {
  const source = '<div className="text-[10px]" /> // design-system-escape: a reason long enough';
  assert.deepEqual(found(source), []);
});

test("an escape covers the next line of code, however far the reason wraps", () => {
  const source = [
    "// design-system-escape: a value only the popper knows at runtime, so no",
    "// token can hold it and no scale step is close enough.",
    '<div className="max-h-[min(22rem,var(--x))]" />',
  ].join("\n");
  assert.deepEqual(found(source), []);
});

test("an escape does not cover the rest of the file", () => {
  const source = [
    "// design-system-escape: this one is genuinely outside the system",
    '<div className="text-[10px]" />',
    '<div className="text-[11px]" />',
  ].join("\n");
  assert.deepEqual(found(source), ["text-[11px]"]);
});

test("an escape with no reason is reported rather than honoured", () => {
  const scan = scanForLiterals('<div className="text-[10px]" /> // design-system-escape:');
  assert.equal(scan.literals.length, 0, "the escape still silences the literal");
  assert.equal(scan.unexplained.length, 1, "but it is reported as unexplained");
});

test("reports the line a literal is on, not the line the file starts on", () => {
  const source = ["const a = 1;", "", '<div className="text-[10px]" />'].join("\n");
  assert.equal(scanForLiterals(source).literals[0].line, 3);
});
