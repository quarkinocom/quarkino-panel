/**
 * The converter, on specs small enough to read.
 *
 * What it refuses matters more than what it writes: a spec naming an operation
 * the contract does not have must never become a page.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  configSource,
  convertScreen,
  iconNames,
  nested,
  orthography,
  slug,
} from "../../scripts/convert-screen.mjs";

const operations = {
  listThings: {
    id: "listThings",
    method: "GET",
    path: "/things",
    access: { kind: "permission", permission: "things.list" },
  },
  removeThing: {
    id: "removeThing",
    method: "DELETE",
    path: "/things/{id}",
    access: { kind: "permission", permission: "things.delete" },
  },
};
const byTarget = {
  ...operations,
  removeThing: { ...operations.removeThing, access: { kind: "target" } },
};
const icons = new Set(["plus", "trash"]);

const spec = () => ({
  id: "things",
  title: ["چیزها", "Things"],
  ops: ["listThings", "removeThing"],
  views: {
    list: {
      kind: "list",
      title: ["چیزها", "Things"],
      cols: [{ k: "n", label: ["نام", "Name"], type: "title" }],
      rows: [{ n: "A sample nobody should see" }],
      rowActions: [
        {
          label: ["حذف", "Remove"],
          icon: "trash",
          tone: "bad",
          op: "removeThing",
          perm: "things.delete",
        },
      ],
      empty: { title: ["چیزی نیست", "No things"] },
    },
  },
});
const recipe = (more: object = {}) => ({ paths: { list: "/things" }, ...more });
const convert = (given: object, own: object = recipe()) =>
  convertScreen(given, own, { operations, icons });

test("a spec becomes a config and its words, and its sample rows become nothing", () => {
  const page = convert(spec());
  assert.deepEqual(page.errors, []);
  const source = configSource(page);
  assert.match(source, /"operation": removeThing/);
  assert.match(source, /"path": "\/things"/);
  assert.doesNotMatch(source + JSON.stringify(page.messages), /sample nobody/);
  const words = nested(page.messages.fa) as { title: string };
  assert.equal(words.title, "چیزها");
});

test("an operation the contract does not have stops it", () => {
  const bad = spec();
  bad.views.list.rowActions[0]!.op = "explodeThing";
  assert.match(convert(bad).errors.join("\n"), /no operation "explodeThing"/);
});

test("a permission the contract disagrees with stops it, unless the target decides", () => {
  const other = spec();
  other.views.list.rowActions[0]!.perm = "things.edit";
  assert.match(convert(other).errors.join(), /wants "things.edit" for removeThing/);
  const at = "views.list.rowActions.0";
  assert.deepEqual(convert(other, recipe({ perms: [{ at, why: "A slip." }] })).errors, []);
  assert.match(
    convert(other, recipe({ perms: [{ at }] })).errors.join(),
    /another permission without a reason/,
  );
  const page = convertScreen(other, recipe(), { operations: byTarget, icons });
  assert.deepEqual(page.errors, []);
});

test("a phone's card keeps its columns, and loses one that is left out", () => {
  const cards = spec();
  const more = { k: "s", label: ["وضعیت", "State"], type: "chip" };
  const list = {
    ...cards.views.list,
    cols: [...cards.views.list.cols, more],
    card: { title: "n", chip: "s", end: "s" },
  };
  const given = { ...cards, views: { list } };
  const drawn = (own?: object) => {
    const { errors, config } = convert(given, own);
    assert.deepEqual(errors, []);
    return JSON.parse(
      JSON.stringify((config.views as unknown as { list: { card: object } }).list.card),
    );
  };
  assert.deepEqual(drawn(), { title: "n", chips: ["s"], end: "s" });
  const ids = { "views.list.columns.n": "name" };
  assert.deepEqual(drawn(recipe({ ids })), { title: "name", chips: ["s"], end: "s" });
  const omit = [{ at: "views.list.columns.s", why: "The contract has no state." }];
  assert.deepEqual(drawn(recipe({ omit })), { title: "n" });

  const wrong = { ...cards, views: { list: { ...list, card: { title: "x" } } } };
  assert.match(convert(wrong).errors.join("\n"), /there is no column "x"/);
});

test("a word to type is asked for, and a record's callout stands above its tabs", () => {
  const given = {
    ...spec(),
    views: {
      ...spec().views,
      detail: {
        kind: "detail",
        callout: { tone: "warn", title: ["هشدار", "Mind this"] },
        tabs: [{ label: ["شرح", "About"], main: [{ type: "timeline" }] }],
      },
    },
    dialogs: {
      remove: {
        type: "confirm",
        typed: "a sample",
        title: ["حذف", "Remove"],
        confirm: { label: ["حذف", "Remove"], op: "removeThing" },
      },
    },
  };
  const own = recipe({ paths: { list: "/things", detail: "/things/[id]" } });
  const { errors, config } = convert(given, own);
  assert.deepEqual(errors, []);
  const { views, dialogs } = config as unknown as {
    views: { detail: { callout: { id: string; type: string; tone: string } } };
    dialogs: { remove: { typed?: boolean } };
  };
  const { id, type, tone } = views.detail.callout;
  assert.deepEqual([id, type, tone], ["callout", "callout", "warning"]);
  assert.equal(dialogs.remove.typed, true);
});

test("a field keeps its width and what stands before its address", () => {
  const field = { k: "slug", label: ["نشانی", "Address"], type: "slug", w: "half", prefix: "/s/" };
  const form = {
    kind: "form",
    title: ["چیز تازه", "New thing"],
    sections: [{ title: ["شناسه", "Identity"], fields: [field, { ...field, k: "b", w: "full" }] }],
    submit: { label: ["ساخت", "Create"], op: "removeThing" },
  };
  const own = recipe({ paths: { list: "/things", form: "/things/new" } });
  const { errors, config } = convert({ ...spec(), views: { ...spec().views, form } }, own);
  assert.deepEqual(errors, []);
  const { sections } = (config.views as unknown as { form: { sections: { fields: object[] }[] } })
    .form;
  const [first, second] = JSON.parse(JSON.stringify(sections[0]!.fields)) as object[];
  assert.deepEqual(first, {
    id: "slug",
    label: "views.form.sections.identity.fields.slug.label",
    kind: "slug",
    width: "half",
    prefix: "/s/",
  });
  assert.ok(!Object.hasOwn(second!, "width"));
});

test("a repeater keeps its columns and its button, and none of its sample rows", () => {
  const given = spec() as ReturnType<typeof spec> & { dialogs: object };
  given.dialogs = {
    edit: {
      title: ["ویرایش", "Edit"],
      confirm: { label: ["ذخیره", "Save"] },
      fields: [
        {
          k: "parts",
          type: "repeater",
          label: ["اجزا", "Parts"],
          cols: [["کلید", "Key"]],
          rows: [["a sample nobody should see"]],
          add: ["افزودن", "Add"],
        },
      ],
    },
  };
  const page = convert(given);
  assert.deepEqual(page.errors, []);
  const { edit } = page.config.dialogs as Record<string, { fields: object[] }>;
  const at = "dialogs.edit.fields.parts";
  assert.deepEqual(JSON.parse(JSON.stringify(edit!.fields[0])), {
    id: "parts",
    label: `${at}.label`,
    kind: "repeater",
    columns: [{ id: "key", label: `${at}.columns.key.label` }],
    add: `${at}.add`,
  });
  assert.doesNotMatch(JSON.stringify(page.messages), /sample nobody/);
});

test("one that is only listed may be left out with a reason", () => {
  const more = { ...spec(), ops: [...spec().ops, "explodeThing"] };
  assert.match(convert(more).errors.join("\n"), /no operation "explodeThing"/);
  const omit = [{ at: "ops.explodeThing", why: "The contract has no such thing." }];
  assert.deepEqual(convert(more, recipe({ omit })).errors, []);
});

test("so does a permission the contract disagrees with", () => {
  const bad = spec();
  bad.views.list.rowActions[0]!.perm = "things.edit";
  assert.match(convert(bad).errors.join("\n"), /wants "things.edit".*says "things.delete"/);
});

test("and an icon, a cell or a target nothing draws", () => {
  const bad = spec();
  Object.assign(bad.views.list.rowActions[0]!, { icon: "unicorn", to: "dialog:gone" });
  bad.views.list.cols[0]!.type = "hologram";
  const said = convert(bad).errors.join("\n");
  assert.match(said, /unicorn/);
  assert.match(said, /hologram/);
  assert.match(said, /dialog:gone/);
});

test("a view with no address, and a decision about something gone, are said", () => {
  const said = convert(spec(), {
    omit: [{ at: "views.list.columns.zzz", why: "It was there once." }],
  }).errors.join("\n");
  assert.match(said, /say where it lives/);
  assert.match(said, /zzz.*not there/);
});

test("a part left out needs a reason, and is gone with one", () => {
  const at = "views.list.rowActions.remove";
  assert.match(convert(spec(), recipe({ omit: [{ at }] })).errors.join("\n"), /without a reason/);
  const page = convert(spec(), recipe({ omit: [{ at, why: "Not yet." }] }));
  assert.deepEqual(page.errors, []);
  assert.doesNotMatch(JSON.stringify(page.messages), /Remove/);
});

/** The parts of a converted view these look at. */
type Drawn = Record<string, { back?: string; actions?: { to?: string }[] }>;

test("a view drawn with another one leads there, and needs a reason", () => {
  const two = {
    ...spec(),
    views: {
      list: { ...spec().views.list, actions: [{ label: ["ویرایش", "Edit"], to: "view:edit" }] },
      edit: { kind: "form" },
    },
  };
  const same = [{ at: "edit", as: "list", why: "One page has both." }];
  const { config, errors } = convert(two, recipe({ same }));
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(config.views), ["list"]);
  assert.equal((config.views as Drawn).list!.actions![0]!.to, "view:list");
  assert.match(
    convert(two, recipe({ same: [{ at: "edit", as: "list" }] })).errors.join("\n"),
    /without a reason/,
  );
  assert.match(convert(spec(), recipe({ same })).errors.join("\n"), /which are not both views/);
});

test("a view may lead back to another than the spec's, with a reason", () => {
  const { back, ...list } = spec().views.list as Record<string, unknown>;
  void back;
  const two = { ...spec(), views: { list, other: { ...list, back: "view:nowhere" } } };
  const paths = { list: "/system/things", other: "/system/others" };
  const { config } = convert(
    two,
    recipe({ paths, back: [{ at: "views.other", to: "list", why: "It has no parent here." }] }),
  );
  assert.equal((config.views as Drawn).other!.back, "list");
  assert.match(
    convert(two, recipe({ paths, back: [{ at: "views.other", to: "list" }] })).errors.join("\n"),
    /without a reason/,
  );
});

test("a word that is also a group of words would lose the group, and is said", () => {
  const words = { level: ["سطح", "Level"], "level.TOP": ["بالا", "Top"] };
  assert.match(convert(spec(), recipe({ words })).errors.join("\n"), /words\.level: is a word and/);
});

test("a link written out is not a placeholder, and a bracket left in a sentence is", () => {
  const link = {
    help: ["[عنوان](https://نشانی) پیوند است.", "[label](https://address) is a link."],
  };
  assert.deepEqual(convert(spec(), recipe({ words: link })).errors, []);
  const sample = { help: ["برای [نام] بفرست.", "Send to [name]."] };
  assert.match(
    convert(spec(), recipe({ words: sample })).errors.join("\n"),
    /words\.help: "\[نام\]" is a placeholder/,
  );
});

test("a field drawn as another kind says why, and loses the options it cannot show", () => {
  const given = spec() as ReturnType<typeof spec> & { dialogs: object };
  given.dialogs = {
    edit: {
      title: ["ویرایش", "Edit"],
      confirm: { label: ["ذخیره", "Save"] },
      fields: [
        { k: "tags", type: "signature", label: ["برچسب", "Tags"], options: [["یک", "One"]] },
      ],
    },
  };
  assert.match(convert(given).errors.join(), /nothing draws a "signature" field/);
  const at = "dialogs.edit.fields.tags";
  const page = convert(given, recipe({ kinds: [{ at, kind: "textarea", why: "One a line." }] }));
  assert.deepEqual(page.errors, []);
  const { edit } = page.config.dialogs as Record<string, { fields: { options?: unknown }[] }>;
  assert.equal(edit!.fields[0]!.options, undefined);
  const silent = convert(given, recipe({ kinds: [{ at, kind: "textarea" }] }));
  assert.match(silent.errors.join(), /without a reason/);
  const gone = convert(spec(), recipe({ kinds: [{ at, kind: "textarea", why: "One." }] }));
  assert.match(gone.errors.join(), /names "dialogs.edit.fields.tags"/);
});

test("what the spec forgot is put in with a reason, and the spec is left as it was", () => {
  const given = spec();
  const entry = { k: "s", label: ["وضعیت", "State"], type: "chip" };
  const why = "The contract has it.";
  const page = convert(given, recipe({ add: [{ to: "views.list.cols", index: 0, entry, why }] }));
  assert.deepEqual(page.errors, []);
  assert.match(configSource(page), /"id": "s"[^]*"id": "n"/);
  assert.equal(given.views.list.cols.length, 1);
  const silent = convert(given, recipe({ add: [{ to: "views.list.cols", entry }] }));
  assert.match(silent.errors.join(), /without a reason/);
  const lost = convert(given, recipe({ add: [{ to: "views.gone.cols", entry, why }] }));
  assert.match(lost.errors.join(), /not a list/);
});

test("a list a view may go without is started by the first thing put in it", () => {
  const entry = { k: ["خاموش‌ها", "Switched off"], v: ["—", "—"] };
  const add = [{ to: "views.list.filters", entry, why: "The contract has it." }];
  const page = convert(spec(), recipe({ add }));
  assert.deepEqual(page.errors, []);
  assert.match(configSource(page), /"id": "switched-off"/);
});

test("a dialog the spec forgot is put in by its name", () => {
  const page = convert(
    spec(),
    recipe({
      add: [
        {
          to: "dialogs",
          key: "sure",
          entry: { title: ["مطمئنید؟", "Sure?"], confirm: { label: ["بله", "Yes"] } },
          why: "Nothing asks.",
        },
      ],
    }),
  );
  assert.deepEqual(page.errors, []);
  assert.deepEqual(Object.keys(page.config.dialogs), ["sure"]);
});

test("an act on many rows stands over them, and opens no dialog of its own", () => {
  const given = spec();
  const page = convert({
    ...given,
    views: {
      list: {
        ...given.views.list,
        bulk: [{ label: ["حذف", "Remove"], icon: "trash", tone: "bad", to: "dialog:bulk" }],
      },
    },
  });
  assert.deepEqual(page.errors, []);
  const [act] = (page.config.views as { list: { bulk: { id: string; to?: string }[] } }).list.bulk;
  assert.equal(act!.id, "remove");
  assert.equal(act!.to, undefined);
});

test("a dialog's part nothing draws stops it until it is left out", () => {
  const given = spec() as Record<string, unknown>;
  given.dialogs = {
    remove: {
      title: ["حذف؟", "Remove?"],
      typed: true,
      dry: ["یک چیز", "One thing"],
      confirm: { label: ["حذف", "Remove"], op: "removeThing" },
    },
    look: {
      title: ["چیز", "Thing"],
      blocks: [{ type: "fields", rows: [] }],
      noConfirm: true,
    },
  };
  assert.match(convert(given).errors.join("\n"), /dialogs\.remove\.dry/);

  const { config, messages, errors } = convert(
    given,
    recipe({
      omit: [{ at: "dialogs.remove.dry", why: "Nothing counts them." }],
      text: { "dialogs.remove.body": ["برنمی‌گردد.", "It does not come back."] },
    }),
  );
  assert.deepEqual(errors, []);
  assert.match(JSON.stringify(config), /"remove":\{"kind":"confirm"/);
  // Words of our own, where the design had none.
  assert.match(JSON.stringify(messages.en), /It does not come back\./);
  // One that only shows something has a button that closes it.
  assert.match(JSON.stringify(messages.en), /"dialogs\.look\.confirm\.label":"Close"/);
});

test("ids come from the English words, and icon names from the map", () => {
  assert.equal(slug("Make default!"), "make-default");
  assert.deepEqual(
    [...iconNames("export const PAGE_ICONS = {\n  bell: Bell,\n  key: Key,\n} as const;")],
    ["bell", "key"],
  );
});

test("Persian words get the spelling the panel's copy is held to", () => {
  assert.equal(orthography("تایید همه\u200cی کدها"), "تأیید همهٔ کدها");
  assert.equal(orthography("خانه\u200cیکی"), "خانه\u200cیکی");
});

test("an action may call another operation than the spec names, with a reason", () => {
  const other = spec();
  other.views.list.rowActions[0]!.op = "listThings";
  const at = "views.list.rowActions.0";
  assert.match(convert(other).errors.join(), /wants "things.delete" for listThings/);
  const ops = [{ at, op: "removeThing", why: "Removing is what it does." }];
  const page = convert(other, recipe({ ops }));
  assert.deepEqual(page.errors, []);
  assert.match(configSource(page), /"operation": removeThing/);
  assert.equal(other.views.list.rowActions[0]!.op, "listThings");
  const silent = convert(other, recipe({ ops: [{ at, op: "removeThing" }] }));
  assert.match(silent.errors.join(), /another operation without a reason/);
  const gone = convert(
    other,
    recipe({ ops: [{ at: "views.list.rowActions.9", op: "x", why: "." }] }),
  );
  assert.match(gone.errors.join(), /names no operation there/);
});

test("a column may be drawn as another kind, and a tab's blocks are its main", () => {
  const given = {
    ...spec(),
    views: {
      ...spec().views,
      hub: {
        kind: "blocks",
        title: ["خانه", "Home"],
        tabs: [
          {
            label: ["همه", "All"],
            blocks: [
              {
                type: "table",
                title: ["ردیف‌ها", "Rows"],
                cols: [{ k: "w", label: ["دوره", "Period"], type: "date" }],
              },
            ],
          },
        ],
      },
    },
  };
  const at = "views.hub.tabs.all.main.rows.columns.w";
  const own = recipe({ paths: { list: "/things", hub: "/" } });
  const kinds = [{ at, kind: "text", why: "Two dates in a phrase." }];
  const page = convert(given, { ...own, kinds });
  assert.deepEqual(page.errors, []);
  const source = configSource(page);
  assert.match(source, /"id": "w"[^}]*"kind": "text"/);
  assert.match(configSource(convert(given, own)), /"id": "w"[^}]*"kind": "date"/);
});

test("a tab that is another page becomes a link to it, and half-width blocks say so", () => {
  const given = {
    ...spec(),
    views: {
      ...spec().views,
      hub: {
        kind: "blocks",
        title: ["خانه", "Home"],
        tabs: [
          {
            label: ["همه", "All"],
            main: [
              { type: "callout", span: 6, title: ["یک", "One"], body: ["الف", "A"] },
              { type: "callout", span: 12, title: ["دو", "Two"], body: ["ب", "B"] },
            ],
          },
          {
            label: ["جای دیگر", "Elsewhere"],
            main: [{ type: "callout", body: ["نمونه", "A sample nobody should see"] }],
          },
        ],
      },
    },
  };
  const own = recipe({ paths: { list: "/things", hub: "/" } });
  const at = "views.hub.tabs.elsewhere";
  const links = [{ at, href: "/things", op: "listThings", why: "It has a page of its own." }];
  const page = convert(given, { ...own, links });
  assert.deepEqual(page.errors, []);
  const source = configSource(page);
  assert.match(
    source,
    /"id": "elsewhere",[^}]*"href": "\/things",\s*"operation": listThings,\s*"main": \[\]/,
  );
  assert.doesNotMatch(source, /sample nobody/);
  assert.match(source, /"id": "one",[^}]*"width": "half"/);
  assert.doesNotMatch(source, /"id": "two",[^}]*"width"/);

  const unexplained = convert(given, { ...own, links: [{ ...links[0], why: "" }] });
  assert.match(unexplained.errors.join("\n"), /leads elsewhere without a reason/);
  const stale = convert(given, { ...own, links: [{ ...links[0], at: "views.hub.tabs.nowhere" }] });
  assert.match(stale.errors.join("\n"), /"links" names "views.hub.tabs.nowhere"/);
});
