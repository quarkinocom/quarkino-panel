#!/usr/bin/env node
/**
 * One home for form controls, so the catalogue gate can see all of them.
 *
 * `src/components/form/` was a second set of form primitives — `Label`,
 * `InputField`, `Checkbox`, `Radio`, `TextArea`, `FileInput` — one directory
 * outside the one every rule in this repository reads. `catalog.mjs --check`
 * requires an entry for a file in `src/components/ui/`; these were not in it,
 * so they needed none, appeared on no catalogue page, were in no visual
 * baseline and were swept by no axe run. They shipped raw palette that could
 * not re-theme, a `success` prop that had already been removed from the current
 * `Input`, and no `id` at all — which is why `Label`'s `htmlFor` could never be
 * satisfied and twenty-two form fields across four screens had no accessible
 * name.
 *
 * Deleting the directory fixes today. This is what stops tomorrow: **a
 * component that renders a raw form element belongs in `src/components/ui/`,
 * where the catalogue can require an entry for it.**
 *
 * The rule is about the *element*, not about a name or a folder. A file called
 * `MyInput.tsx` in a feature directory is invisible to a name rule; a file that
 * writes `<input>` is a form primitive whatever it is called. Measured across
 * the tree when this was written: **13 files render one, 10 of them already in
 * `src/components/ui/`**, and the three that were not are what this issue
 * removed — two of them a second `DropZone` and a second `Input`, which is the
 * duplication the rule exists to prevent rather than a coincidence.
 *
 * What it deliberately does not do: a component that *composes* `Input` or
 * `Checkbox` is fine anywhere, because it inherits the gated one. Only the
 * file that reaches for the platform element itself is a primitive.
 *
 * ## The escape, and why there is one
 *
 * A raw element that is **not a control** is the one case the rule is wrong
 * about, and there is exactly one in the tree: `MediaField`'s file input is
 * `aria-hidden` with `tabIndex={-1}`, driven by a `Button` beside it, and
 * exists because a browser will not open a file picker from anything else.
 * Moving it into `src/components/ui/` would put a thing with no appearance in
 * a catalogue of appearances.
 *
 * So `form-primitive-escape: <reason>` in a comment on the line before the tag
 * excuses it, and the reason must be a real sentence — the shape
 * `design-system-escape:` already uses, with its own marker so that a grep for
 * one convention cannot return the other's. It is checked before comments are
 * stripped, which is the only order that can work.
 *
 * ## The second rule, which is the same claim one level up
 *
 * `schema-forms` says a field is never assembled by hand: `FormField` generates
 * the ids and associates the label, *"so a call site cannot forget an
 * association it never writes."* The call site cannot forget it. It can
 * **overwrite** it, in one word.
 *
 * `useFormField` hands the control an `id` and every control spreads
 * `{...props}` after it, so a caller's `id` wins — and the `<label htmlFor>`
 * goes on naming the generated one, pointing at an element that no longer has
 * it. The control has no accessible name, and nothing says so: no type error,
 * no console warning, and axe only finds it if something sweeps that page.
 *
 * Found while `/calendar`'s event form was rebuilt onto `FormField`.
 * The rebuild was correct in every other respect and three fields still had no
 * name, because the ids were left in place from the markup being replaced —
 * which is how every port from hand-written markup will do it again.
 *
 * **The supported way to have a known id is `<FormField controlId>`**, one
 * place, and the label follows it there. This rule is what makes the other way
 * unavailable rather than merely discouraged. It is here rather than in an
 * eleventh scanner because it is the same subject and this walk is already
 * paid for: a control assembled by hand, found by what the source writes rather
 * than by what anything is called.
 *
 * The sweep at the time it was written found **81 `<FormField>` elements and
 * zero offences**, `/calendar`'s three having been deleted in `1ac8010`. A rule
 * over a clean tree is the cheapest one there is, and the only kind that can
 * still be true tomorrow.
 *
 * `--root <dir>` points it at fixtures, the way the other scanners work.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

/** The one directory a form primitive may live in. */
const PRIMITIVES = "components/ui/";

/**
 * A raw form element **opening a JSX tag**, rather than the word in prose.
 *
 * Anchored to `<` followed by the name and then anything that is not a
 * continuation of it, so `<inputs>` is not a match, `</input>` is not (the `<`
 * is followed by a slash) and `ComponentPropsWithoutRef<"input">` is not (by a
 * quote). Comments are stripped first for the reason `check-hardcoded-strings`
 * strips them: a rule that flags its own explanation is a rule people delete
 * the explanation from.
 *
 * **The boundary is a lookahead, and it was `(\s|\/|>)` — consuming a
 * character that a multi-line tag does not have.** The rule ran line by line,
 * so `<input` at the end of a line, with its attributes on the lines below, had
 * nothing after it to match: the most ordinary way to write a JSX element with
 * more than two attributes was the one shape this rule could not see. It
 * reported *332 files checked, all clean* while `src/demo/form-elements/`
 * held a second `PhoneInput` with a raw `<select>` and a raw `<input>`, both
 * written exactly that way — found by a route sweep reporting two
 * unlabelled dialling-code fields on `/form-elements` a day after this scanner
 * declared the tree clean.
 *
 * It is matched against the whole file now rather than against a line, which
 * is the other half of the same mistake: an anchor that needs the next
 * character must be allowed to look at the next *line*.
 */
const RAW_ELEMENT = /<(input|select|textarea)(?![\w-])/g;

/**
 * The written excuse, and how far above the tag it may sit.
 *
 * Five lines rather than one: a reason worth writing does not fit on one, and
 * a JSX comment closes on a line of its own — so requiring the
 * marker on the line immediately above would only ever accept an excuse too
 * short to be one.
 */
const ESCAPE = "form-primitive-escape:";
const ESCAPE_LINES = 5;

const stripComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (match, lead) => lead + " ".repeat(match.length - lead.length));

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

/**
 * An `id` attribute written **inside** a `<FormField>`.
 *
 * Positional rather than parsed, the technique `check-messages.mjs` uses for a
 * key it cannot execute and `primary-nav.test.ts` uses for a config it cannot
 * import: the region between a `<FormField` tag's own `>` and the matching
 * `</FormField>` is the control, and an `id=` in it is an id on the control.
 *
 * Two boundaries matter and both were got wrong first. The region starts after
 * the **opening tag ends**, so `<FormField controlId={…}>` — the supported way
 * — is outside it; and a `<FormField` with no closing tag is skipped rather
 * than read to the end of the file, because a self-closing one has no control
 * in it to be wrong about.
 */
const FIELD_OPEN = "<FormField";
const FIELD_CLOSE = "</FormField>";
const ID_ATTRIBUTE = /\bid=[{"']/g;

/** Every `id=` inside a `<FormField>` in one file, as line numbers. */
function idsInsideFormField(source) {
  const found = [];
  let at = 0;
  while (true) {
    const open = source.indexOf(FIELD_OPEN, at);
    if (open === -1) return found;
    const close = source.indexOf(FIELD_CLOSE, open);
    if (close === -1) return found;
    at = close + FIELD_CLOSE.length;
    // Past the element's own props: `controlId` is the answer, not an offence.
    const tagEnd = source.indexOf(">", open);
    if (tagEnd === -1 || tagEnd > close) continue;
    const body = source.slice(tagEnd + 1, close);
    for (const match of body.matchAll(ID_ATTRIBUTE)) {
      found.push(source.slice(0, tagEnd + 1 + match.index).split("\n").length);
    }
  }
}

const base = resolve(root);
const files = walk(base);
const offences = [];
const unhooked = [];

for (const file of files) {
  const relative = file
    .slice(base.length + 1)
    .split("\\")
    .join("/");
  if (relative.startsWith(PRIMITIVES)) continue;

  const raw = readFileSync(file, "utf8");
  const rawLines = raw.split("\n");
  const source = stripComments(raw);
  for (const match of source.matchAll(RAW_ELEMENT)) {
    // The line the tag opens on, counted from the text before it — cheaper
    // than tracking offsets per line and correct for a tag that spans several.
    const line = source.slice(0, match.index).split("\n").length;
    // The excuse sits just above, in the original text: stripping comments
    // first would delete the thing being looked for.
    const above = rawLines.slice(Math.max(0, line - 1 - ESCAPE_LINES), line - 1).join("\n");
    const marker = above.lastIndexOf(ESCAPE);
    const reason = marker === -1 ? "" : above.slice(marker + ESCAPE.length).replace(/[*/{}]/g, " ");
    if (reason.trim().length >= 30) continue;
    offences.push({ file: relative, line, element: match[1], excuse: marker !== -1 });
  }

  // Comments stripped for the reason the rule above strips them: a paragraph
  // explaining this rule must not be reported by it.
  for (const line of idsInsideFormField(source)) unhooked.push({ file: relative, line });
}

let failed = false;

if (offences.length > 0) {
  console.error(`${offences.length} form primitive(s) outside src/${PRIMITIVES}\n`);
  for (const { file, line, element, excuse } of offences) {
    console.error(
      `  ${file}:${line}  renders a raw <${element}>` +
        (excuse ? "  (its form-primitive-escape: gives no real reason)" : ""),
    );
  }
  console.error(
    `\nA component that reaches for the platform's own form element is a form\n` +
      `primitive, and a primitive outside src/${PRIMITIVES} is one the catalogue\n` +
      `cannot require an entry for — no page, no axe sweep, no visual baseline.\n` +
      `That is how src/components/form/ shipped six ungated controls.\n\n` +
      `Compose Input, Textarea, NativeSelect, Checkbox or RadioGroup instead, or\n` +
      `move the component into src/${PRIMITIVES} and give it a catalogue entry.`,
  );
  failed = true;
}

if (unhooked.length > 0) {
  console.error(`${unhooked.length} control(s) inside a FormField carrying their own id\n`);
  for (const { file, line } of unhooked) {
    console.error(`  ${file}:${line}  writes an id inside a <FormField>`);
  }
  console.error(
    `\nFormField generates the control's id and its <label htmlFor> names it.\n` +
      `A control that writes its own id wins — \`useFormField\` is spread first —\n` +
      `and the label is then pointing at an element that no longer has that id,\n` +
      `so the control has no accessible name at all. Nothing else reports it:\n` +
      `/calendar's event form was rebuilt correctly and lost three names this way.\n\n` +
      `If the id is genuinely needed — an aria-controls elsewhere, a deep link, a\n` +
      `third-party script — put it on the field instead:\n\n` +
      `    <FormField label={…} controlId="event-title">\n` +
      `      <Input … />\n` +
      `    </FormField>\n\n` +
      `and the label follows it there.`,
  );
  failed = true;
}

if (failed) process.exit(1);

console.log(
  `form primitives clean: ${files.length} files checked, all raw controls in src/${PRIMITIVES},` +
    ` no control inside a FormField writing its own id`,
);
