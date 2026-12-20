#!/usr/bin/env node
/**
 * Fails on message keys nothing reads.
 *
 * Eight scratch routes were replaced by the catalogue and their copy
 * stayed behind, so `messages/*.json` carries namespaces a translator reads
 * past and a fork inherits and re-translates. Deleting them once fixes today;
 * this fixes it afterwards.
 *
 * **The scanner is the deliverable, not the deletion.** The count was wrong
 * three times by hand. Three namespaces in the issue title; eleven from a scan
 * for `useTranslations("ns")`; and four of those eleven turned out to be live,
 * because this repo also calls `getTranslations`, twenty-six times. A number
 * arrived at by grep is a number that is wrong by however much the grep missed.
 *
 * ## The false positives it has to avoid
 *
 * `check-hardcoded-strings` was rewritten twice because it cried wolf, and a
 * gate people argue with is a gate that gets switched off. Three things here
 * would each have produced a wrong answer:
 *
 * 1. **Two call forms.** `useTranslations("ns")` in a client component and
 *    `getTranslations` on the server — the second in two shapes of its own,
 *    positional and `{ namespace }`.
 * 2. **Keys built at runtime.** `` t(`tone-${tone}`) `` and
 *    `` t(`step-${index}`) `` are both real here. A template resolves to its
 *    prefix and everything under that prefix counts as read.
 * 3. **A key that is not a literal at all** — `t(key)`, where `key` came from
 *    somewhere else. Nothing can be concluded about that namespace's keys, so
 *    the scanner says so and checks none of them rather than guessing.
 *
 * `--root` and `--messages` point it elsewhere, which is what lets
 * `tests/gates/` run it against a fixture that violates every rule and one
 * that only looks like it does.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { glob } from "node:fs/promises";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "src" : process.argv[rootFlag + 1];
const messagesFlag = process.argv.indexOf("--messages");
const messagesPath = messagesFlag === -1 ? "messages/en.json" : process.argv[messagesFlag + 1];

/**
 * `--prune` deletes what it finds, from every locale, instead of reporting it.
 *
 * This exists for one caller: `scripts/fork.sh`. A fork deletes `src/demo/`
 * and the showcase routes, which orphans the copy they carried — 4 namespaces
 * and 85 keys, measured on the trial fork — so a new fork's very first
 * `npm run lint` would be red through no fault of its own. A gate that greets
 * you red is a gate you switch off.
 *
 * It prunes from the same computation that reports, so the two cannot disagree
 * about what is dead. It will not touch a key it could not follow.
 */
const prune = process.argv.includes("--prune");
const localesFlag = process.argv.indexOf("--locales");
const localePaths =
  localesFlag === -1
    ? ["messages/en.json", "messages/fa.json"]
    : process.argv[localesFlag + 1].split(",");

/* ---- Every key the messages actually declare -------------------------- */

/** Flattens the tree to dotted paths, which is how next-intl addresses them. */
function flatten(node, prefix = "") {
  const keys = [];
  for (const [name, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${name}` : name;
    if (value && typeof value === "object" && !Array.isArray(value))
      keys.push(...flatten(value, path));
    else keys.push(path);
  }
  return keys;
}

const messages = JSON.parse(readFileSync(messagesPath, "utf8"));
const declared = flatten(messages);

/* ---- Every namespace and key the source reads ------------------------- */

/**
 * `const t = useTranslations("ns")`, and the server form beside it.
 *
 * The binding name is captured so a file holding two of them keeps its keys
 * apart — `const t = …("a")` and `const tc = …("b")` in one component is not
 * hypothetical here.
 */
/**
 * What `useTranslations` and `getTranslations` are called *in this file*.
 *
 * Matching the exported names would be a false negative waiting to happen:
 * `import { useTranslations as intlNamespace }` reads perfectly well and would
 * have made every namespace it reaches look dead. Nothing in `src/` aliases
 * them today, which is exactly when a blind spot is cheap to close.
 */
function importedAs(source) {
  const names = new Set();
  const imports = /import\s*\{([^}]*)\}\s*from\s*["']next-intl(?:\/server)?["']/g;
  let match;
  while ((match = imports.exec(source)) !== null) {
    for (const clause of match[1].split(",")) {
      const parts = clause.trim().split(/\s+as\s+/);
      const exported = parts[0].trim();
      if (exported === "useTranslations" || exported === "getTranslations") {
        names.add((parts[1] ?? exported).trim());
      }
    }
  }
  return [...names];
}

const escapeName = (name) => name.replace(/[$]/g, "\\$");

/**
 * Comments, gone before anything is concluded from the file.
 *
 * A regular expression cannot tell prose from code, and this repo has the
 * scars: `check-hardcoded-strings` once failed the build on the example inside
 * its own doc comment. Here the cost was subtler — a comment saying "a \`t\` handed
 * to another function" looked like the binding escaping, and quietly stopped
 * every key in that namespace from being checked.
 *
 * The second version was worse than the first, because it was wrong in the
 * direction that *deletes* things. A file input's accept attribute — an image
 * MIME type with a wildcard after the slash — **opens a block comment**, and
 * everything from there to the next comment terminator vanished, a whole block
 * of t() calls with it. The scanner then called "editor.video" dead while the
 * toolbar was reading it twice, and --prune would have removed a string that
 * was on screen.
 *
 * (Written without the offending characters, because the first draft of this
 * paragraph contained them and terminated its own comment.)
 *
 * So this walks the source rather than matching it: one pass, tracking whether
 * it is inside a string, and only a `/` seen in code can start a comment.
 * Thirty lines instead of two, and the two-line version was a false negative
 * in a gate whose entire job is deciding what to delete.
 */
function withoutComments(source) {
  let out = "";
  let at = 0;
  const n = source.length;

  while (at < n) {
    const char = source[at];
    const next = source[at + 1];

    // A string, copied through verbatim — escapes included — so nothing
    // inside it can look like syntax. This is the whole point of the rewrite.
    if (char === '"' || char === "'" || char === "`") {
      const quote = char;
      out += char;
      at++;
      while (at < n) {
        if (source[at] === "\\") {
          out += source[at] + (source[at + 1] ?? "");
          at += 2;
          continue;
        }
        out += source[at];
        if (source[at] === quote) {
          at++;
          break;
        }
        at++;
      }
      continue;
    }

    if (char === "/" && next === "*") {
      at += 2;
      // Newlines are kept, so a line number stays a line number.
      while (at < n && !(source[at] === "*" && source[at + 1] === "/")) {
        if (source[at] === "\n") out += "\n";
        at++;
      }
      at += 2;
      continue;
    }

    if (char === "/" && next === "/") {
      while (at < n && source[at] !== "\n") at++;
      continue;
    }

    out += char;
    at++;
  }
  return out;
}

/**
 * `const t = useTranslations("ns")`, and the server form beside it.
 *
 * The binding name is captured so a file holding two of them keeps its keys
 * apart — `const t = …("a")` and `const tc = …("b")` in one component is not
 * hypothetical here.
 */
function bindingPatterns(callers) {
  const called = callers.map(escapeName).join("|");
  return [
    // const t = useTranslations("ns")  ·  = await getTranslations("ns")
    new RegExp(
      `(?:const|let)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*(?:await\\s+)?(?:${called})\\(\\s*["'\`]([^"'\`]+)["'\`]\\s*\\)`,
      "g",
    ),
    // const t = await getTranslations({ locale, namespace: "ns" })
    new RegExp(
      `(?:const|let)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*(?:await\\s+)?(?:${called})\\(\\s*\\{[^}]*namespace:\\s*["'\`]([^"'\`]+)["'\`][^}]*\\}\\s*\\)`,
      "g",
    ),
  ];
}

/** A namespace named anywhere, even without a binding this can follow. */
function loosePattern(callers) {
  return new RegExp(
    `(?:${callers.map(escapeName).join("|")})\\(\\s*(?:\\{[^}]*namespace:\\s*)?["'\`]([^"'\`]+)["'\`]`,
    "g",
  );
}

const namespaces = new Set();
/** Exact `namespace.key` paths. */
const usedKeys = new Set();
/** `namespace.prefix` from a template literal — everything under it counts. */
const usedPrefixes = new Set();
/** Namespaces whose keys are built, or read, somewhere this cannot follow. */
const opaque = new Set();

const files = [];
for await (const file of glob(`${root}/**/*.{ts,tsx}`)) files.push(file);

for (const file of files) {
  const source = withoutComments(readFileSync(file, "utf8"));
  const callers = importedAs(source);
  if (callers.length === 0) continue;

  /** Where a binding was declared, so a loose match inside one is not "inline". */
  const bound = [];

  // Collected before anything is concluded, because the escape scan below has
  // to be able to tell one declaration of `t` from another.
  const declarations = [];
  for (const pattern of bindingPatterns(callers)) {
    pattern.lastIndex = 0;
    let found;
    while ((found = pattern.exec(source)) !== null) {
      declarations.push([escapeName(found[1]), found.index, found.index + found[0].length]);
    }
  }

  for (const pattern of bindingPatterns(callers)) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(source)) !== null) {
      const [whole, binding, namespace] = match;
      namespaces.add(namespace);
      bound.push([match.index, match.index + whole.length]);

      // Every call on that binding: `t(…)`, `t.rich(…)`, `t.has(…)`,
      // `t.markup(…)`. The argument decides what can be concluded.
      const name = escapeName(binding);
      const calls = new RegExp(`\\b${name}(?:\\.(?:rich|has|markup|raw))?\\(\\s*([^,)]*)`, "g");
      let call;
      while ((call = calls.exec(source)) !== null) {
        const argument = call[1].trim();
        const literal = /^["']([^"']+)["']$/.exec(argument);
        if (literal) {
          usedKeys.add(`${namespace}.${literal[1]}`);
          continue;
        }
        const template = /^`([^`$]*)\$\{/.exec(argument);
        if (template) {
          // A prefix of nothing — t(`${key}`) — says nothing about any key.
          if (template[1] === "") opaque.add(namespace);
          else usedPrefixes.add(`${namespace}.${template[1]}`);
          continue;
        }
        const plainTemplate = /^`([^`$]*)`$/.exec(argument);
        if (plainTemplate) {
          usedKeys.add(`${namespace}.${plainTemplate[1]}`);
          continue;
        }
        // A variable, a call, a conditional. Nothing follows from it.
        if (argument !== "") opaque.add(namespace);
      }

      // The binding escaping is the case that matters most here. The
      // catalogue's `t` is created once in CatalogEntryView.tsx and *passed* to
      // seventy-nine renderers, so every key it reads is spelled in files that
      // never called `useTranslations`. Following that would mean following
      // values across modules; declaring those keys unknowable costs a handful
      // of unchecked keys and is the difference between a gate people trust
      // and one they argue their way around.
      const escapes = new RegExp(`\\b${name}\\b(?!\\s*[(.])`, "g");
      let escape;
      while ((escape = escapes.exec(source)) !== null) {
        // A declaration of the same binding is not an escape — its own, or a
        // second one further down the file. Before this the rule skipped only
        // the current match, so a file that called `useTranslations` twice
        // read its own second `const t =` as the binding leaking somewhere
        // unfollowable and declared the whole namespace unknowable. That is
        // the normal shape of a component file with a card inside it, and it
        // is why 29 of 43 namespaces were opaque.
        const inDeclaration = declarations.some(
          ([declared, from, to]) => declared === name && escape.index >= from && escape.index < to,
        );
        if (inDeclaration) continue;
        opaque.add(namespace);
        break;
      }
    }
  }

  // A namespace named without being bound to something followable — used
  // inline, or destructured. It is live, and its keys cannot be checked.
  const looseNamespace = loosePattern(callers);
  let loose;
  while ((loose = looseNamespace.exec(source)) !== null) {
    namespaces.add(loose[1]);
    if (!bound.some(([from, to]) => loose.index >= from && loose.index < to)) {
      opaque.add(loose[1]);
    }
  }
}

/* ---- What is dead ------------------------------------------------------ */

const topLevel = Object.keys(messages);
const liveNamespace = (name) =>
  [...namespaces].some(
    (used) => used === name || used.startsWith(`${name}.`) || name.startsWith(`${used}.`),
  );

const deadNamespaces = topLevel.filter((name) => !liveNamespace(name));

const deadKeys = declared.filter((key) => {
  if (deadNamespaces.some((name) => key === name || key.startsWith(`${name}.`))) return false;
  if (usedKeys.has(key)) return false;
  if ([...usedPrefixes].some((prefix) => key.startsWith(prefix))) return false;
  // Its namespace builds keys somewhere this cannot follow, so nothing about
  // this key is known. Not reported — a wrong deletion here is a missing
  // string in production, where a missed one is a line in a JSON file.
  if ([...opaque].some((name) => key.startsWith(`${name}.`))) return false;
  // A namespace bound deeper than the top level: `useTranslations("a.b")`
  // makes `a.b.c` addressable as `c`, which the call scan already recorded.
  return true;
});

/* ---- Report ------------------------------------------------------------ */

/**
 * Said out loud every run, because the protection here is real but partial and
 * a gate that hides its own coverage invites more trust than it has earned —
 * the same reason `generate-api-types.mjs` prints how much of each spec it
 * could type.
 */
const unfollowable = topLevel.filter((name) =>
  [...opaque].some((each) => each === name || each.startsWith(`${name}.`)),
);
const coverage =
  `${topLevel.length - deadNamespaces.length - unfollowable.length} namespace(s) checked key by ` +
  `key; ${unfollowable.length} build or pass their keys somewhere this cannot follow ` +
  `(${unfollowable.join(", ") || "none"}), so only their existence is checked.`;

if (prune && (deadNamespaces.length > 0 || deadKeys.length > 0)) {
  const drop = (node, path) => {
    const [head, ...rest] = path;
    if (!(head in node)) return;
    if (rest.length === 0) {
      delete node[head];
      return;
    }
    drop(node[head], rest);
    // An object emptied by the deletion is dead too, and leaving it behind
    // means the next run reports a namespace that holds nothing.
    if (Object.keys(node[head]).length === 0) delete node[head];
  };

  for (const file of localePaths) {
    const locale = JSON.parse(readFileSync(file, "utf8"));
    for (const name of deadNamespaces) delete locale[name];
    for (const key of deadKeys) drop(locale, key.split("."));
    writeFileSync(file, `${JSON.stringify(locale, null, 2)}\n`);
  }
  console.log(
    `pruned ${deadNamespaces.length} namespace(s) and ${deadKeys.length} key(s) from ` +
      `${localePaths.length} locale(s): ${localePaths.join(", ")}`,
  );
  process.exit(0);
}

if (deadNamespaces.length === 0 && deadKeys.length === 0) {
  console.log(
    `messages clean: ${declared.length} keys in ${topLevel.length} namespaces, read across ${files.length} files.\n  ${coverage}`,
  );
  process.exit(0);
}

for (const name of deadNamespaces) {
  const count = declared.filter((key) => key === name || key.startsWith(`${name}.`)).length;
  console.error(`  namespace "${name}" (${count} keys) has no useTranslations or getTranslations.`);
}
for (const key of deadKeys) {
  console.error(`  key "${key}" is never read.`);
}
console.error(
  `\n${deadNamespaces.length} dead namespace(s) and ${deadKeys.length} dead key(s). ` +
    `Delete them from every locale, or use them.\n  ${coverage}\n`,
);
process.exit(1);
