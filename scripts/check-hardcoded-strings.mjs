#!/usr/bin/env node
/**
 * Fails on user-facing text written directly into a component.
 *
 * Every string a person reads comes from the message catalogues (see
 * .claude/skills/i18n/SKILL.md). A literal in JSX cannot be translated, so it
 * silently ships English into a Persian panel.
 *
 * `--root <dir>` points it somewhere other than `src`. This rule has been
 * wrong three times — twice crying wolf, once staying silent while an entire
 * English sidebar shipped — so it is the one that most needs fixtures of its
 * own. See tests/gates/scanners.test.ts.
 *
 * Scope note: nothing is excluded any more except files named `fixtures.ts`,
 * which hold sample data rather than copy. The UI-element showcase routes that
 * used to be exempt are gone — they were a second, worse copy of the catalogue
 * and not worth translating into two languages.
 *
 * `src/demo/dashboard/` is **not** excluded. It is the first screen anybody
 * opens, so an English dashboard makes the whole panel look untranslated
 * whatever the rest of the base does. Once translated it has to stay that way,
 * and a rule is the only thing that makes that true.
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";

const EXCLUDED = [
  // Any file named `fixtures.ts` is sample data, not copy.
  //
  // `i18n` is explicit that a fake name standing in for a server response is
  // data: translating it produces a fixture that has to be re-edited whenever
  // the sample changes, and a Persian panel showing a Persian "product name"
  // that the real backend will send in English teaches the wrong thing about
  // what the screen does.
  //
  // Nothing else is excluded. `src/demo/` used to be, on the grounds that a
  // fork deletes it — but a person clicking through the panel does not know
  // that, and an English showcase page in a Persian panel reads as an
  // unfinished panel.
  /(^|\/)fixtures\.ts$/,
];

// Text may be followed by `<` (another element) OR by `{` — a nested
// expression such as {" "} or {t(...)}. The first version only matched the
// `<` case and walked straight past "Don't have an account? {\"\"}".
//
// The `>` must not be the tail of an arrow. `=> Promise<Option[]>` is a return
// type, and reading it as element-text-then-element reported `Promise` as an
// untranslated string. Nothing in JSX puts text straight after `=>`.
// Up to 300 characters, not 80. A whole English paragraph sat on the blank
// page for three phases because it was longer than the cap — the rule was
// catching labels and letting prose through, which is backwards.
//
// The text may contain no `;` and no `=`. That is the fifth narrowing, and it
// is the *comparison* case rather than the arrow case:
//
//     const virtualise = events.length > VIRTUALISE_ABOVE;
//     const scroller = React.useRef<HTMLDivElement>(null);
//
// reads as `>` then text then `<`, and the rule reported `VIRTUALISE_ABOVE`.
// A greater-than followed later by a generic looks exactly like an element
// with text in it, and no amount of looking at the `>` alone can tell them
// apart. What can is the text between them: a statement terminator and an
// assignment are code, and a label a person reads is neither.
const CODE_BETWEEN = /[;=]/;
const JSX_TEXT = /(?<!=)(>)(\s*)([A-Z][^<>{}][^<>{}]{2,300}?)(\s*)([<{])/gs;
// Any attribute whose *name* says it carries words. `pageTitle` was not on
// the old four-item list, so every breadcrumb on every page passed.
// Case matters in the value (prose starts capitalised, a css class does not),
// so the name half spells both casings rather than reaching for the /i flag —
// which also lowercased the value guard and started reporting alt="user".
const PROP =
  /\b([a-zA-Z]*(?:[Pp]laceholder|[Tt]itle|[Aa]lt|[Ll]abel|[Tt]ext|[Mm]essage|[Hh]eading|[Cc]aption|[Hh]int|[Dd]esc|[Dd]escription|[Ss]ubtitle|[Ss]ummary)|aria-label)="([A-Z][^"]{2,300})"/g;

// The blind spot that let an entire English sidebar through three reviews.
//
// The two rules above only see text between JSX tags and text inside a
// double-quoted attribute. They cannot see `{ name: "Dashboard" }` in a nav
// array, `label: "Sign in"` in a config object, or a bare `{"Save"}` in an
// expression container — and those are exactly where a data-driven UI keeps
// the words a person reads.
//
// Keyed on the property name rather than on the value, because "Dashboard"
// and "flex items-center" are both capitalised strings and only one of them
// is a sentence. A property called `className` is never prose; one called
// `label` always is.
const READABLE_PROPS =
  "name|label|labelText|title|heading|caption|message|description|text|tooltip|placeholder|emptyText|alt|ariaLabel|confirmText|cancelText|submitText";
const OBJECT_PROP = new RegExp(`\\b(${READABLE_PROPS})\\s*:\\s*"([A-Za-z][^"]{1,80})"`, "g");

// `{"Save changes"}` — a string literal standing alone in an expression
// container is text on the screen, never a class name or an id.
const JSX_EXPRESSION_STRING = /\{\s*"([A-Z][^"]{2,80})"\s*\}/g;

// `{isDragActive ? "Drop Files Here" : "Drag & Drop Files Here"}` — two
// literals either side of a ternary are both text on the screen. The rule
// above only sees a literal standing alone, so a component that swaps its
// wording on a state walked straight past it.
//
// The delimiters are load-bearing, and were added after the fourth false
// positive: without them the rule matched *any* ternary of two capitalised
// strings anywhere in the file, and reported
// `const grow = rtl ? "ArrowLeft" : "ArrowRight"` — DOM key names in a resize
// handler, never rendered.
//
// Two things make this a rule about JSX rather than a rule about ternaries.
// The braces, because rendered text lives in an expression container; and the
// **absence of a semicolon** between the brace and the ternary, because that
// is what stops a match reaching back past whole statements to a function
// body's opening brace — which is exactly how the first attempt at this
// narrowing still reported the same handler. A JSX expression container has no
// statements in it.
//
// The cost is a ternary assigned to a variable and rendered elsewhere. Taken
// knowingly: this rule has been wrong four times, and one that cries wolf gets
// switched off.
const JSX_TERNARY_STRING =
  /\{[^{};]*\?\s*"([A-Z][^"]{2,120})"\s*:\s*"([A-Z][^"]{2,120})"[^{};]*\}/g;

/* ---- Parameter defaults ------------------------------------------------- */
//
// The blind spot. Every rule above reads either JSX or an object
// literal, and a React component's props are neither at the point where their
// defaults are written:
//
//     const YouTubeEmbed = ({ videoId, title = "YouTube video" }) => …
//
// Three of those had shipped — an iframe's accessible name, a textarea's
// placeholder and a US phone format — and none had ever failed a build. A
// default is the worst place for copy to hide, because the caller that does
// the right thing and the caller that forgets look identical at the call site.
//
// Found by walking the destructuring pattern rather than by matching a line,
// because the thing that makes `title = "…"` a default is where it sits.
// `title="…"` in JSX has no spaces around the `=` (Prettier formats this repo)
// and `title: "…"` in an object literal is the OBJECT_PROP rule's business.
//
// `.ts` is out of scope with the rest of the file: the components are `.tsx`,
// and the only string defaults in `.ts` are `format.ts`'s `"medium"`/`"long"`.

/**
 * Every `ident = "literal"` inside a destructured parameter list.
 *
 * Walks from each `({` to its matching `}`, skipping string literals so a
 * brace inside one cannot close the pattern early, and keeps the region only
 * when a `)` or a type annotation follows — which is what separates a
 * parameter list from a call taking an object.
 */
function paramDefaults(source) {
  const found = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== "(") continue;
    let open = i + 1;
    while (open < source.length && /\s/.test(source[open])) open++;
    if (source[open] !== "{") continue;

    let depth = 0;
    let end = open;
    for (; end < source.length; end++) {
      const c = source[end];
      if (c === '"' || c === "'" || c === "`") {
        for (end++; end < source.length && source[end] !== c; end++)
          if (source[end] === "\\") end++;
        continue;
      }
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) break;
    }
    if (depth !== 0) break;
    // `}` then `)` is `({ a }) =>`, `}` then `:` is `({ a }: Props) =>`, and
    // `}` then `,` is `forwardRef(function Field({ a }, ref) {` — the shape
    // the 45 `forwardRef` files in `src/components/ui/` are written in, and
    // the one a rule that only accepted `)` would have been silent about.
    if (!/^\s*[),:]/.test(source.slice(end + 1, end + 13))) continue;

    for (const m of source
      .slice(open, end + 1)
      .matchAll(/(?:^|[{,\s])([A-Za-z_$][\w$]*)\s*=\s*"([^"]*)"/g)) {
      found.push({ index: open + m.index, name: m[1], value: m[2] });
    }
    i = end;
  }
  return found;
}

// The last camel-case word of the parameter's name, so `emptyText` says words
// and `wordmarkClassName` does not. Matching the substring the way PROP does
// would have reported that one — its default is a class string — and would
// have read `context` as ending in "text".
const LANGUAGE_NAMES = new Set([
  "placeholder",
  "title",
  "alt",
  "label",
  "text",
  "message",
  "heading",
  "caption",
  "hint",
  "desc",
  "description",
  "subtitle",
  "summary",
  "tooltip",
]);
const lastWord = (name) =>
  (name.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g) ?? [name]).pop().toLowerCase();

// A url, a path, a token, a css declaration: not language whatever it is
// called. `style = "text-align: start"` is the shape this exists for.
const NOT_LANGUAGE = [/^(https?:|\/|#|@|\.|data:|mailto:)/, /^[a-z-]+\s*:\s*[^\s][^;]*;?$/];

/**
 * Does a default read as something a person is meant to read?
 *
 * Two words of letters is a phrase — "YouTube video", "Enter your message".
 * One word counts only when the parameter's own name says it carries words,
 * because a single capitalised token is where the enum values live and this
 * rule may not cry wolf. And a default that starts lowercase is a class
 * string or a token unless its name says otherwise; prose starts capitalised,
 * which is the same call the PROP rule already makes.
 *
 * `placeholder = "+1 (555) 000-0000"` is deliberately legal here. It is a
 * product decision rather than a sentence, it was removed by hand, and a
 * rule wide enough to catch it would report every format string in the repo.
 */
function readsAsLanguage(name, value) {
  if (NOT_LANGUAGE.some((re) => re.test(value))) return false;
  const saysWords = LANGUAGE_NAMES.has(lastWord(name));
  if (!saysWords && !/^[A-Z]/.test(value)) return false;
  const words = value.trim().split(/\s+/);
  const letterWords = words.filter((w) => /^[A-Za-z]{2,}[.,!?:;'"]?$/.test(w));
  if (letterWords.length >= 2) return true;
  return saysWords && words.length === 1 && letterWords.length === 1;
}

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];

const files = [];
for await (const f of glob(`${root}/**/*.tsx`)) files.push(f);

const offences = [];
for (const file of files) {
  if (EXCLUDED.some((re) => re.test(file))) continue;
  const raw = readFileSync(file, "utf8");
  // Blank comments before scanning, the way check-logical-properties already
  // does. A doc comment showing `toast({ title: "Published" })` is teaching the
  // rule, not breaking it, and a checker that reports its own examples is a
  // checker people start editing around.
  const source = raw
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length))
    // And the contents of a `<kbd>`, which is the one element whose text is
    // not language. `<kbd>Enter</kbd>` is the legend printed on a physical
    // key: it says Enter on a Persian keyboard too, and a translated one would
    // name a key that is not there. Same reasoning as the DOM key names the
    // ternary rule was narrowed for — a keystroke is an identifier that
    // happens to be spelled with letters.
    //
    // Scoped to `<kbd>` alone rather than to a list of words, so "Enter" in a
    // sentence is still an offence.
    //
    // `<Kbd>` is the same fact wearing a capital letter: the component exists
    // precisely because a chord is not language, and it renders `<kbd>`. A rule
    // that exempted the element and reported the component would have taught
    // people to stop using the component.
    .replace(/<[kK]bd\b[^>]*>([\s\S]*?)<\/[kK]bd>/g, (m) => m.replace(/[^\n]/g, " "));
  // Matched over the whole file, not line by line: JSX routinely puts the
  // opening `>` on one line and its text on the next, and a per-line scan walks
  // straight past every one of those.
  const lineAt = (index) => source.slice(0, index).split("\n").length;

  for (const m of source.matchAll(JSX_TEXT)) {
    const text = m[3].trim();
    if (/^(https?:|\/|@)/.test(text) || !/[A-Za-z]{2}/.test(text)) continue;
    if (CODE_BETWEEN.test(text)) continue;
    offences.push(`${file}:${lineAt(m.index)}  ${text}`);
  }
  for (const m of source.matchAll(PROP)) {
    offences.push(`${file}:${lineAt(m.index)}  ${m[1]}="${m[2]}"`);
  }
  for (const m of source.matchAll(OBJECT_PROP)) {
    const value = m[2];
    // A path, a url, a token, a lone identifier: not prose.
    if (/^(https?:|\/|#|@|[a-z0-9-]+$)/.test(value)) continue;
    offences.push(`${file}:${lineAt(m.index)}  ${m[1]}: "${value}"`);
  }
  for (const m of source.matchAll(JSX_EXPRESSION_STRING)) {
    offences.push(`${file}:${lineAt(m.index)}  {"${m[1]}"}`);
  }
  for (const { index, name, value } of paramDefaults(source)) {
    if (!readsAsLanguage(name, value)) continue;
    offences.push(`${file}:${lineAt(index)}  ${name} = "${value}"`);
  }
  for (const m of source.matchAll(JSX_TERNARY_STRING)) {
    // SVG path data is a ternary of two strings that both start with a capital
    // and contain letters — `"M10 6v5M10 13.6v.4"`. A real word is three
    // letters in a row; path data never has one.
    if (![m[1], m[2]].every((text) => /[A-Za-z]{3}/.test(text))) continue;
    offences.push(`${file}:${lineAt(m.index)}  ? "${m[1]}" : "${m[2]}"`);
  }
}

if (offences.length) {
  console.error(
    `\n${offences.length} hardcoded user-facing string(s).\n` +
      `Move them to messages/en.json and messages/fa.json and read them with\n` +
      `useTranslations(). See .claude/skills/i18n/SKILL.md.\n`,
  );
  offences.forEach((o) => console.error("  " + o));
  process.exit(1);
}
console.log(`no hardcoded user-facing strings across ${files.length} files.`);
