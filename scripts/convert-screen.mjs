#!/usr/bin/env node
/**
 * Turns one of the design's screen specs into a page this panel can draw.
 *
 *     ./scripts/with-node.sh node scripts/convert-screen.mjs <path/to/spec.json>
 *
 * It writes `src/screens/<id>/config.ts` and the screen's words in both message
 * files. The spec itself never enters the repository: it is a drawing, full of
 * made-up people and figures, and an app that rendered it would show them.
 *
 * What a person decided about the screen is in `src/screens/<id>/convert.json`,
 * which is committed, so running this again gives the same page:
 *
 *   paths      where each view lives, in the app's own `[param]` spelling
 *   editPaths  the same form, editing a record
 *   custom     views whose body is drawn by hand, each with the reason
 *   omit       what is left out, each with the reason
 *   text       words to use instead of the spec's, as `[fa, en]`
 *   words      words the binding needs that the spec only shows as sample data
 *   ids        a shorter id where the spec's own text makes a poor one
 *   kinds      a field or a column drawn as another kind than the spec's, each with
 *              the reason
 *   perms      where the spec draws another permission than the contract's, which
 *              is the one kept, each with the reason
 *   ops        where the spec names another operation than the one an action does,
 *              each with the reason: `at` in the spec's own spelling, as an error names it
 *   add        what the contract needs and the spec forgot, each with the reason: `entry`
 *              in the spec's own spelling, put at `index` of the list `to` names, or
 *              under `key` of the dialogs or of the view `to` names, where it has none
 *   same       a view the panel draws with another of them, each with the reason: `at` the
 *              view, `as` the one, which everything that led to the first leads to instead
 *   back       a view that leads back to another than the spec's, each with the reason:
 *              `at` the view and `to` the other one
 *   links      tabs that are another page of the panel, each with the reason: `at` the
 *              tab, `href` the page and `op` the operation that page reads, so a person
 *              it would refuse is not offered the tab
 *
 * It refuses rather than guesses. An operation the contract does not have, a
 * permission the contract does not agree with, a control nothing here draws, a
 * `[placeholder]` left in a sentence and a decision that no longer matches
 * anything are all errors.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const COLUMN_KINDS = new Set(
  "text title person thumb code chip chips num money date bool toggle".split(" "),
);
const FIELD_KINDS = new Set(
  (
    "text email password number textarea select multiselect radio checks toggle date datetime " +
    "readonly tags range keyvalue slug translations color richtext code money repeater"
  ).split(" "),
);
const CHOICE_KINDS = new Set(["select", "multiselect", "radio", "checks"]);
const DRAWN_BLOCKS = new Set("fields table timeline stats callout list form".split(" "));
const TONES = { info: "info", ok: "success", warn: "warning", bad: "danger" };

/** Its apostrophes, but for the pair that says a brace is only a brace: `'{slug}'`. */
const curly = (text) => text.replace(/('\{[^']*\}')|'/g, (_mark, brace) => brace ?? "’");

/** The Academy's spelling, which the panel's copy keeps and a design need not. */
export const orthography = (text) =>
  Object.entries({ جستجو: "جست‌وجو", تایید: "تأیید", تاثیر: "تأثیر", تاخیر: "تأخیر" }).reduce(
    (words, [from, to]) => words.replaceAll(from, to),
    curly(text).replace(/ه\u200cی(?![\u0600-\u06FF\u200c])/gu, "هٔ"),
  );

/** `HALF_UP` and `Half up` are both `half-up`; an id a person can read in a binding. */
export function slug(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Every `op` with the `perm` drawn beside it, wherever in the spec it is. */
function operationsNamed(node, at = "", found = []) {
  if (Array.isArray(node)) {
    node.forEach((entry, index) => operationsNamed(entry, `${at}.${index}`, found));
  } else if (node && typeof node === "object") {
    if (typeof node.op === "string") found.push({ at, op: node.op, perm: node.perm });
    for (const [key, value] of Object.entries(node)) {
      if (key !== "gaps" && key !== "boards")
        operationsNamed(value, at ? `${at}.${key}` : key, found);
    }
  }
  return found;
}

/** Sends everything that led to one view to another. */
function leadTo(node, from, to) {
  for (const [key, value] of Object.entries(node)) {
    if (value === from) node[key] = to;
    else if (value && typeof value === "object") leadTo(value, from, to);
  }
}

const EMPTY_LISTS = new Set(["actions", "filters", "more", "rowActions", "side"]);

/** The spec with the recipe's own entries in it. The one given is left as it was. */
function completed(spec, { add: additions = [], ops: others = [], same = [] }, errors) {
  const whole = structuredClone(spec);
  for (const { at, as, why } of same) {
    if (!why?.trim()) errors.push(`convert.json: "${at}" is drawn as another without a reason`);
    if (!whole.views?.[at] || !whole.views[as] || at === as) {
      errors.push(`convert.json: "same" names "${at}" and "${as}", which are not both views`);
      continue;
    }
    delete whole.views[at];
    leadTo(whole, `view:${at}`, `view:${as}`);
  }
  for (const { at, op, why } of others) {
    if (!why?.trim()) errors.push(`convert.json: "${at}" calls another operation without a reason`);
    const entry = at.split(".").reduce((node, key) => node?.[key], whole);
    if (typeof entry?.op === "string" && typeof op === "string") entry.op = op;
    else errors.push(`convert.json: "ops" names "${at}", which names no operation there`);
  }
  for (const { to, index, key, entry, why } of additions) {
    if (!why?.trim()) errors.push(`convert.json: "${to}" is added to without a reason`);
    const path = to.split(".");
    const last = path.pop();
    const above = path.reduce((node, key) => node?.[key], whole);
    // A view may go without these, so having none is an empty list of them.
    if (above && above[last] === undefined && EMPTY_LISTS.has(last)) above[last] = [];
    const list = above?.[last];
    // The dialogs are by name, and so is what a view has one of.
    if (key && !Array.isArray(list) && !list?.[key] && (last === "dialogs" || list))
      above[last] = { ...list, [key]: entry };
    else if (Array.isArray(list)) list.splice(index ?? list.length, 0, entry);
    else errors.push(`convert.json: "add" names "${to}", which is not a list there`);
  }
  return whole;
}

/**
 * The spec as a config, its words and what is wrong with it.
 *
 * `operations` is the generated table, `icons` the names `PageIcon` draws.
 */
export function convertScreen(drawing, recipe, { operations, icons }) {
  const errors = [];
  const spec = completed(drawing, recipe, errors);
  const warnings = [];
  const messages = { en: {}, fa: {} };
  const usedOmit = new Set();
  const usedText = new Set();
  const usedIds = new Set();
  const usedCustom = new Set();
  const usedKinds = new Set();
  const usedPerms = new Set();
  const usedOperations = new Set();
  const usedLinks = new Set();
  const usedBack = new Set();
  const targets = [];

  const omitted = (at) => {
    const hit = (recipe.omit ?? []).find((entry) => entry.at === at);
    if (hit) usedOmit.add(hit.at);
    return Boolean(hit);
  };

  const words = (at, [fa, en]) => {
    for (const [locale, text] of [
      ["fa", fa],
      ["en", en],
    ]) {
      if (typeof text !== "string" || !text.trim()) {
        errors.push(`${at}: no ${locale} text`);
        continue;
      }
      // `[label](https://…)` is a link written out, as a help text that teaches
      // the syntax shows it, and not a sample left in a sentence.
      const placeholder = /\[[^\]]*\](?!\()/.exec(text);
      if (placeholder)
        errors.push(`${at}: "${placeholder[0]}" is a placeholder. Give the words in "text".`);
      messages[locale][at] = locale === "fa" ? orthography(text) : curly(text);
    }
  };

  /** Records a pair and gives back its key. */
  const text = (at, pair) => {
    const own = recipe.text?.[at];
    if (own) usedText.add(at);
    const [fa, en] = own ?? (Array.isArray(pair) ? pair : [pair, pair]);
    words(at, [fa, en]);
    if (!own) {
      if (/[{}<>]/.test(`${fa}${en}`))
        errors.push(`${at}: braces and angle brackets are message syntax. Give it in "text".`);
      if (/[\d۰-۹]/.test(`${fa}${en}`))
        warnings.push(`${at}: has a figure in it, check it is not sample data: ${en}`);
    }
    return at;
  };
  // The recipe may have words for a place where the spec has none.
  const optional = (at, pair) =>
    (pair || recipe.text?.[at]) && !omitted(at) ? text(at, pair) : undefined;

  const english = (pair) => (Array.isArray(pair) ? pair[1] : String(pair ?? ""));

  /** Converts a list whose entries carry an id, leaving out what was decided. */
  const each = (at, entries, idOf, convert) => {
    const taken = new Set();
    return (entries ?? []).flatMap((entry) => {
      const base = idOf(entry) || "item";
      const wanted = `${at}.${base}`;
      let id = recipe.ids?.[wanted] ?? base;
      if (recipe.ids?.[wanted]) usedIds.add(wanted);
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      // The second of two alike is named by its number, and may be renamed by it.
      const numbered = `${at}.${id}`;
      if (id !== base && recipe.ids?.[numbered]) {
        usedIds.add(numbered);
        id = recipe.ids[numbered];
      }
      taken.add(id);
      const here = `${at}.${id}`;
      return omitted(here) ? [] : [{ id, ...convert(entry, here) }];
    });
  };

  const icon = (at, name) => {
    if (!name) return undefined;
    if (!icons.has(name)) errors.push(`${at}: no icon called "${name}" in src/lib/pages/icons.tsx`);
    return name;
  };

  const operation = (name) => {
    if (!name) return undefined;
    usedOperations.add(name);
    return `$operation:${name}`;
  };

  const action = (entry, at) => {
    // Where it goes can be left out by itself: the act stays, and ends where it is.
    const to = entry.to && !omitted(`${at}.to`) ? entry.to : undefined;
    if (to) targets.push({ at, to });
    return {
      label: text(`${at}.label`, entry.label),
      icon: icon(at, entry.icon),
      tone: entry.tone === "bad" ? "danger" : undefined,
      primary: entry.primary ? true : undefined,
      operation: operation(entry.op),
      to,
      toast: optional(`${at}.toast`, entry.toast),
    };
  };
  const actions = (at, entries) => {
    // A whole set of actions can be left out by its own name, as one omit.
    if (entries && omitted(at)) return undefined;
    const list = each(at, entries, (entry) => slug(english(entry.label)), action);
    return list.length > 0 ? list : undefined;
  };
  const one = (at, entry) =>
    entry && !omitted(at) ? { id: slug(english(entry.label)), ...action(entry, at) } : undefined;

  /** Another kind the recipe draws it as, which has to say why. */
  const otherKind = (at) => {
    const other = (recipe.kinds ?? []).find((one) => one.at === at);
    if (other) {
      usedKinds.add(at);
      if (!other.why?.trim()) errors.push(`convert.json: "${at}" is another kind without a reason`);
    }
    return other;
  };

  const kind = (at, type) => {
    const name = otherKind(at)?.kind ?? type ?? "text";
    if (!COLUMN_KINDS.has(name)) errors.push(`${at}: nothing draws a "${name}" cell yet`);
    return name;
  };

  const columns = (at, cols) =>
    each(
      at,
      cols,
      (col) => col.k,
      (col, here) => ({ label: text(`${here}.label`, col.label), kind: kind(here, col.type) }),
    );

  /** Which columns a phone's card is made of. One that is left out leaves its place. */
  const card = (at, entry, drawn) => {
    if (!entry.card) return undefined;
    const place = (key) => {
      const there = entry.cols?.some((col) => col.k === key);
      // The boards write "-", or "none", for a place they leave empty.
      if (key === undefined || key === "-" || (key === "none" && !there)) return undefined;
      if (!there) errors.push(`${at}.card: there is no column "${key}"`);
      const id = recipe.ids?.[`${at}.columns.${key}`] ?? key;
      return drawn.some((column) => column.id === id) ? id : undefined;
    };
    const some = (keys) => {
      const known = keys.map(place).filter(Boolean);
      return known.length > 0 ? known : undefined;
    };
    const { title, sub, chip, meta = [], end } = entry.card;
    return {
      title: place(title),
      sub: place(sub),
      chips: some([chip]),
      meta: some(meta),
      end: place(end),
    };
  };

  const fields = (at, entries) =>
    each(
      at,
      entries,
      (field) => field.k,
      (field, here) => {
        const other = otherKind(here);
        const type = other?.kind ?? field.type ?? "text";
        if (!FIELD_KINDS.has(type)) errors.push(`${here}: nothing draws a "${type}" field yet`);
        const options = each(
          `${here}.options`,
          !other || CHOICE_KINDS.has(type) ? field.options : [],
          (option) => slug(english(option.t ?? option)),
          (option, place) => ({
            label: text(`${place}.label`, option.t ?? option),
            // A bare word has a `sub` too: the string's own method.
            description: optional(
              `${place}.description`,
              typeof option === "string" ? undefined : option.sub,
            ),
          }),
        );
        // The sample rows beside the columns are left where they are.
        const cells = each(
          `${here}.columns`,
          type === "repeater" ? field.cols : [],
          (col) => slug(english(col)),
          (col, place) => ({ label: text(`${place}.label`, col) }),
        );
        return {
          label: text(`${here}.label`, field.label),
          kind: type,
          required: field.req ? true : undefined,
          ltr: (other?.ltr ?? field.ltr) ? true : undefined,
          width: field.w === "half" ? "half" : undefined,
          prefix: field.prefix,
          help: optional(`${here}.help`, field.help),
          placeholder: optional(`${here}.placeholder`, field.ph),
          options: options.length > 0 ? options : undefined,
          columns: cells.length > 0 ? cells : undefined,
          add: type === "repeater" ? optional(`${here}.add`, field.add) : undefined,
        };
      },
    );

  const block = (entry, at) => {
    const base = {
      title: optional(`${at}.title`, entry.title),
      note: optional(`${at}.note`, entry.note),
      // The design's grid is twelve wide: six or fewer is half of the column.
      width: typeof entry.span === "number" && entry.span <= 6 ? "half" : undefined,
    };
    const own = [...(entry.add ? [entry.add] : []), ...(entry.actions ?? [])];
    if (!DRAWN_BLOCKS.has(entry.type)) {
      return {
        type: "custom",
        design: entry.type,
        ...base,
        actions: actions(`${at}.actions`, own),
      };
    }
    if (entry.type === "form") {
      // The design puts a form's button in the block's corner where the form
      // has only one thing to do.
      const submit = entry.submit ?? (own.length === 1 ? own.shift() : undefined);
      return {
        type: "form",
        ...base,
        actions: actions(`${at}.actions`, own),
        fields: fields(`${at}.fields`, entry.fields),
        submit: one(`${at}.submit`, submit),
      };
    }
    const shared = { ...base, actions: actions(`${at}.actions`, own) };
    const facts = (key, rows) =>
      each(
        `${at}.${key}`,
        rows,
        (row) => slug(english(row.label)),
        (row, here) => ({ label: text(`${here}.label`, row.label), kind: kind(here, row.type) }),
      );
    switch (entry.type) {
      case "fields":
        return {
          type: "fields",
          ...shared,
          rows: facts(
            "rows",
            (entry.rows ?? []).map(([label, , type]) => ({ label, type })),
          ),
        };
      case "stats":
        return { type: "stats", ...shared, items: facts("items", entry.items) };
      case "table": {
        const drawn = columns(`${at}.columns`, entry.cols);
        // The design's `add` is the link at the foot of the table's card. It is
        // the first of the block's actions, under the id `each` gave it there.
        const added = entry.add && (slug(english(entry.add.label)) || "item");
        const footId = added && (recipe.ids?.[`${at}.actions.${added}`] ?? added);
        const open = entry.open && !omitted(`${at}.open`) ? entry.open : undefined;
        if (open) targets.push({ at, to: open });
        return {
          type: "table",
          ...shared,
          columns: drawn,
          card: card(at, entry, drawn),
          rowActions: actions(`${at}.rowActions`, entry.rowActions),
          open,
          foot: footId && shared.actions?.[0]?.id === footId ? footId : undefined,
        };
      }
      case "timeline":
        return { type: "timeline", ...shared };
      case "callout":
        return {
          type: "callout",
          ...shared,
          tone: TONES[entry.tone] ?? "info",
          body: optional(`${at}.body`, entry.body),
          action: one(`${at}.action`, entry.action),
        };
      default:
        return {
          type: "list",
          ...shared,
          items: each(
            `${at}.items`,
            entry.items,
            (item) => slug(english(item.title)),
            (item, here) => ({
              label: text(`${here}.label`, item.title),
              description: optional(`${here}.description`, item.sub),
              icon: icon(here, item.icon),
              action: one(`${here}.action`, item.action),
            }),
          ),
        };
    }
  };
  const blocks = (at, entries) =>
    each(at, entries, (entry) => slug(english(entry.title)) || entry.type, block);

  const backOf = (at, back) => {
    const own = (recipe.back ?? []).find((one) => one.at === at);
    if (!own) return back?.replace(/^view:/, "");
    usedBack.add(at);
    if (!own.why?.trim())
      errors.push(`convert.json: "${at}" leads back elsewhere without a reason`);
    if (!spec.views[own.to])
      errors.push(`convert.json: "back" leads to "${own.to}", which is not a view`);
    return own.to;
  };

  const view = (entry, at, id) => {
    const path = recipe.paths?.[id];
    if (!path) errors.push(`${at}: say where it lives in "paths"`);
    // A record is called by its own name, and the spec's title is a sample of one.
    // Drawn by hand it has no record to be called by, so "text" may name it.
    const spoken = (part) => entry.kind !== "detail" || recipe.text?.[`${at}.${part}`];
    const named = entry.title && spoken("title");
    const base = {
      kind: entry.kind,
      title: named ? text(`${at}.title`, entry.title) : "title",
      subtitle: spoken("subtitle") ? optional(`${at}.subtitle`, entry.sub) : undefined,
      path,
      back: backOf(at, entry.back),
      actions: actions(`${at}.actions`, entry.actions),
    };
    const byHand = (recipe.custom ?? []).find((one) => one.at === at);
    if (byHand) {
      usedCustom.add(at);
      if (!byHand.why?.trim())
        errors.push(`convert.json: "${at}" is drawn by hand without a reason`);
      return {
        ...base,
        kind: "custom",
        submit: entry.submit
          ? { id: "submit", ...action(entry.submit, `${at}.submit`) }
          : undefined,
      };
    }
    const above = entry.kind === "detail" && entry.callout && !omitted(`${at}.callout`);
    for (const part of [
      ...(above || entry.kind === "list" ? [] : ["callout"]),
      ...(entry.kind === "list" ? [] : ["bulk"]),
      "views",
      "secondary",
      "nav",
    ]) {
      if (entry[part] && !omitted(`${at}.${part}`))
        errors.push(
          `${at}.${part}: nothing draws this yet. Leave it out with a reason, or add it.`,
        );
    }
    switch (entry.kind) {
      case "list": {
        const filters = each(
          `${at}.filters`,
          entry.filters,
          (filter) => slug(english(filter.k)),
          (filter, here) => ({ label: text(`${here}.label`, filter.k) }),
        );
        const open = entry.open && !omitted(`${at}.open`) ? entry.open : undefined;
        if (open) targets.push({ at, to: open });
        const search = optional(`${at}.search`, entry.search);
        const drawn = columns(`${at}.columns`, entry.cols);
        return {
          ...base,
          search,
          filters: filters.length > 0 ? filters : undefined,
          columns: drawn,
          card: card(at, entry, drawn),
          more: actions(`${at}.more`, entry.more),
          rowActions: actions(`${at}.rowActions`, entry.rowActions),
          // The bar over the rows asks and reports, so no act leads to a dialog.
          bulk: actions(
            `${at}.bulk`,
            entry.bulk?.map((act) => ({ ...act, to: undefined })),
          ),
          open,
          callout:
            entry.callout && !omitted(`${at}.callout`)
              ? {
                  tone: TONES[entry.callout.tone] ?? "info",
                  body: text(`${at}.callout.body`, entry.callout.body),
                }
              : undefined,
          empty: {
            title: text(`${at}.empty.title`, entry.empty?.title),
            body: optional(`${at}.empty.body`, entry.empty?.body),
            icon: icon(at, entry.empty?.icon),
            action: one(`${at}.empty.action`, entry.empty?.action),
          },
        };
      }
      case "detail":
      case "blocks":
        return {
          ...base,
          more: actions(`${at}.more`, entry.more),
          callout: above
            ? { id: "callout", ...block({ ...entry.callout, type: "callout" }, `${at}.callout`) }
            : undefined,
          tabs: each(
            `${at}.tabs`,
            // One without tabs is a page of one, and nothing draws the tab.
            entry.tabs ?? [{ label: ["همه", "All"], main: entry.blocks }],
            (tab) => slug(english(tab.label)),
            (tab, here) => {
              const link = (recipe.links ?? []).find((one) => one.at === here);
              if (link) {
                usedLinks.add(here);
                if (!link.why?.trim())
                  errors.push(`convert.json: "${here}" leads elsewhere without a reason`);
                if (!link.href?.startsWith("/"))
                  errors.push(`convert.json: "${here}" needs an "href" in the panel`);
                if (!link.op || !Object.hasOwn(operations, link.op))
                  errors.push(`convert.json: "${here}" needs the "op" its page reads`);
                // What the spec drew under it is that page's, which says it better.
                return {
                  label: text(`${here}.label`, tab.label),
                  href: link.href,
                  operation: operation(link.op),
                  main: [],
                };
              }
              const side = blocks(`${here}.side`, tab.side);
              return {
                label: text(`${here}.label`, tab.label),
                // A tab with no side may spell its blocks as a view does.
                main: blocks(`${here}.main`, tab.main ?? tab.blocks),
                side: side.length > 0 ? side : undefined,
              };
            },
          ),
        };
      case "form": {
        const side = blocks(`${at}.side`, entry.side);
        return {
          ...base,
          editPath: recipe.editPaths?.[id],
          // What an edit does besides saving: disable, back to draft, delete.
          more: actions(`${at}.more`, entry.more),
          sections: each(
            `${at}.sections`,
            entry.sections,
            (section) => slug(english(section.title)),
            (section, here) => ({
              title: text(`${here}.title`, section.title),
              description: optional(`${here}.description`, section.desc),
              fields: fields(`${here}.fields`, section.fields),
            }),
          ),
          side: side.length > 0 ? side : undefined,
          submit: { id: "submit", ...action(entry.submit, `${at}.submit`) },
        };
      }
      default:
        errors.push(`${at}: no view kind called "${entry.kind}"`);
        return base;
    }
  };

  const dialog = (entry, at) => {
    const drawn = entry.blocks?.length && !omitted(`${at}.blocks`) ? entry.blocks : [];
    const design = drawn.map((part) => part.type);
    if (entry.dry && !omitted(`${at}.dry`))
      errors.push(`${at}.dry: nothing draws this yet. Leave it out with a reason, or add it.`);
    // One that only shows something still has the button that closes it.
    const confirm = entry.noConfirm ? { label: ["بستن", "Close"] } : entry.confirm;
    const own = entry.fields && omitted(`${at}.fields`) ? [] : fields(`${at}.fields`, entry.fields);
    return {
      kind: own.length === 0 && design.length === 0 ? "confirm" : "form",
      tone: entry.tone === "bad" ? "danger" : undefined,
      icon: icon(at, entry.icon),
      title: text(`${at}.title`, entry.title),
      body: optional(`${at}.body`, entry.body),
      callout:
        entry.callout && !omitted(`${at}.callout`)
          ? {
              tone: TONES[entry.callout.tone] ?? "info",
              body: text(`${at}.callout.body`, entry.callout.body),
            }
          : undefined,
      fields: own.length > 0 ? own : undefined,
      design: design.length > 0 ? design : undefined,
      typed: entry.typed && !omitted(`${at}.typed`) ? true : undefined,
      confirm: { id: "confirm", ...action(confirm, `${at}.confirm`) },
      toast: optional(`${at}.toast`, entry.toast),
    };
  };

  /* ---- The contract, before anything is left out ------------------------ */

  const known = (name) => Object.hasOwn(operations, name);
  for (const name of spec.ops ?? []) {
    // One the recipe leaves out may be one the contract never had.
    if (!omitted(`ops.${name}`) && !known(name))
      errors.push(`ops: the contract has no operation "${name}"`);
  }
  for (const { at, op, perm } of operationsNamed(spec)) {
    if (!known(op)) {
      errors.push(`${at}: the contract has no operation "${op}"`);
      continue;
    }
    const access = operations[op].access;
    // For a "target" the permission is that of the record it is asked about, which the
    // contract cannot name.
    if (perm && access?.kind !== "target") {
      const held = access?.permission ?? access?.capability ?? access?.kind ?? "nothing";
      const settled = (recipe.perms ?? []).find((entry) => entry.at === at);
      if (settled) {
        usedPerms.add(at);
        if (!settled.why?.trim())
          errors.push(`convert.json: "${at}" has another permission without a reason`);
      } else if (held !== perm)
        errors.push(`${at}: the spec wants "${perm}" for ${op}, the contract says "${held}"`);
    }
  }

  /* ---- The page --------------------------------------------------------- */

  const title = text("title", spec.title);
  const views = {};
  for (const [id, entry] of Object.entries(spec.views ?? {})) {
    if (!omitted(`views.${id}`)) views[id] = view(entry, `views.${id}`, id);
  }
  const dialogs = {};
  for (const [id, entry] of Object.entries(spec.dialogs ?? {})) {
    if (!omitted(`dialogs.${id}`)) dialogs[id] = dialog(entry, `dialogs.${id}`);
  }
  for (const [key, pair] of Object.entries(recipe.words ?? {})) words(`words.${key}`, pair);
  // The dots nest, so one key cannot be both a word and a group of them.
  for (const at of Object.keys(messages.en)) {
    if (Object.keys(messages.en).some((other) => other.startsWith(`${at}.`)))
      errors.push(`${at}: is a word and also the start of others. Give one of them another key.`);
  }

  for (const { at, to } of targets) {
    const [where, id] = to.split(":");
    const place = where === "view" ? views : where === "dialog" ? dialogs : {};
    if (!Object.hasOwn(place, id)) errors.push(`${at}: goes to "${to}", which is not on the page`);
  }
  for (const name of spec.ops ?? []) {
    if (!omitted(`ops.${name}`)) usedOperations.add(name);
    else if (usedOperations.has(name)) errors.push(`ops.${name} is left out and still used`);
  }
  for (const name of usedOperations) {
    if (operations[name]?.experimental)
      warnings.push(`${name} is experimental: the panel offers it to nobody until it is accepted`);
  }

  const stale = (what, entries, used) => {
    for (const entry of entries)
      if (!used.has(entry))
        errors.push(`convert.json: "${what}" names "${entry}", which is not there`);
  };
  stale(
    "omit",
    (recipe.omit ?? []).map((entry) => entry.at),
    usedOmit,
  );
  stale(
    "custom",
    (recipe.custom ?? []).map((entry) => entry.at),
    usedCustom,
  );
  stale(
    "kinds",
    (recipe.kinds ?? []).map((entry) => entry.at),
    usedKinds,
  );
  stale(
    "perms",
    (recipe.perms ?? []).map((entry) => entry.at),
    usedPerms,
  );
  stale(
    "back",
    (recipe.back ?? []).map((entry) => entry.at),
    usedBack,
  );
  stale(
    "links",
    (recipe.links ?? []).map((entry) => entry.at),
    usedLinks,
  );
  stale("text", Object.keys(recipe.text ?? {}), usedText);
  stale("ids", Object.keys(recipe.ids ?? {}), usedIds);
  for (const entry of recipe.omit ?? []) {
    if (!entry.why?.trim()) errors.push(`convert.json: "${entry.at}" is left out without a reason`);
  }

  return {
    config: {
      id: spec.id,
      nav: spec.nav ?? undefined,
      title,
      operations: [...usedOperations].sort().map((name) => `$operation:${name}`),
      views,
      dialogs,
    },
    messages,
    operations: [...usedOperations].sort(),
    errors,
    warnings,
  };
}

/** The config as the module the app imports. */
export function configSource({ config, operations }) {
  const body = JSON.stringify(config, null, 2).replace(/"\$operation:(\w+)"/g, "$1");
  return `/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
${operations.map((name) => `  ${name},`).join("\n")}
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = ${body};
`;
}

/** `{ "a.b": "x" }` → `{ a: { b: "x" } }`, which is how next-intl reads keys. */
export function nested(flat) {
  const out = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split(".");
    const last = parts.pop();
    let node = out;
    for (const part of parts) node = node[part] ??= {};
    node[last] = value;
  }
  return out;
}

/** The names `PAGE_ICONS` declares, read from its source: this runs without a bundler. */
export function iconNames(source) {
  const map = /PAGE_ICONS = \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? "";
  return new Set([...map.matchAll(/^\s+(\w+):/gm)].map((match) => match[1]));
}

async function main() {
  const [path] = process.argv.slice(2);
  if (!path) {
    console.error("Usage: node scripts/convert-screen.mjs <path/to/spec.json>");
    process.exit(2);
  }
  const spec = JSON.parse(readFileSync(path, "utf8"));
  const folder = join("src/screens", spec.id);
  const recipePath = join(folder, "convert.json");
  if (!existsSync(recipePath)) {
    console.error(
      `\n${recipePath} does not exist. Start it with where each view lives:\n\n` +
        JSON.stringify(
          { paths: Object.fromEntries(Object.keys(spec.views).map((id) => [id, `/${spec.id}`])) },
          null,
          2,
        ),
    );
    process.exit(1);
  }

  const recipe = JSON.parse(readFileSync(recipePath, "utf8"));
  const operations = await import("../src/lib/api/generated/quarkino-operations.ts");
  const icons = iconNames(readFileSync("src/lib/pages/icons.tsx", "utf8"));
  const page = convertScreen(spec, recipe, { operations, icons });

  for (const warning of page.warnings) console.warn(`  note  ${warning}`);
  if (page.errors.length > 0) {
    console.error(`\n${spec.id} was not converted:\n`);
    for (const error of page.errors) console.error(`  ${error}`);
    process.exit(1);
  }

  const { format, resolveConfig } = await import("prettier");
  const style = (await resolveConfig("package.json")) ?? {};
  const out = join(folder, "config.ts");
  writeFileSync(out, await format(configSource(page), { ...style, parser: "typescript" }));
  for (const locale of ["en", "fa"]) {
    const file = `messages/${locale}.json`;
    const all = JSON.parse(readFileSync(file, "utf8"));
    all.screens = { ...all.screens, [spec.id]: nested(page.messages[locale]) };
    writeFileSync(file, await format(JSON.stringify(all, null, 2), { ...style, parser: "json" }));
  }

  console.log(`\n  ${out}, and screens.${spec.id} in both message files.`);
  if (recipe.omit?.length) {
    console.log("\n  Left out:");
    for (const entry of recipe.omit) console.log(`    ${entry.at}: ${entry.why}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
