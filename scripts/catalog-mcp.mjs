#!/usr/bin/env node
/**
 * The component inventory, as an MCP surface.
 *
 * A base with seventy-nine components is only reusable if someone — a person
 * or an agent — can find out what it already has. `/catalog` answers that for
 * a person. This answers it for an agent, over stdio, before it rebuilds
 * something that is already here.
 *
 * Three decisions worth keeping:
 *
 * 1. **It reads `public/catalog.json`, never a list of its own.** That file is
 *    generated from `src/catalog/meta.ts` and guarded by `npm run lint`, so
 *    adding a component makes it discoverable with no second registration —
 *    and this server cannot drift from what is actually in the repo.
 * 2. **No dependencies, and nothing fetched at launch.** The two servers
 *    already in `.mcp.json` are `npx -y …@latest`, which needs the network
 *    every time a session starts; this machine's network is exactly what a CI install
 *    is about. The stdio protocol is small enough to speak honestly in one
 *    file, so the surface that describes the repo does not depend on a
 *    download succeeding.
 * 3. **It refuses a `formatVersion` it does not understand** rather than
 *    guessing at fields. `component-catalog` put that field there for this.
 *
 * Run it by hand with:  ./scripts/with-node.sh node scripts/catalog-mcp.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

import { NOT_A_PRIMITIVE } from "./catalog-rules.mjs";
import { loadRecipes, loadRules, skillSection } from "./panel-knowledge.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_PATH = join(ROOT, "public", "catalog.json");
const COMPONENTS_DIR = join(ROOT, "src", "components", "ui");
const GUIDES_DIR = join(ROOT, "docs");

/**
 * Which side of the fork this checkout is on.
 *
 * `.base-version` is written by `scripts/fork.sh` and read by three scanners
 * for the same reason it is read here: the base and a fresh fork are
 * byte-identical apart from it, and the advice each needs is not the same. In
 * the base the first question is *does this component already exist*; in a
 * fork, on day one, it is *what am I supposed to do with all this*. A server
 * that answers the first question to somebody asking the second is the failure
 * this file exists to prevent, one level up.
 */
const FORKED = existsSync(join(ROOT, ".base-version"));

// Imported rather than repeated. The two had a copy each and the copies
// disagreed the moment a component with internals landed: this server called a
// current index stale because it had never heard of files the gate had just
// been told to ignore.

const SUPPORTED_FORMAT = 1;
const SERVER = { name: "quarkino-panel-catalog", version: "1.0.0" };

/**
 * The versions whose framing and method names this server implements. A client
 * asking for one of them gets it back; anything else gets our newest, which is
 * what the spec asks a server to do rather than failing the handshake.
 */
const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

/* ---- Reading the index ------------------------------------------------ */

let cached = null;

/**
 * Re-read when the file changes, so a session that has been open across a
 * `npm run catalog` answers from the new inventory rather than the old one.
 */
function loadIndex() {
  const stamp = statSync(INDEX_PATH).mtimeMs;
  if (cached && cached.stamp === stamp) return cached.index;

  const index = JSON.parse(readFileSync(INDEX_PATH, "utf8"));
  if (index.formatVersion !== SUPPORTED_FORMAT) {
    throw new Error(
      `public/catalog.json declares formatVersion ${index.formatVersion}; this server ` +
        `implements ${SUPPORTED_FORMAT}. Refusing to answer from an index whose shape it ` +
        `may be misreading — update scripts/catalog-mcp.mjs.`,
    );
  }
  cached = { stamp, index };
  return index;
}

/**
 * What can be said about freshness without re-deriving the index.
 *
 * A component on disk with no entry proves the index is behind, and proves it
 * from content rather than from a timestamp — mtimes are worthless here,
 * because a fresh clone gives every file the same checkout time and a
 * timestamp rule would then shout "stale" on every CI run. The other
 * direction — an entry edited without regenerating — is what
 * `scripts/catalog.mjs --check` is for, and this says so rather than implying
 * it has checked.
 */
function freshness(index) {
  const declared = new Set(
    index.entries.map((entry) =>
      entry.sourcePath
        .split("/")
        .pop()
        .replace(/\.tsx$/, ""),
    ),
  );
  const missing = readdirSync(COMPONENTS_DIR)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .filter((name) => !NOT_A_PRIMITIVE.has(name) && !declared.has(name));

  return {
    generatedAt: index.generatedAt,
    ageHours: Math.round((Date.now() - Date.parse(index.generatedAt)) / 36e5),
    missing,
  };
}

function freshnessLine(index) {
  const { generatedAt, ageHours, missing } = freshness(index);
  const age = Number.isFinite(ageHours) ? ` (${ageHours}h ago)` : "";
  if (missing.length > 0) {
    return (
      `STALE — generated ${generatedAt}${age}, and ${missing.length} component(s) on disk have ` +
      `no entry: ${missing.join(", ")}. Run \`npm run catalog\`; answers below are incomplete.`
    );
  }
  return `Index generated ${generatedAt}${age}. \`npm run lint\` is what proves it matches the source.`;
}

/* ---- Rendering an entry ----------------------------------------------- */

const bullet = (values) => values.join(", ");

function describeProp(prop) {
  const required = prop.required ? " (required)" : "";
  const fallback = prop.default ? ` = ${prop.default}` : "";
  return `  ${prop.name}: ${prop.type}${fallback}${required}\n      ${prop.description}`;
}

function renderEntry(entry) {
  const lines = [
    `## ${entry.name} — ${entry.kind}`,
    "",
    `import { ${entry.name} } from "${entry.importPath}";`,
    "",
    entry.summary,
    "",
    `When NOT to use it: ${entry.whenNotToUse}`,
    "",
  ];

  const variants = Object.entries(entry.variants);
  if (variants.length > 0) {
    lines.push("Variants:");
    for (const [prop, values] of variants) lines.push(`  ${prop}: ${bullet(values)}`);
    lines.push("");
  }

  lines.push(`States: ${bullet(entry.states)}`, "");

  /**
   * The states the catalogue page will not actually show you.
   *
   * Without this, "States: default, minimal, long, empty" is the same sentence
   * whether the entry demonstrates four states or draws the same closed
   * trigger four times — and it was measured that 37 declarations across 24
   * entries were the second kind. An agent deciding whether a component
   * already has an empty state deserves to know that nobody has ever seen it.
   */
  const undemonstrated = Object.entries(entry.undemonstrated ?? {});
  if (undemonstrated.length > 0) {
    lines.push("Declared, but its catalogue cell does not show it:");
    for (const [state, reason] of undemonstrated) lines.push(`  ${state}: ${reason}`);
    lines.push("");
  }

  if (entry.props.length > 0) {
    lines.push("Props:");
    for (const prop of entry.props) lines.push(describeProp(prop));
    lines.push("");
  }

  lines.push(
    "Example:",
    "```tsx",
    entry.example,
    "```",
    "",
    `Skills: ${bullet(entry.skills)}`,
    `Related: ${entry.related.length > 0 ? bullet(entry.related) : "—"}`,
    `Source: ${entry.sourcePath}`,
    `Catalogue page: /catalog/${entry.name}`,
  );

  return lines.join("\n");
}

/* ---- Search ----------------------------------------------------------- */

/**
 * One word, normalised, so a plural and its singular are the same word.
 *
 * Applied to **both** sides of a comparison rather than to the query alone,
 * which is what makes it a normalisation rather than a lookup: `tabs` and
 * `tab` meet in the middle, and `status` — where the `s` is not a plural —
 * meets itself, because both sides are shortened the same way. Words of three
 * letters or fewer are left alone; there is nothing to strip that would not
 * change the word.
 */
function stem(word) {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

/**
 * A *fragment* of a keyword, deliberately less generous than a substring.
 *
 * The first version matched in both directions, so "spreadsheet macro
 * recorder" hit the keyword "record" and the server confidently offered four
 * components for something this base does not have. Answering "we have one"
 * when we do not is worse than answering nothing: it is the failure mode this
 * whole surface exists to prevent, pointed the other way.
 *
 * So: the keyword must contain the word, with a plural stripped off first, and
 * short words are ignored because three letters match everything. It scores
 * below `NAMED` for the same reason — landing inside a keyword is corroboration
 * and a query still has to land twice to be believed.
 */
function keywordHit(keywords, word) {
  if (word.length < 4) return false;
  const needle = stem(word);
  return keywords.some((keyword) => keyword.includes(needle));
}

/**
 * The floor for *naming* something, which is what a single word may do alone.
 *
 * Above it: the entry's own name, a prefix of it, a whole keyword, or a whole
 * word of a keyword — the curated vocabulary somebody would type if they knew
 * what they wanted. Below it: a fragment of a name, a fragment of a keyword,
 * and prose. Those are corroboration, and the coverage rule in `search` makes
 * them earn a second word.
 */
const NAMED = 75;

/**
 * Ranked the way the command palette ranks: what was typed outranks what was
 * merely mentioned. A `keywords` hit sits above a prose hit because keywords
 * exist for the person who does not know the component's name, and that person
 * is the one about to rebuild it.
 *
 * ## Two tiers were wrong
 *
 * **A name prefix had no length guard**, where every other inexact tier has
 * `word.length >= 4`. So in a plain-language query every stopword was a name
 * prefix at 90 — `catalog_search("a")` answered *Accordion, Alert,
 * AspectRatio, AuditTimeline, Avatar* with full confidence, and `for` reached
 * `FormField`, `to` reached six components, `in` reached `Input`. Ninety also
 * cleared the coverage rule outright, so one letter was a complete query and
 * two stopwords carried any entry through a long one. The guard is the same
 * one every other tier already had; it is not a new rule, it is the one tier
 * that skipped it. `name === word` still needs no guard, because an exact name
 * is not a prefix of anything.
 *
 * **A fragment of a name was scored as though the query had named it**, at 80,
 * above a whole keyword. That is how *"interactive shell terminal for a
 * container"* reached `DetailShell`: `shell` is inside the name, and the tier
 * was doing exactly what it says while landing on the other meaning of the
 * word. It is 60 now, below `NAMED`, so a fragment needs a second word to be
 * believed — and `SortableList` stopped answering *table*, which it did for
 * the same reason spelled `Sor|table|List`.
 *
 * **And a multi-word keyword was unreachable by a one-word query.** 264 of the
 * 742 keywords are phrases, four entries have no single-word keyword at all,
 * and `keywords.includes(word)` is exact array membership — so `clipboard`
 * found `CopyButton` and not `CopyableValue`, whose keyword is *clipboard
 * cell*. Splitting a phrase into its own words is the tier at 75. Measured
 * before it was kept, on those terms: across the whole catalogue the widest
 * such word reaches **11 of 121 entries**, 27 reach five or more, and 393 of
 * 634 reach exactly one. A rule that spreads that little is reporting
 * vocabulary rather than noise.
 */
function rank(entry, word) {
  const name = entry.name.toLowerCase();
  if (name === word) return 100;
  if (word.length >= 4 && name.startsWith(word)) return 90;

  const keywords = entry.keywords.map((keyword) => keyword.toLowerCase());
  const needle = stem(word);
  if (keywords.some((keyword) => stem(keyword) === needle)) return 80;
  if (
    word.length >= 4 &&
    keywords.some((keyword) => keyword.split(/\s+/).some((part) => stem(part) === needle))
  )
    return NAMED;

  if (word.length >= 4 && name.includes(word)) return 60;
  if (keywordHit(keywords, word)) return 55;

  if (word.length >= 4 && entry.summary.toLowerCase().includes(word)) return 40;
  if (word.length >= 4 && entry.whenNotToUse.toLowerCase().includes(word)) return 30;
  if (entry.related.some((other) => other.toLowerCase() === word)) return 20;
  return 0;
}

/**
 * Levenshtein, for the near miss only. `catalog_get("Buton")` returning a bare
 * "no such entry" sends an agent off to build a button; suggesting the name it
 * meant costs twelve lines.
 */
function distance(a, b) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const carried = previous[j];
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = carried;
    }
  }
  return previous[b.length];
}

function search(entries, query, limit) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return entries
    .map((entry) => {
      const scores = words.map((word) => rank(entry, word));
      const matched = scores.filter((score) => score > 0).length;
      const best = Math.max(0, ...scores);

      // Coverage, not just a total. One weak word out of three is noise —
      // that is what made "spreadsheet macro recorder" look like a hit. Either
      // the query named something, or more than one word of it landed.
      //
      // A third rule was tried here and dropped, which is the reason to
      // record it: *a naming hit waives coverage only for a query of one or
      // two words*, on the argument that one word out of six is weak however
      // hard it lands. It silences components that work — "a tree of
      // permissions" then answers nothing rather than `TreeView`, and "search
      // the whole app" loses `CommandPalette`. The queries it would have
      // improved are the ones where a word means something else, and no count
      // of words can see that.
      if (best < NAMED && matched < 2) return { entry, score: 0 };
      return { entry, score: scores.reduce((total, score) => total + score, 0) };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit)
    .map((hit) => hit.entry);
}

/** What someone probably meant, when nothing was found by that name. */
function nearest(entries, name) {
  const needle = name.trim().toLowerCase();
  return entries
    .map((entry) => ({ entry, gap: distance(needle, entry.name.toLowerCase()) }))
    .filter((hit) => hit.gap <= Math.max(2, Math.floor(needle.length / 4)))
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 3)
    .map((hit) => hit.entry.name);
}

/* ---- Rules and recipes ------------------------------------------ */

/** Names as the catalogue has them, for telling an agent which recipe names exist here. */
function catalogued() {
  try {
    return new Set(loadIndex().entries.map((entry) => entry.name));
  } catch {
    return new Set();
  }
}

/* ---- The tools -------------------------------------------------------- */

const TOOLS = [
  {
    name: "catalog_search",
    description:
      "Find out whether this base already has a component for something, before building one. " +
      "Searches names, keywords, summaries and the 'when not to use it' boundaries. Ask in " +
      "plain words — 'a way to pick one of several options', 'show a background job failed'.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What the component would do, or its name." },
        limit: { type: "integer", description: "How many to return. Default 8.", minimum: 1 },
      },
      required: ["query"],
    },
  },
  {
    name: "catalog_get",
    description:
      "The full contract for one component: import path, variants, every state it supports, " +
      "each prop with its type and default, a copy-pasteable example, and the skills that " +
      "govern it.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "The exported name, e.g. DataTable." },
      },
      required: ["name"],
    },
  },
  {
    name: "catalog_list",
    description:
      "The whole inventory — every component with its one-line summary, grouped by kind. Use " +
      "this to see the shape of the base; use catalog_search when you have a need in mind.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["primitive", "composed", "layout"],
          description: "Restrict to one kind. Omit for all of them.",
        },
      },
    },
  },
  {
    name: "panel_guide",
    description:
      "The fork handbook: what a fork of this base must do on day one, what it may do, what " +
      "it must not do, and which of those a gate enforces. Read it first in a fork — it is " +
      "the one document written to be read from inside one rather than from the base.",
    inputSchema: {
      type: "object",
      properties: {
        document: {
          type: "string",
          description:
            "A file in docs/, e.g. FORK.md. Omit for the fork handbook, which is the answer " +
            "unless you already know you want something else.",
        },
      },
    },
  },
  {
    name: "panel_rules",
    description:
      "The rules this panel is built to, read straight out of its skills: rtl, numbers, " +
      "tokens, radius, layers, forms, states, copy, keyboard, mobile, data, headings, " +
      "destructive, security, foundation. For an agent that cannot load .claude/skills " +
      "itself. Omit the topic for the list.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "One topic, e.g. rtl. Omit for the list." },
      },
    },
  },
  {
    name: "panel_recipe",
    description:
      "How a whole screen is composed here: the catalogued components, the layout, what to " +
      "avoid, the skills that govern it and, in the base, a working example. Screens: list, " +
      "detail, settings, form, queue, board, wizard, print, dashboard. Omit for the list.",
    inputSchema: {
      type: "object",
      properties: {
        screen: {
          type: "string",
          description: "One kind of screen, e.g. list. Omit for the list.",
        },
      },
    },
  },
  {
    name: "catalog_status",
    description:
      "When the index was generated, how many entries it holds, and whether anything on disk " +
      "is missing from it. Ask this if an answer looks out of date.",
    inputSchema: { type: "object", properties: {} },
  },
];

const HANDLERS = {
  catalog_search({ query, limit }) {
    const index = loadIndex();
    if (typeof query !== "string" || query.trim() === "") {
      return { error: "catalog_search needs a non-empty `query`." };
    }
    const hits = search(index.entries, query, Number.isInteger(limit) ? limit : 8);
    if (hits.length === 0) {
      return {
        text:
          `Nothing in the catalogue matches "${query}".\n\n` +
          `That is a real answer, not a failure: this base has no component for it, so ` +
          `building one is the right move. Read \`.claude/skills/component-standards\` and ` +
          `\`component-catalog\` first — a new component is not done until it has an entry ` +
          `in src/catalog/meta.ts.\n\n${freshnessLine(index)}`,
      };
    }
    const body = hits
      .map(
        (entry) =>
          `- **${entry.name}** (${entry.kind}) — ${entry.summary}\n` +
          `  Not for: ${entry.whenNotToUse}\n` +
          `  catalog_get("${entry.name}") for the full contract.`,
      )
      .join("\n");
    return {
      text: `${hits.length} match(es) for "${query}":\n\n${body}\n\n${freshnessLine(index)}`,
    };
  },

  catalog_get({ name }) {
    const index = loadIndex();
    const entry = index.entries.find(
      (candidate) => candidate.name.toLowerCase() === String(name).toLowerCase(),
    );
    if (!entry) {
      const near = nearest(index.entries, String(name));
      return {
        error:
          `No catalogue entry named "${name}".` +
          (near.length > 0
            ? ` Did you mean: ${near.join(", ")}?`
            : ` Try catalog_search("${name}") to look by what it does.`),
      };
    }
    return { text: `${renderEntry(entry)}\n\n${freshnessLine(index)}` };
  },

  catalog_list({ kind }) {
    const index = loadIndex();
    const kinds = kind ? [kind] : ["primitive", "composed", "layout"];
    const sections = kinds.map((group) => {
      const entries = index.entries.filter((entry) => entry.kind === group);
      const body = entries.map((entry) => `- ${entry.name} — ${entry.summary}`).join("\n");
      return `### ${group} (${entries.length})\n${body || "- none"}`;
    });
    return {
      text: `${index.entries.length} components.\n\n${sections.join("\n\n")}\n\n${freshnessLine(index)}`,
    };
  },

  /**
   * Served from disk rather than embedded, on `catalog_search`'s own bargain:
   * the surface that describes the repository must not be able to disagree
   * with it. `docs/` is inside the sweep `check-counts.mjs` runs over the
   * documentation, so a path this hands an agent is a path that still exists.
   */
  panel_guide({ document }) {
    const guides = existsSync(GUIDES_DIR)
      ? readdirSync(GUIDES_DIR)
          .filter((name) => name.endsWith(".md"))
          .sort()
      : [];
    if (guides.length === 0) {
      return {
        error:
          "This checkout has no docs/ directory. The fork handbook is docs/FORK.md in the " +
          "base; a fork that deleted it can read .claude/skills/panel-foundation/SKILL.md " +
          "instead, which holds the rule the handbook is an expansion of.",
      };
    }
    const wanted = document ? String(document).replace(/^docs\//, "") : "FORK.md";
    const found = guides.find((name) => name.toLowerCase() === wanted.toLowerCase());
    if (!found) {
      return { error: `No docs/${wanted}. This checkout has: ${guides.join(", ")}.` };
    }
    const others = guides.filter((name) => name !== found);
    const footer = others.length > 0 ? `\n\n---\n\nAlso in docs/: ${others.join(", ")}.` : "";
    return { text: readFileSync(join(GUIDES_DIR, found), "utf8") + footer };
  },

  panel_rules({ topic }) {
    const topics = loadRules();
    const names = Object.keys(topics);
    if (!topic) {
      const body = names.map((name) => `- **${name}** — ${topics[name].summary}`).join("\n");
      return { text: `${names.length} topics. panel_rules("<topic>") for one.\n\n${body}` };
    }
    const entry = topics[String(topic).toLowerCase()];
    if (!entry) return { error: `No topic "${topic}". There are: ${names.join(", ")}.` };
    const sections = entry.sections.map(([skill, heading]) => {
      const text = skillSection(skill, heading);
      return text === null
        ? `> .claude/skills/${skill}/SKILL.md has no section "${heading}" any more.`
        : `<!-- .claude/skills/${skill}/SKILL.md -->\n${text}`;
    });
    return { text: `# ${topic}\n\n${entry.summary}\n\n${sections.join("\n\n---\n\n")}` };
  },

  panel_recipe({ screen }) {
    const screens = loadRecipes();
    const names = Object.keys(screens);
    if (!screen) {
      const body = names.map((name) => `- **${name}** — ${screens[name].intent}`).join("\n");
      return { text: `${names.length} screens. panel_recipe("<screen>") for one.\n\n${body}` };
    }
    const recipe = screens[String(screen).toLowerCase()];
    if (!recipe) return { error: `No recipe "${screen}". There are: ${names.join(", ")}.` };
    const known = catalogued();
    const components = recipe.components
      .map(
        (name) =>
          `- ${name}${known.size > 0 && !known.has(name) ? " (not in this catalogue)" : ""}`,
      )
      .join("\n");
    // The example is in src/demo/, which a fork deletes: say where it was
    // rather than hand out a path that is not there.
    const example = recipe.example
      ? existsSync(join(ROOT, recipe.example))
        ? `\n\n**A working example:** \`${recipe.example}\``
        : `\n\n**Example:** \`${recipe.example}\` in the base — this checkout does not have it.`
      : "";
    return {
      text:
        `# ${screen}\n\n${recipe.intent}\n\n**Components** — catalog_get each for its contract:\n${components}\n\n` +
        `**Layout**\n${recipe.layout.map((line) => `- ${line}`).join("\n")}\n\n` +
        `**Avoid**\n${recipe.avoid.map((line) => `- ${line}`).join("\n")}\n\n` +
        `**Skills:** ${recipe.skills.join(", ")} — panel_rules serves their sections.${example}`,
    };
  },

  catalog_status() {
    const index = loadIndex();
    const kinds = {};
    for (const entry of index.entries) kinds[entry.kind] = (kinds[entry.kind] ?? 0) + 1;
    const counted = Object.entries(kinds)
      .map(([group, count]) => `${group} ${count}`)
      .join(", ");
    return {
      text:
        `formatVersion: ${index.formatVersion}\n` +
        `entries: ${index.entries.length} (${counted})\n` +
        `source: public/catalog.json, generated from src/catalog/meta.ts\n\n` +
        freshnessLine(index),
    };
  },
};

/**
 * What a client is told at the handshake, and it is not the same sentence on
 * each side of the fork.
 *
 * Two things were wrong with the string this replaces. It named a count by
 * hand — it said seventy-nine for every session since the catalogue passed a
 * hundred, because a figure in source is the one place `check-counts.mjs`
 * cannot reach: that scanner holds the *documentation* to the tree. And it
 * answered the base's question in a fork, where the first question is not
 * *does this component exist* but *what am I supposed to do with all this*.
 */
function instructions() {
  let inventory = "";
  try {
    inventory = ` It holds ${loadIndex().entries.length} of them.`;
  } catch {
    // An unreadable index is something the tools report, with a message that
    // says what went wrong. Failing the handshake over it would take the
    // whole surface down to say less.
  }
  const catalogue =
    "The component inventory of this admin-panel base. Ask catalog_search before building " +
    `any UI component — the reason both forks would rebuild one is that nobody checked.${inventory}`;
  if (!FORKED) return catalogue;
  return (
    "This checkout is the Quarkino panel. Call panel_guide() first: it " +
    "says what a fork must do on day one, what it may do, what it must not do, and which of " +
    `those a gate enforces.\n\n${catalogue}`
  );
}

/* ---- The protocol ----------------------------------------------------- */

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function reply(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function replyError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

function callTool(id, params) {
  const handler = HANDLERS[params?.name];
  if (!handler) {
    replyError(id, -32602, `Unknown tool: ${params?.name}`);
    return;
  }
  let outcome;
  try {
    outcome = handler(params.arguments ?? {});
  } catch (failure) {
    // A tool that failed is reported to the model, not to the transport: the
    // model can act on "the index is unreadable", where a JSON-RPC error just
    // looks like the server is broken.
    outcome = { error: failure instanceof Error ? failure.message : String(failure) };
  }
  reply(id, {
    content: [{ type: "text", text: outcome.error ?? outcome.text }],
    isError: Boolean(outcome.error),
  });
}

function handle(message) {
  const { id, method, params } = message;

  switch (method) {
    case "initialize":
      reply(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(params?.protocolVersion)
          ? params.protocolVersion
          : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: instructions(),
      });
      return;
    case "notifications/initialized":
    case "notifications/cancelled":
      return; // A notification has no id and takes no response.
    case "ping":
      reply(id, {});
      return;
    case "tools/list":
      reply(id, { tools: TOOLS });
      return;
    case "tools/call":
      callTool(id, params);
      return;
    default:
      if (id !== undefined) replyError(id, -32601, `Method not found: ${method}`);
  }
}

createInterface({ input: process.stdin }).on("line", (line) => {
  if (line.trim() === "") return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    replyError(null, -32700, "Parse error");
    return;
  }
  try {
    handle(message);
  } catch (failure) {
    if (message.id !== undefined) {
      replyError(message.id, -32603, failure instanceof Error ? failure.message : String(failure));
    }
  }
});
