#!/usr/bin/env node
/**
 * One corner language, and only eight words in it.
 *
 * The override surface promises that changing `--radius-*` changes every corner
 * in the panel. Measured, that promise was false in three places at
 * once: the bare `rounded` utility compiles to a **literal** `.25rem` where
 * every other radius utility resolves through the scale; three rules in
 * `globals.css` took a radius from the *spacing* scale; and nothing anywhere
 * said which of seven sizes a new component should reach for.
 *
 * The scale is roles now — `mark`, `item`, `chip`, `control`, `panel`,
 * `surface`, `dialog`, `sheet` — and `--radius-*: initial` removes Tailwind's own. That last part is what makes
 * this rule load-bearing rather than tidy: a leftover `rounded-lg` is no longer
 * a wrong corner, it is a class that emits **nothing**, and an element with no
 * radius at all looks like a design decision. It is `py-1.125` again, which
 * passed every gate and rendered nothing because Tailwind's spacing scale takes
 * quarter steps.
 *
 * So the rule is an allow-list rather than a deny-list. A deny-list has to
 * predict the next name somebody invents; an allow-list only has to know the
 * ones that exist.
 *
 * Three things are deliberately allowed:
 *
 *  - **`rounded-full` and `rounded-none`.** Neither is on the scale. A circle
 *    is a fact about a glyph's size and a square corner is the absence of one,
 *    and a fork softening the panel's corners must not turn an avatar into a
 *    squircle.
 *  - **`calc()` over a token**, for the two places a radius is derived rather
 *    than chosen — the readout's morph is half its own trigger.
 *  - **`0`**, which is not a radius.
 *
 * **It reads string literals, not source text.** `const rounded = Math.round(x)`
 * is not a corner, and neither is the word in a sentence — the first version
 * reported four of those and nothing else, which is a rule people switch off.
 * In a `.css` file the equivalent is an `@apply` directive plus the
 * `border-radius` declarations themselves.
 *
 * `--root <dir>` points it at fixtures, the way the other scanners work.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

/** The roles, plus the two shapes that are not corners. */
const ROLES = ["mark", "item", "chip", "control", "panel", "surface", "dialog", "sheet"];
const OFF_SCALE = ["full", "none"];

/**
 * Where a circle is allowed to be a circle, and why.
 *
 * `rounded-full` began as a one-line exemption — *"a circle or a capsule by
 * intent"* — and an exemption nobody audits is a second corner language. It
 * covered **6,071 of the panel's 17,488 corners**, and when they were finally
 * classified, **1,568 of them were buttons**: the header drew four circles
 * beside the `rounded-control` buttons `AppHeader` writes itself, so one row
 * was speaking two languages and the owner could see it.
 *
 * The test is what the round shape **means**. Round is the identity of an
 * avatar, a radio, a switch, a slider thumb, a rail whose fill meets its ends,
 * and a dot whose whole content is its roundness. Round was merely the default
 * on an icon button, a step marker, an icon halo, a chip and a badge — and
 * every one of those now takes a role.
 *
 * So the exemption is a list, file by file, with a reason each, on
 * `a11y-suppressions`' terms: **an entry nothing uses fails the build**, and so
 * does one naming a file the repository does not have. That is what stops the
 * list growing back into the blanket it replaced.
 */
const PILLS = {
  "src/components/ui/avatar.tsx":
    "a person's portrait, which the design draws as a circle, and the presence dot on it",
  "src/components/ui/radio-group.tsx": "a radio that is not round is a checkbox",
  "src/components/ui/switch.tsx": "the capsule track and its thumb are the switch",
  "src/components/ui/slider.tsx": "the track's ends and the thumb",
  "src/components/ui/progress.tsx": "a rail whose fill has to meet its ends",
  "src/components/ui/gauge.tsx": "a rail whose fill has to meet its ends",
  "src/components/ui/summary-strip.tsx": "a rail whose fill has to meet its ends",
  "src/components/ui/password-input.tsx": "the strength bars, which are rails",
  "src/components/ui/stepper.tsx": "the progress bars between markers, which are rails",
  "src/components/ui/scroll-area.tsx": "a scrollbar thumb",
  "src/components/common/RouteProgress.tsx":
    "the sweep's leading end, which is a rail — and the one this rule found by\n     itself, because a grep for `rounded-full` never sees `rounded-e-full`",
  "src/components/ui/sheet.tsx": "the grab handle, which is a bar",
  "src/lib/pages/counts.tsx": "the dot that carries a figure's tone, beside its words",
  "src/screens/helpdesk/useAgentPresence.tsx":
    "the dot that carries whether the operator is online, beside the word",
  "src/screens/helpdesk/QueueFigures.tsx": "the dot that carries a queue's tone, beside its words",
  "src/screens/helpdesk/hand-over-dialogs.tsx": "the dot beside the words that say who is online",
  "src/components/ui/select.tsx": "the tone dot beside an option",
  "src/components/ui/breadcrumb.tsx": "the separator dot",
  "src/components/ui/save-bar.tsx": "the dot beside the words that say a change is not saved",
  "src/components/ui/notification-centre.tsx":
    "the count bubble on the bell — a marker on an icon rather than a chip\n     beside a button, so it is a circle at one digit and a capsule at two",
  "src/components/ui/notification-panel.tsx": "the unread dot on a row",
  "src/layout/nav-parts.tsx":
    "the count bubble on a glyph and the rail's dot, the same marker the bell carries",
  "src/components/header/UserDropdown.tsx": "the button is the avatar, so its focus ring is round",
  "src/components/ui/audit-timeline.tsx": "the timeline dot, and the skeleton of an avatar",
  "src/screens/dashboard/widget-kinds.tsx":
    "the tone dot beside a status, and the rail of a count by status whose fill meets its ends",
  "src/components/ui/carousel.tsx": "the position dots",
  "src/components/ui/pagination.tsx": "the underline marking the current page",
  "src/components/ui/one-time-code-input.tsx": "the blinking caret",
  "src/components/ui/toggle-group.tsx":
    "the `pill` variant, which is the caller asking for a capsule by name",
  "src/demo/dashboard/DemographicCard.tsx": "a rail whose fill has to meet its ends",
  "src/demo/inbox/InboxScreen.tsx":
    "the unread dot beside a request, whose whole content is its roundness",
  // The fixture pair, which has to exercise both directions of this rule.
  "tests/fixtures/gates/radius-good/Corners.tsx": "the fixture's own circle",
};

/**
 * Every `rounded-*` utility, however it is prefixed.
 *
 * A variant chain (`sm:`, `hover:`, `first:`, `group-hover:`, `dark:`) sits in
 * front and a side or corner (`t-`, `s-`, `ss-`) sits between the word and the
 * value, so both have to be skipped over to reach the name being checked.
 * Physical sides — `rounded-l-*`, `rounded-r-*` — are `check-logical-properties`'
 * business and are not re-reported here; a file with one fails that rule first.
 */
const UTILITY =
  /(?<![\w-])rounded(?:-(?:t|b|s|e|l|r|ss|se|es|ee|tl|tr|bl|br))?(?:-([a-z0-9.[\]/%-]+))?(?![\w-])/g;

/** A `border-radius` declaration in CSS, and what it is set to. */
const DECLARATION = /border-radius:\s*([^;]+);/g;

/**
 * `rounded-[inherit]` is the one arbitrary value that is *more* faithful than a
 * token: it means "whatever the box I am clipping has", which is whichever role
 * the parent chose. `ScrollArea`'s viewport is the caller's corner, not one of
 * its own.
 */
const ALLOWED = new Set([...ROLES, ...OFF_SCALE, "[inherit]"]);

/** Which declared pills a scan actually saw, so an unused one can be named. */
const pillsUsed = new Set();

/** Every string and template literal in a module, which is where a class lives. */
const LITERALS = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
/** What a stylesheet has instead: the utility lists inside `@apply`. */
const APPLIES = /@apply\s[^;]*;/g;

const stripComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (match, lead) => lead + " ".repeat(match.length - lead.length));

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (/\.(tsx?|css)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const lineOf = (source, index) => source.slice(0, index).split("\n").length;

const base = resolve(root);
const files = walk(base);
const offences = [];

for (const file of files) {
  const relative = file
    .slice(base.length + 1)
    .split("\\")
    .join("/");
  // The allow-list is keyed from the repository root so it reads the same
  // whether this is the real scan or a fixture run.
  const repoPath = resolve(file)
    .slice(resolve(".").length + 1)
    .split("\\")
    .join("/");
  const source = stripComments(readFileSync(file, "utf8"));

  for (const region of source.matchAll(file.endsWith(".css") ? APPLIES : LITERALS)) {
    for (const match of region[0].matchAll(UTILITY)) {
      const at = region.index + match.index;
      // A name this rule cannot read because it is built at runtime —
      // `rounded-${side}-${role}` in `cn.ts`, which `class-merge.test.ts` holds.
      if ("${".includes(region[0][match.index + match[0].length] ?? "")) continue;
      // And the mirror image: `${rounded}` in a template literal is a *value*
      // being interpolated, not a class. `formatBytes` has one, and a rule that
      // reports it is a rule somebody renames the variable to appease.
      if (region[0].slice(Math.max(0, match.index - 2), match.index) === "${") continue;
      const name = match[1];
      // A bare `rounded` names no role *and* is the one utility that compiles
      // to a literal, so it is reported as itself rather than as an unknown
      // name.
      if (name === undefined) {
        offences.push({ file: relative, line: lineOf(source, at), found: "rounded", bare: true });
        continue;
      }
      // A physical side is the direction rule's finding, not this one's.
      if (/^rounded-[lr]-/.test(match[0])) continue;
      if (name === "full") {
        // A circle is allowed where the file says why. Keyed on the file
        // rather than the line because the reason is about the component,
        // and a per-line marker is a marker somebody pastes.
        if (PILLS[repoPath] === undefined) {
          offences.push({ file: relative, line: lineOf(source, at), found: match[0], pill: true });
        } else {
          pillsUsed.add(repoPath);
        }
        continue;
      }
      if (ALLOWED.has(name)) continue;
      offences.push({ file: relative, line: lineOf(source, at), found: match[0] });
    }
  }

  if (!file.endsWith(".css")) continue;

  /**
   * A custom property may stand in for a role, and one does: the readout's
   * morph animates between two corners, so it names `--readout-radius`, which
   * resolves to a role a line away. Resolving the indirection here rather than
   * banning it is the difference between a rule about values and a rule about
   * spelling.
   */
  const declared = new Map(
    [...source.matchAll(/(--[a-z][a-z0-9-]*):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
  const resolvesToRole = (value, depth = 0) => {
    if (depth > 4) return false;
    const names = [...value.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]);
    if (names.length === 0) return false;
    return names.every((name) => {
      const role = /^--radius-([a-z-]+)$/.exec(name);
      if (role) return ROLES.includes(role[1]);
      const next = declared.get(name);
      return next === undefined ? false : resolvesToRole(next, depth + 1);
    });
  };

  for (const match of source.matchAll(DECLARATION)) {
    const value = match[1].trim();
    if (value === "0" || value === "0px") continue;
    if (resolvesToRole(value)) continue;
    // A corner derived from a *measurement* rather than from the corner scale:
    // half the readout's trigger is a circle, which is a fact about the glyph's
    // size and would not follow a change to the corner language anyway.
    if (/^calc\(.*var\(--[a-z0-9-]+\).*\)$/.test(value)) continue;
    offences.push({
      file: relative,
      line: lineOf(source, match.index),
      found: `border-radius: ${value}`,
      css: true,
    });
  }
}

/**
 * The half that stops the list growing back.
 *
 * An entry nothing uses is an exemption for a circle somebody already removed,
 * and it is the line the next person copies when they want one. An entry naming
 * a file the repository does not have is the same failure a rename away. Both
 * are how `a11y-suppressions` has always been kept honest.
 *
 * The *unused* check runs only over what this scan walked — pointed at a
 * fixture it cannot know whether `src/components/ui/avatar.tsx` still draws a
 * circle — but the *exists* check runs over the whole list every time, because
 * a deleted file is a fact no root can disagree about.
 *
 * **Except in a fork, where a missing file is the procedure working.** A fork
 * deletes `src/demo/` wholesale, and one entry here names a file inside it, so
 * a fresh fork's very first `npm run lint` was red for an exemption it did not
 * write about a file it was told to delete. `panel-foundation` states the
 * property this breaks in as many words — *a fork's first lint is green* — and
 * a gate that greets a new fork red is a gate that gets switched off.
 *
 * Found by forking, which is the only way it could have been: every check here
 * passes in the base, and the base is the only repository that existed.
 *
 * `.base-version` is the same fork-mode switch `check-fork-boundary.mjs` reads,
 * and the semantics are exactly the ones that file already argues: in the base
 * the manifest is a plan and an unused exemption is a defect; in a fork it is a
 * record and a missing file is a deletion somebody made on purpose. The
 * *unused* and *no real reason* checks are untouched — they still run in a
 * fork, for every file a fork still has.
 */
// From the repository root, the way `npm run lint` invokes every scanner —
// `--root` points the *walk* at a fixture and never moves the repository.
const forked = existsSync(".base-version");
const walked = new Set(files.map((f) => resolve(f)));
for (const [path, reason] of Object.entries(PILLS)) {
  if (!existsSync(path)) {
    if (forked) continue;
    offences.push({
      file: path,
      line: 0,
      found: "an exemption for a file that is gone",
      stale: true,
    });
    continue;
  }
  if (!reason || reason.trim().length < 12) {
    offences.push({ file: path, line: 0, found: "an exemption with no real reason", stale: true });
    continue;
  }
  if (walked.has(resolve(path)) && !pillsUsed.has(path)) {
    offences.push({ file: path, line: 0, found: "an exemption nothing uses", stale: true });
  }
}

if (offences.length > 0) {
  console.error(`${offences.length} corner(s) outside the roles\n`);
  for (const { file, line, found, bare, css, pill, stale } of offences) {
    const why = bare
      ? "  (the bare utility is a literal .25rem, not a token)"
      : css
        ? "  (a radius must resolve through a --radius-* role)"
        : pill
          ? "  (a circle needs a reason in PILLS in this script)"
          : "";
    console.error(stale ? `  ${file}  ${found}` : `  ${file}:${line}  ${found}${why}`);
  }
  console.error(
    `\nThe panel has eight corner roles and Tailwind's own scale is removed, so a\n` +
      `retired name is not a wrong corner — it is a class that emits nothing.\n\n` +
      `  rounded-mark     an inline mark inside text, a checkbox\n` +
      `  rounded-item     a row or a small control inside something\n` +
      `  rounded-chip     a badge, a status chip, a tag\n` +
      `  rounded-control  a control that stands on its own\n` +
      `  rounded-panel    a box that holds controls\n` +
      `  rounded-surface  a card, a popover, a page-level box\n` +
      `  rounded-dialog   a modal, a confirmation, the palette\n` +
      `  rounded-sheet    the open edge of a sheet\n\n` +
      `rounded-none is off the scale unconditionally — it is the absence of a\n` +
      `corner. rounded-full is off it only where the file says why, because the\n` +
      `blanket version covered 6,071 corners and 1,568 of them were buttons.\n\n` +
      `Round is the identity of an avatar, a radio, a switch, a slider thumb, a\n` +
      `rail whose fill meets its ends, and a dot. Round was only ever the default\n` +
      `on an icon button, a step marker, an icon halo, a chip and a badge — those\n` +
      `take a role. If yours is the first kind, add the file to PILLS with a\n` +
      `sentence saying which.`,
  );
  process.exit(1);
}

console.log(`corners clean: ${files.length} files checked, ${ROLES.length} roles and nothing else`);
