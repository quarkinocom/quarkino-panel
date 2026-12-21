/**
 * The three enforcement scanners, proved against fixtures.
 *
 * Until now each of these was proved by a person pasting a violation into a
 * real file, watching the build go red, and taking it out again. That works
 * once. It does not survive the next edit to the regex, which is how this repo
 * ended up with four gate defects — and how three of them came to be found by
 * accident rather than by a check.
 *
 * So each scanner is run twice here: against a file that violates every rule it
 * has, and against a file full of things that only look like violations. The
 * second run is the one that matters. Two of the four defects were false
 * positives, and a rule that cries wolf is a rule someone eventually argues
 * their way around.
 *
 * The assertions name the offences rather than only the exit code: a scanner
 * that fails for the wrong reason has still failed.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { repoRoot } from "../support/files.ts";

const BAD = "tests/fixtures/gates/bad";
const GOOD = "tests/fixtures/gates/good";

interface Run {
  exitCode: number;
  output: string;
}

function runScanner(script: string, root: string, extra: string[] = []): Run {
  try {
    const output = execFileSync(
      process.execPath,
      [resolve(repoRoot, "scripts", script), "--root", root, ...extra],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return { exitCode: 0, output };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      exitCode: failure.status ?? 1,
      output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`,
    };
  }
}

/** What each scanner must find in the bad fixture, and nothing less. */
const SCANNERS = [
  {
    script: "check-z-index.mjs",
    catches: ["z-99999"],
  },
  {
    script: "check-hardcoded-strings.mjs",
    catches: [
      "Analytics overview", // text between tags
      'title="Save changes"', // a prose-carrying attribute
      'name: "Dashboard"', // the object literal that hid an entire sidebar
      '{"Publish"}', // a bare string in an expression container
      "Drop Files Here", // wording that swaps on a state, inside JSX
      "Press Enter To Continue", // the kbd exemption is the element, not the word
      'title = "YouTube video"', // a prop default — the earlier blind spot
      'hint = "Optional"', // and its one-word case, legal only because `hint` says words
      'label = "Search results"', // the same default behind a forwardRef, where 45 files put theirs
    ],
  },
  {
    script: "check-logical-properties.mjs",
    // The last three are in a `.ts` module rather than a component. That file
    // was invisible here until the glob was widened, and it is the shape
    // `component-port` asks a ported component to produce — the direction half
    // split out where a test can hold it.
    catches: [
      "left-0",
      "ml-4",
      "pr-2",
      "text-right",
      "rounded-l-control",
      "-ml-px",
      "border-r",
      "JoinOffences.ts",
    ],
  },
  {
    script: "check-brand-palette.mjs",
    // An earlier issue made the accent *token* follow a fork's brand; these reach past it.
    // Measured in a browser first: on a teal-branded panel the sign-up link
    // still computed rgb(70, 95, 255).
    catches: ["bg-brand-500", "hover:bg-brand-600", "text-brand-500", "focus:ring-brand-500/10"],
  },
  {
    script: "check-api-boundary.mjs",
    // A component naming a backend's own response shape is one a fork that
    // uses another backend cannot take with it.
    catches: [
      "@/lib/api",
      "@/lib/api/adapters/quarkino",
      "@/lib/api/generated/quarkino-operations",
      "@/lib/api/shapes",
    ],
  },
];

for (const { script, catches } of SCANNERS) {
  test(`${script} fails on the bad fixture`, () => {
    const { exitCode, output } = runScanner(script, BAD);

    assert.equal(exitCode, 1, `${script} passed source it should have rejected:\n${output}`);
    for (const offence of catches) {
      assert.ok(
        output.includes(offence),
        `${script} exited 1 but never mentioned "${offence}".\n` +
          `A scanner that fails for the wrong reason has still failed.\n\n${output}`,
      );
    }
  });

  test(`${script} passes the good fixture`, () => {
    const { exitCode, output } = runScanner(script, GOOD);

    assert.equal(
      exitCode,
      0,
      `${script} reported source that is correct.\n\n${output}\n` +
        `Everything in ${GOOD} only looks like a violation — a message key, a\n` +
        `return type, a centring idiom, a doc comment. A rule that cries wolf\n` +
        `is a rule someone switches off.`,
    );
  });
}

test("the scanners are looking at the fixtures at all", () => {
  // A glob that matches nothing exits 0 and prints a cheerful summary, which
  // would make every "passes the good fixture" assertion above meaningless.
  const { output } = runScanner("check-logical-properties.mjs", GOOD);
  assert.match(output, /across 3 files/);
});

/* ---- The counts scanner, which needs a whole small tree ----------------- */

/**
 * `check-counts.mjs` gets its own fixture pair rather than sharing `bad/` and
 * `good/`, because what it reads is not a file but a *tree*: a catalogue index,
 * a components directory, a skills directory and a `CLAUDE.md` that makes
 * claims about all three. `counts-good/` and `counts-bad/` are two-entry
 * versions of this repository.
 *
 * The bad one carries all three failure modes at once, and the third is the one
 * worth having: a marker naming something the script does not count. That rule
 * caught its own author within a minute of existing — an example marker written
 * into `CLAUDE.md`'s prose to explain the convention was picked up as an
 * orphan, which is exactly what it would do to a marker somebody renamed in the
 * script and forgot in the document.
 *
 * `counts-good/CLAUDE.md` also carries an unmarked number — *"measured over all
 * 47 entries"* — because leaving history alone is half of what this scanner is
 * for, and a fixture that only proved the marked half would pass while the
 * scanner rewrote the record.
 */
const COUNTS_GOOD = "tests/fixtures/gates/counts-good";
const COUNTS_BAD = "tests/fixtures/gates/counts-bad";

test("check-counts.mjs passes a tree whose document agrees with it", () => {
  const { exitCode, output } = runScanner("check-counts.mjs", COUNTS_GOOD);
  assert.equal(exitCode, 0, output);
  assert.match(output, /agree with the tree/);
});

test("check-counts.mjs reports a stale figure, a broken marker and an orphan", () => {
  const { exitCode, output } = runScanner("check-counts.mjs", COUNTS_BAD);
  assert.equal(exitCode, 1, output);
  // Both numbers, so the fix does not need a second command to find out what to
  // write.
  assert.match(output, /catalog-entries: CLAUDE\.md says 94, the tree says 2/);
  assert.match(output, /<!--#skills--> in CLAUDE\.md has no figure/);
  assert.match(output, /not-a-thing: marked in CLAUDE.md but this script counts no such thing/);
});

test("check-counts.mjs reads the README too, and says which document is wrong", () => {
  /**
   * `README.md` is the second document, and the *more* exposed of the two: it
   * is the first file a fork's developer opens, so a wrong figure there is
   * wrong in the one place nobody has the context to doubt it. Naming the
   * document is the whole point — with two files, "the file says 94" is a
   * report somebody has to go and grep for.
   */
  const { exitCode, output } = runScanner("check-counts.mjs", COUNTS_BAD);
  assert.equal(exitCode, 1, output);
  assert.match(output, /ui-components: README\.md says 9, the tree says 2/);
});

test("check-counts.mjs accepts a marker satisfied in either document", () => {
  // Not in both. The two answer different questions and neither owes the other
  // a number — the good fixture marks `ui-components` in its README and
  // everything else in its CLAUDE.md.
  const { exitCode, output } = runScanner("check-counts.mjs", COUNTS_GOOD);
  assert.equal(exitCode, 0, output);
  // Three: the two documents and the fixture's one skill. The count is asserted
  // rather than the names, because the list grows with every skill added.
  assert.match(output, /across 3 document\(s\)/);
});

test("check-counts.mjs reports a path the documentation names and the tree does not have", () => {
  /**
   * The second rule, and the one a whole document can be wrong about silently.
   * `CLAUDE.md` said `scripts/check-calendar.mjs` *"round-trips 2,922 Jalali
   * days on every lint"* for two phases after phase 6 moved that round-trip
   * into a test — while a later section of the same file recorded the move.
   *
   * The good fixture names three paths that resolve, one of them without its
   * extension, because the prose names a module the way an import does and
   * excluding extensionless references would have made the rule blind to a
   * whole shape of dead path.
   */
  const { exitCode, output } = runScanner("check-counts.mjs", COUNTS_BAD);
  assert.equal(exitCode, 1, output);
  assert.match(
    output,
    /CLAUDE\.md names `scripts\/check-nothing\.mjs`, and the repository does not have it/,
  );
});

test("check-counts.mjs forgives a fork the paths the fork was told to delete", () => {
  /**
   * The half this rule shipped without, and it turned the `fork` CI job red on
   * its first run against `main`: a trial fork deletes `src/demo/` and the fork
   * tooling, and 27 sentences across `CLAUDE.md`, `README.md`, five skills and
   * `CHANGELOG.md` go on naming them — correctly, because the documentation
   * describes **the base**, which is what a fork inherits it to read.
   *
   * All three cases are asserted, because forgiving in fork mode is only safe
   * if it is narrow: the same tree passes as a fork, fails as a base, and a
   * fork still cannot let its own documentation rot.
   */
  const fork = mkdtempSync(join(tmpdir(), "counts-fork-"));
  try {
    cpSync(resolve(repoRoot, COUNTS_GOOD), fork, { recursive: true });
    writeFileSync(
      join(fork, "fork.manifest.json"),
      JSON.stringify({ delete: ["src/demo"], forkTooling: ["scripts/fork.sh"] }),
    );
    // The document names two paths the tree does not have, and a fork is right
    // not to have either.
    appendFileSync(
      join(fork, "CLAUDE.md"),
      "\n\nThe showcase lives in `src/demo/` and the fork script is `scripts/fork.sh`.\n",
    );

    const asBase = runScanner("check-counts.mjs", fork);
    assert.equal(asBase.exitCode, 1, "a base must have every path it names");
    assert.match(asBase.output, /names `src\/demo\/`/);

    writeFileSync(join(fork, ".base-version"), "0000000\n");
    const asFork = runScanner("check-counts.mjs", fork);
    assert.equal(asFork.exitCode, 0, asFork.output);

    // And the forgiveness stops at the manifest: a fork's own prose can still
    // name something nothing ever had.
    appendFileSync(join(fork, "CLAUDE.md"), "\nSee `src/nowhere/gone.ts`.\n");
    const rotted = runScanner("check-counts.mjs", fork);
    assert.equal(rotted.exitCode, 1, rotted.output);
    assert.match(rotted.output, /names `src\/nowhere\/gone\.ts`/);
  } finally {
    rmSync(fork, { recursive: true, force: true });
  }
});

test("check-counts.mjs leaves a number that is history alone", () => {
  // The whole distinction the scanner exists to draw: `47` in "measured over
  // all 47 entries" was right when it was measured, and rewriting it to 2 would
  // turn an accurate record into a false one.
  const { output } = runScanner("check-counts.mjs", COUNTS_GOOD);
  assert.doesNotMatch(output, /47/);
  const document = readFileSync(resolve(repoRoot, COUNTS_GOOD, "CLAUDE.md"), "utf8");
  assert.match(document, /measured over all 47 entries/i);
});

/* ---- The message scanner, which needs a messages file too -------------- */

/**
 * `check-messages.mjs` is proved the same way, with one extra fixture: the
 * messages it is checking against. It has to survive four shapes that each
 * produced a wrong answer while it was being written, and all four are in
 * `good/`:
 *
 * - `getTranslations` on the server, not just `useTranslations` in a
 *   component. Missing it reported four live namespaces as dead.
 * - A key built at runtime — `t(\`tone-${tone}\`)` — which resolves to a
 *   prefix rather than to nothing.
 * - A `t` handed to another function, which takes its keys out of the file
 *   entirely. The namespace is live and its keys are unknowable; the scanner
 *   says so rather than guessing either way.
 * - An aliased import. Nothing in `src/` aliases these today, which is exactly
 *   when a blind spot costs nothing to close.
 */
const MESSAGES = ["--messages", "tests/fixtures/gates/messages.json"];

test("check-messages.mjs fails on the bad fixture", () => {
  const { exitCode, output } = runScanner("check-messages.mjs", BAD, MESSAGES);

  assert.equal(exitCode, 1, `it passed messages nothing reads:\n${output}`);
  for (const dead of ["server-side", "built-at-runtime", "handed-along"]) {
    assert.ok(output.includes(`namespace "${dead}"`), `never named "${dead}":\n${output}`);
  }
  // And a key inside a namespace that *is* read — the finer half of the rule.
  assert.ok(output.includes('key "catalog.close"'), `no key-level finding:\n${output}`);
});

test("check-messages.mjs passes the good fixture", () => {
  const { exitCode, output } = runScanner("check-messages.mjs", GOOD, MESSAGES);

  assert.equal(
    exitCode,
    0,
    `it reported messages that are read.\n\n${output}\n` +
      `Every namespace in the fixture is reached, one of them only through\n` +
      `getTranslations, one only through a template prefix, one only by being\n` +
      `handed to another function. A rule that cries wolf is a rule someone\n` +
      `switches off.`,
  );
});

test("a namespace bound twice in one file is still checked key by key", () => {
  // The escape rule exists because the catalogue's `t` is created once and
  // handed to seventy-nine renderers, whose keys are spelled in files that
  // never called `useTranslations`. It was reading a *second declaration* of
  // the same binding as that same leak — so a component file with a card
  // inside it took its whole namespace out of the check, silently, and 29 of
  // 43 namespaces were in that state. The bad fixture binds `catalog` twice
  // and the dead key inside it must still be named.
  const { output } = runScanner("check-messages.mjs", BAD, MESSAGES);
  assert.ok(
    output.includes('key "catalog.close"'),
    `a second binding of the same name took the namespace out of the check:\n${output}`,
  );

  // And the other direction: the good fixture binds `catalog` twice too, and
  // the coverage line must not list it among what could not be followed.
  const good = runScanner("check-messages.mjs", GOOD, MESSAGES);
  const coverage = good.output.split("\n").find((line) => line.includes("cannot follow")) ?? "";
  assert.ok(coverage.length > 0, `no coverage line:\n${good.output}`);
  assert.ok(
    !coverage.includes("catalog"),
    `two bindings still made the namespace opaque:\n${coverage}`,
  );
});

test("check-messages.mjs says how much it could actually check", () => {
  // The coverage line is not decoration. Most namespaces here build or pass
  // their keys, so "clean" means less than it sounds like, and a gate that
  // hides that earns more trust than it has.
  const { output } = runScanner("check-messages.mjs", GOOD, MESSAGES);
  assert.match(output, /namespace\(s\) checked key by key/);
  assert.match(output, /handed-along/, "must name what it could not follow");
});

/**
 * `--prune`, which had shipped broken twice.
 *
 * It deletes what the scanner finds instead of reporting it, and it exists for
 * one caller: `scripts/fork.sh`. A fork deletes `src/demo/` and the showcase
 * routes, which orphans the copy they carried — 4 namespaces and 85 keys on
 * the trial fork — so without it a new fork's first `npm run lint` is red
 * through no fault of its own, and a gate that greets you red is a gate you
 * switch off.
 *
 * It was missing an import, twice: once written, once restored by a
 * `git reset --hard` that discarded the fix before it was committed. Both
 * times `npm run verify` was green, because nothing in it ran this path. A
 * code path with no test is a code path that ships broken and says nothing.
 */
test("check-messages.mjs --prune deletes what it reports, and nothing else", () => {
  const sandbox = mkdtempSync(join(tmpdir(), "prune-"));
  try {
    const messages = {
      // Read by the good fixture, through `useTranslations("catalog")`.
      catalog: { summary: "Summary", close: "Close", "right-click-here": "Right-click here" },
      "nobody-reads-this": { one: "One", two: "Two" },
    };
    const locales = ["en.json", "fa.json"].map((name) => join(sandbox, name));
    for (const path of locales) writeFileSync(path, JSON.stringify(messages, null, 2));

    const { exitCode, output } = runScanner("check-messages.mjs", GOOD, [
      "--messages",
      locales[0],
      "--locales",
      locales.join(","),
      "--prune",
    ]);

    assert.equal(exitCode, 0, output);
    assert.match(output, /pruned 1 namespace\(s\)/);

    // Both locales, because a key removed from one and left in the other is
    // what `tests/i18n/messages.test.ts` exists to catch.
    for (const path of locales) {
      const after = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
      assert.ok(!("nobody-reads-this" in after), `${path} kept the dead namespace`);
      assert.deepEqual(
        after.catalog,
        messages.catalog,
        `${path} lost a key that is read — pruning must delete only what it reported`,
      );
    }
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});

/**
 * The stripper, and the false negative that made it a walker.
 *
 * A file input's `accept` attribute contains a slash and a star. The first
 * stripper was two regular expressions and read that as the start of a block
 * comment, so everything from there to the next terminator disappeared —
 * including every `t(…)` call in between. The scanner then reported those keys
 * as dead, and `--prune` deletes what the scanner reports.
 *
 * That is the worst way for this gate to be wrong. A false positive costs an
 * argument; this one costs a string that was on screen. The good fixture
 * carries the attribute now, and this is the assertion that says why.
 */
test("check-messages.mjs reads past an accept attribute that looks like a comment", () => {
  const source = readFileSync(resolve(repoRoot, GOOD, "Allowed.tsx"), "utf8");
  assert.match(source, /accept="image\/\*"/, "the fixture must still carry the shape");

  const { exitCode, output } = runScanner("check-messages.mjs", GOOD, MESSAGES);
  assert.equal(exitCode, 0, output);
  // `tone-success` is read *after* the accept attributes in that file. If the
  // stripper swallows them, its namespace is the one that goes quiet.
  assert.doesNotMatch(output, /tone-success/, "a key read after the attribute was called dead");
  assert.match(output, /namespace\(s\) checked key by key/);
});

/**
 * `check-form-primitives.mjs` gets its own fixture pair rather than joining
 * `bad/` and `good/`, for a reason worth stating: **the shared `good/` fixture
 * renders raw `<input>`s on purpose.** `Allowed.tsx` has two file inputs whose
 * `accept="image/*"` once broke `check-messages`' comment stripper, and the
 * shared `bad/` has a `forwardRef` whose parameter default is what taught
 * `check-hardcoded-strings` to read defaults. Both are load-bearing for other
 * rules and both are exactly what this one refuses, so sharing the directory
 * would make one rule's fixture another rule's false positive.
 */
const FORM_PRIMITIVES_GOOD = "tests/fixtures/gates/form-primitives-good";
const FORM_PRIMITIVES_BAD = "tests/fixtures/gates/form-primitives-bad";

test("check-form-primitives.mjs passes a tree whose controls are all in components/ui", () => {
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_GOOD);

  assert.equal(exitCode, 0, output);
  assert.match(output, /form primitives clean/);
});

test("check-form-primitives.mjs reports a control defined anywhere else", () => {
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_BAD);

  assert.equal(exitCode, 1, `the scanner passed a stray primitive:\n${output}`);
  // All three elements, so the rule is not proved on `input` alone.
  assert.match(output, /StrayControl\.tsx:\d+\s+renders a raw <input>/);
  assert.match(output, /StrayPicker\.tsx:\d+\s+renders a raw <select>/);
  assert.match(output, /StrayPicker\.tsx:\d+\s+renders a raw <textarea>/);
  // And the one in the allowed directory is not among them. Scoped to the
  // offence lines, because the explanation underneath them names the directory
  // too — asserting against the whole output would pass for the wrong reason.
  const reported = output.split("\n").filter((line) => line.includes("renders a raw"));
  assert.equal(reported.length, 5, output);
  for (const line of reported) {
    assert.ok(!line.includes("components/ui"), `a gated primitive was reported: ${line}`);
  }
});

/**
 * The second rule in the same scanner.
 *
 * `FormField` mints the control's id and its `<label htmlFor>` names it, and a
 * control that writes its own `id` wins — `useFormField` is spread first — so
 * the label is left pointing at an element that no longer has that id and the
 * control has no accessible name. In one word, with no type error and no
 * console warning.
 */
test("check-form-primitives.mjs reports a control that writes its own id inside a FormField", () => {
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_BAD);

  assert.equal(exitCode, 1, `the scanner passed an unhooked label:\n${output}`);
  // Both, so the rule is not proved on a string literal alone: one is
  // `id="event-title"` and the other `id={"venue"}`.
  const reported = output.split("\n").filter((line) => line.includes("writes an id"));
  assert.equal(reported.length, 2, output);
  for (const line of reported) {
    assert.match(line, /UnhookedLabel\.tsx:\d+/, output);
  }
  // And it names the way out, which is the half a rule without an answer skips.
  assert.match(output, /controlId="event-title"/);
});

/**
 * Both rules report before either exits.
 *
 * The shared bad fixture holds offences against both, and a scanner that stops
 * at the first is one somebody runs twice — worse, the second rule's output was
 * invisible for as long as the first had anything to say, which is how a rule
 * gets added and never seen again.
 */
test("check-form-primitives.mjs reports its two rules in one run", () => {
  const { output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_BAD);

  assert.match(output, /renders a raw </);
  assert.match(output, /writes an id inside a <FormField>/);
});

/**
 * `controlId` on the field is the supported way to have a known id, and the
 * rule must not report it — the region it reads starts after the `<FormField>`
 * tag's own `>`.
 */
test("check-form-primitives.mjs accepts a known id declared on the field", () => {
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /KnownFieldId/);
});

test("check-form-primitives.mjs does not read a control out of a comment", () => {
  // A rule that flags its own explanation is a rule people delete the
  // explanation from — `check-hardcoded-strings` learned this once already.
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /ComposedControl/);
});

test("check-form-primitives.mjs sees a tag whose attributes are on the next line", () => {
  // The correction, and the one shape the rule shipped blind to. Its boundary
  // consumed the character after the element name and it ran line by line, so
  // `<input` at the end of a line — the way anybody writes a tag with more
  // than two attributes — matched nothing. It reported 332 files clean while
  // `src/demo/form-elements/PhoneInput.tsx` held a raw `<select>` and a raw
  // `<input>` written exactly that way, and `/form-elements` carried two
  // unlabelled dialling-code fields.
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_BAD);

  assert.equal(exitCode, 1, output);
  assert.match(output, /SpreadControl\.tsx:\d+\s+renders a raw <input>/);

  // The fixture has to *stay* the shape it is testing. Prettier folds a short
  // tag onto one line, and a fixture folded back into the shape the rule could
  // always see would pass this test while proving nothing.
  const fixture = readFileSync(`${FORM_PRIMITIVES_BAD}/SpreadControl.tsx`, "utf8");
  assert.match(fixture, /<input\n/, "the tag must open at the end of a line");
});

test("check-form-primitives.mjs excuses a hidden mechanism that says why", () => {
  // The one case the rule is wrong about: an `aria-hidden`, untabbable element
  // driven by a real control beside it is a mechanism, not a primitive.
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /HiddenMechanism/);
});

test("check-form-primitives.mjs refuses an excuse that gives no reason", () => {
  // The marker on its own would turn the rule off one file at a time, which is
  // how a suppression list gets widened until it reports nothing.
  const { exitCode, output } = runScanner("check-form-primitives.mjs", FORM_PRIMITIVES_BAD);

  assert.equal(exitCode, 1, output);
  assert.match(output, /EmptyExcuse\.tsx:\d+.*gives no real reason/);
});

/**
 * `check-radius.mjs` gets its own fixture pair for the same reason
 * `check-form-primitives.mjs` does, one step further: the shared `bad/` fixture
 * holds a `rounded-l-control` on purpose, because it is what proves
 * `check-logical-properties` still reads a physical direction. That single
 * class is a violation of *both* rules, and a fixture that two rules disagree
 * about is a fixture one of them eventually gets loosened over.
 *
 * The CSS half is not a courtesy either. Two of the three defects an earlier issue was
 * opened for live in `globals.css` — three radii written on the *spacing*
 * scale, and a `.rounded` class Tailwind emits as a literal `.25rem` — and no
 * scanner in this repository had ever opened that file.
 */
const RADIUS_GOOD = "tests/fixtures/gates/radius-good";
const RADIUS_BAD = "tests/fixtures/gates/radius-bad";

test("check-radius.mjs passes a tree whose corners are all roles", () => {
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_GOOD);

  assert.equal(exitCode, 0, output);
  assert.match(output, /corners clean/);
});

test("check-radius.mjs reports every retired step of Tailwind's own scale", () => {
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_BAD);

  assert.equal(exitCode, 1, `the scanner passed a retired corner:\n${output}`);
  // Named individually rather than counted, so a rule that stops seeing one
  // tier fails rather than reporting a smaller number nobody reads.
  assert.match(output, /Retired\.tsx:\d+\s+rounded-2xl/);
  assert.match(output, /Retired\.tsx:\d+\s+rounded-md/);
  assert.match(output, /Retired\.tsx:\d+\s+rounded-3xl/);
  // A side variant, because the roles carry fifteen prefixes and a rule proved
  // on the bare form is a rule proved on one of sixteen shapes.
  assert.match(output, /Retired\.tsx:\d+\s+rounded-t-lg/);
  // And an arbitrary value, which is the shape that reads as deliberate and
  // re-brands with nothing.
  assert.match(output, /Retired\.tsx:\d+\s+rounded-\[10px\]/);
});

test("check-radius.mjs says what is specifically wrong with the bare utility", () => {
  // `rounded` is the sharpest of the six, and the only one whose fix is not
  // obvious from its name: every other retired class *was* a token and is now
  // simply gone, so it emits nothing and the corner goes square where somebody
  // can see it. The bare one compiles to a literal `.25rem` whatever the scale
  // says, so it looks right on the page and follows a fork's re-brand nowhere.
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_BAD);

  assert.equal(exitCode, 1, output);
  assert.match(output, /Retired\.tsx:\d+\s+rounded\s+\(the bare utility is a literal/);
});

test("check-radius.mjs reads CSS, where two of the three defects were", () => {
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_BAD);

  assert.equal(exitCode, 1, output);
  // The spacing scale, which is what `globals.css` actually held: a radius
  // written in `--spacing()` moves when the *padding* rhythm is re-tuned, and
  // moves not at all when the corner language is.
  assert.match(output, /retired\.css:\d+\s+border-radius: --spacing\(2\.5\)/);
  assert.match(output, /retired\.css:\d+\s+border-radius: 6px/);
});

test("check-radius.mjs does not report a role reached through a property", () => {
  // `--readout-radius: var(--radius-surface)` is a name for a role, not a
  // second scale, and a rule that cannot follow one indirection is a rule that
  // reports `globals.css`'s own readout block on its first run. It did.
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /readout/);
});

test("check-radius.mjs does not report a corner that is a measurement", () => {
  // Half a trigger's height is a circle, and a circle is not on any scale.
  // Nor is `rounded-full`, `rounded-none` or `rounded-[inherit]` — the last is
  // a corner deferring to the box it is clipped by, which is the one arbitrary
  // value that cannot be written as a role.
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /blob|inherit|full|none/);
});

test("check-radius.mjs refuses a circle on a control that gives no reason", () => {
  // The one the blanket exemption hid. `rounded-full` was allowed everywhere on
  // the grounds that "a circle is a fact about a glyph's size", and nobody
  // counted: it covered 6,071 of the panel's 17,488 corners, and 1,568 of those
  // were buttons — four of them in the header, beside buttons `AppHeader` was
  // already drawing at 6px.
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_BAD);

  assert.equal(exitCode, 1, output);
  assert.match(output, /Retired\.tsx:\d+\s+rounded-full\s+\(a circle needs a reason in PILLS/);
});

/**
 * The exemption list is the part that rots, so it is held to
 * `a11y-suppressions`' rule: a record nothing uses fails the build.
 *
 * The script is copied to a temporary directory with one entry edited, which is
 * the only way to test a list that is source rather than data. It imports
 * nothing local, and it resolves the list against the *working directory*, so a
 * copy run from the repository root reads exactly what the real one reads —
 * proved by the passing case below, which changes nothing at all.
 */
function runPatchedRadius(
  edit: (source: string) => string,
  root: string,
  expectEdit = true,
  /**
   * Where the scanner *runs*, which is not where it looks. `--root` moves the
   * walk; the working directory is how it tells a base from a fork, the same
   * `.base-version` switch `check-fork-boundary.mjs` reads. Pass an absolute
   * `root` when passing this, because the default fixtures are relative.
   */
  cwd: string = repoRoot,
): Run {
  const dir = mkdtempSync(join(tmpdir(), "radius-"));
  const script = join(dir, "check-radius.mjs");
  const original = readFileSync(resolve(repoRoot, "scripts/check-radius.mjs"), "utf8");
  const patched = edit(original);
  // An edit that matches nothing produces a clean run and a green test, which
  // is the whole failure this file exists to prevent — and it happened once,
  // the first time a reason in `PILLS` was reworded.
  assert.equal(
    patched !== original,
    expectEdit,
    expectEdit
      ? "the patch matched nothing in check-radius.mjs"
      : "the control patch changed something",
  );
  writeFileSync(script, patched);
  try {
    try {
      const output = execFileSync(process.execPath, [script, "--root", root], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { exitCode: 0, output };
    } catch (error) {
      const failure = error as { status?: number; stdout?: string; stderr?: string };
      return {
        exitCode: failure.status ?? 1,
        output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`,
      };
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("the patched copy agrees with the real scanner when nothing is patched", () => {
  // Without this the three tests below could all be passing on a broken copy.
  const { exitCode, output } = runPatchedRadius((source) => source, RADIUS_GOOD, false);

  assert.equal(exitCode, 0, output);
  assert.match(output, /corners clean/);
});

test("check-radius.mjs reports an exemption nothing uses", () => {
  // Which is how it found its own on the first run: `skeleton.tsx` names a
  // circle only in a doc comment, and comments are stripped before anything is
  // concluded — so the entry was covering nothing and was the line the next
  // person would have copied to get one.
  const { exitCode, output } = runPatchedRadius(
    (source) =>
      source.replace(
        "const PILLS = {",
        `const PILLS = {\n  "${RADIUS_GOOD}/corners.css": "a reason long enough to be a real one",`,
      ),
    RADIUS_GOOD,
  );

  assert.equal(exitCode, 1, `an unused exemption passed:\n${output}`);
  assert.match(output, /corners\.css\s+an exemption nothing uses/);
});

test("check-radius.mjs reports an exemption for a file that is gone", (t) => {
  // A base-mode rule: in this repository (a fork, `.base-version` present) a
  // missing exempted file is a deletion, which the next test covers.
  if (existsSync(join(repoRoot, ".base-version"))) return t.skip("base-mode rule");
  const { exitCode, output } = runPatchedRadius(
    (source) =>
      source.replace(
        "const PILLS = {",
        `const PILLS = {\n  "src/components/ui/a-file-that-was-renamed.tsx": "a reason long enough to be real",`,
      ),
    RADIUS_GOOD,
  );

  assert.equal(exitCode, 1, output);
  assert.match(output, /a-file-that-was-renamed\.tsx\s+an exemption for a file that is gone/);
});

test("check-radius.mjs refuses an exemption that gives no reason", () => {
  // The empty string would otherwise turn the rule off one file at a time,
  // which is exactly how `check-form-primitives`' escape had to be written.
  const { exitCode, output } = runPatchedRadius(
    (source) => source.replace(/("src\/components\/ui\/avatar\.tsx":\s*)"[^"]*"/, '$1"circle"'),
    RADIUS_GOOD,
  );

  assert.equal(exitCode, 1, output);
  assert.match(output, /avatar\.tsx\s+an exemption with no real reason/);
});

test("check-radius.mjs does not read a corner out of a comment or a variable", () => {
  // Three false positives from the first version, all in one fixture: a
  // sentence naming `rounded-lg` in the prose that explains the rule, a
  // `const rounded = Math.round(…)`, and `${rounded}` interpolated as a value.
  // A rule that reports its own explanation is a rule somebody deletes the
  // explanation from; a rule that reports a local is one somebody renames the
  // local to appease.
  const { exitCode, output } = runScanner("check-radius.mjs", RADIUS_GOOD);

  assert.equal(exitCode, 0, output);
  assert.doesNotMatch(output, /Corners/);
});

/**
 * The half a fork needed, and the only way it could have been found.
 *
 * `PILLS` names `src/demo/dashboard/DemographicCard.tsx`, and a fork deletes
 * `src/demo/` wholesale — so a fresh fork's very first `npm run lint` was red
 * for an exemption it did not write, about a file the procedure had just told
 * it to delete. `panel-foundation` states the property that breaks in as many
 * words: *a fork's first lint is green and its first build works*. A gate that
 * greets a new fork red is a gate that gets switched off.
 *
 * Every check in this scanner passes in the base, and until then the base was
 * the only repository that existed. It took running `scripts/fork.sh` for real.
 *
 * Both directions, because a rule that stopped reporting a stale list in the
 * base would be worse than the red lint it replaced.
 */
test("an exemption for a deleted file fails in the base", (t) => {
  // A base-mode rule: in this repository (a fork, `.base-version` present) a
  // missing exempted file is a deletion, which the next test covers.
  if (existsSync(join(repoRoot, ".base-version"))) return t.skip("base-mode rule");
  const { exitCode, output } = runPatchedRadius(
    (source) =>
      source.replace(
        "const PILLS = {",
        `const PILLS = {\n  "src/nowhere/Gone.tsx": "a reason long enough to be a real one",`,
      ),
    resolve(repoRoot, RADIUS_GOOD),
  );

  assert.equal(exitCode, 1, `a stale exemption passed in the base:\n${output}`);
  assert.match(output, /Gone\.tsx\s+an exemption for a file that is gone/);
});

test("the same exemption is a deletion in a fork, not an offence", () => {
  // A directory shaped like a fork: it has `.base-version`, and it can still
  // resolve the fixture's own exemptions, which `PILLS` names relative to the
  // working directory. Without the link the fixture's legitimate circle would
  // go unexcused and the test would fail for a reason that is not the rule.
  const fork = mkdtempSync(join(tmpdir(), "radius-fork-"));
  writeFileSync(join(fork, ".base-version"), "0000000\n");
  symlinkSync(resolve(repoRoot, "tests"), join(fork, "tests"), "dir");
  try {
    const { exitCode, output } = runPatchedRadius(
      (source) =>
        source.replace(
          "const PILLS = {",
          `const PILLS = {\n  "src/nowhere/Gone.tsx": "a reason long enough to be a real one",`,
        ),
      // Through the link, so the fixture sits *under* the fork's working
      // directory: the scanner keys `PILLS` on a path relative to the cwd, and
      // an absolute path into the real repository would key on nothing.
      join(fork, RADIUS_GOOD),
      true,
      fork,
    );

    assert.equal(exitCode, 0, `a fork's lint was red for a file it deleted:\n${output}`);
    assert.doesNotMatch(output, /Gone\.tsx/);
  } finally {
    rmSync(fork, { recursive: true, force: true });
  }
});

/**
 * `check-css.mjs` reads the stylesheet as CSS, and gets its own fixture
 * pair because its input is `.css` — the shared pair holds components, and a
 * stylesheet dropped into it would be one more file three other scanners walk.
 */
const CSS_BAD = "tests/fixtures/gates/css-bad";
const CSS_GOOD = "tests/fixtures/gates/css-good";

test("check-css.mjs reports each of its five rules", () => {
  const { exitCode, output } = runScanner("check-css.mjs", CSS_BAD);
  assert.equal(exitCode, 1, output);
  for (const offence of [
    "colr — not a CSS property",
    "padding: 1px 2px 3px 4px 5px — not a valid value",
    "color: bluu — not a valid value",
    "var(--text-theme-lg) — declared by nothing",
    "color !important — say why",
    ".twice — the same selector as line",
  ]) {
    assert.ok(output.includes(offence), `never mentioned "${offence}"\n\n${output}`);
  }
  // Six offences and no more: the comment heading `.twice` must not excuse
  // the unreasoned `!important` three rules below it.
  assert.match(output, /has 6 problem\(s\)/);
});

test("check-css.mjs passes what only looks like a violation", () => {
  // A reasoned override and a run of them under one comment, the same
  // selector in two scopes, a Tailwind default, a Radix runtime property, one
  // a component writes by name, and values the lexer is not asked to judge.
  const { exitCode, output } = runScanner("check-css.mjs", CSS_GOOD);
  assert.equal(exitCode, 0, output);
  assert.match(output, /stylesheets clean: 1 file/);
});

/**
 * `check-assets.mjs` reads a whole tree rather than `src/`, because the
 * reference to an asset can be in a stylesheet, a message, an e2e spec or the
 * generated catalogue — so its fixture pair is two trees of their own.
 */
const ASSETS_GOOD = "tests/fixtures/gates/assets-good";
const ASSETS_BAD = "tests/fixtures/gates/assets-bad";

test("check-assets.mjs passes a tree whose every file is named — by a literal, a template or a url()", () => {
  const { exitCode, output } = runScanner("check-assets.mjs", ASSETS_GOOD);
  assert.equal(exitCode, 0, output);
  assert.match(
    output,
    /4 file\(s\) in public\/, 4 named by something \(2 of them through a template\)/,
  );
});

test("check-assets.mjs reports what only looks named: a directory, and a template that builds any path", () => {
  const { exitCode, output } = runScanner("check-assets.mjs", ASSETS_BAD);
  assert.equal(exitCode, 1, output);
  assert.match(output, /public\/images\/people\/stale\.jpg/);
  assert.match(output, /public\/images\/error\/500\.svg/);
  assert.doesNotMatch(output, /face-01/);
  assert.match(output, /not followed: "\/images\/error\/" names a directory/);
});

test("check-assets.mjs --prune deletes what it reports, and the directory it emptied", () => {
  const sandbox = mkdtempSync(join(tmpdir(), "assets-"));
  try {
    cpSync(resolve(repoRoot, ASSETS_BAD), sandbox, { recursive: true });
    const { exitCode, output } = runScanner("check-assets.mjs", sandbox, ["--prune"]);
    assert.equal(exitCode, 0, output);
    assert.match(output, /pruned 2 file\(s\)/);
    assert.ok(existsSync(join(sandbox, "public/images/people/face-01.jpg")));
    assert.ok(!existsSync(join(sandbox, "public/images/people/stale.jpg")));
    assert.ok(!existsSync(join(sandbox, "public/images/error")), "an emptied directory is removed");
    assert.equal(runScanner("check-assets.mjs", sandbox).exitCode, 0);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});

/**
 * `check-primitive-boundary.mjs` reads a `components/ui/` directory, so
 * its pair is two trees of its own.
 */
const PRIMITIVES_GOOD = "tests/fixtures/gates/primitives-good";
const PRIMITIVES_BAD = "tests/fixtures/gates/primitives-bad";

test("check-primitive-boundary.mjs passes a primitive that imports a package, primitives, lib and hooks", () => {
  const { exitCode, output } = runScanner("check-primitive-boundary.mjs", PRIMITIVES_GOOD);
  assert.equal(exitCode, 0, output);
});

test("check-primitive-boundary.mjs reports every way out of the layer, a lazy one included", () => {
  const { exitCode, output } = runScanner("check-primitive-boundary.mjs", PRIMITIVES_BAD);
  assert.equal(exitCode, 1, output);
  for (const specifier of [
    "@/components/common/PortalRoot",
    "@/i18n/config",
    "../../config/navigation",
    "@/layout/AppHeader",
  ]) {
    assert.match(output, new RegExp(`imports ${specifier.replace(/[./]/g, "\\$&")}`), specifier);
  }
  assert.match(output, /^4 import\(s\)/m);
});
