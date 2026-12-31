/**
 * The entries: a form whose fields the server describes, a save that sends only
 * what changed, a layout moved a step at a time, and a delete that is refused
 * while something still points here.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { MediaAsset } from "../../src/lib/media/policy.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import {
  compared,
  conditionMet,
  dataOf,
  excerpt,
  heldIn,
  idsIn,
  inheritedRows,
  inOrder,
  NOTHING_KNOWN,
  placed,
  shownValue,
  type TypeField,
} from "../../src/screens/entries/content.ts";
import {
  canPublish,
  languageName,
  priceState,
  translationBody,
  validity,
  type Entry,
  type Price,
} from "../../src/screens/entries/entries.ts";
import { unpublishedIn } from "../../src/screens/entries/ask-dialogs.tsx";
import { EntriesScreen } from "../../src/screens/entries/EntriesScreen.tsx";
// The screen loads its two forms when one is drawn. Loaded here first, so a
// test waits on the server's answer and not on the module being compiled.
import "../../src/screens/entries/ContentForm.tsx";
import "../../src/screens/entries/SpecsDialog.tsx";
import { entryBody, entryChanges, heldAround } from "../../src/screens/entries/entry-form.ts";
import {
  blocksOf,
  blockTo,
  blockUp,
  countIn,
  firstWords,
  placedColumns,
  placedRows,
  rowUp,
  type Layout,
} from "../../src/screens/entries/layout.ts";
import { priceBody, priceValues } from "../../src/screens/entries/prices.ts";
import {
  sheetBody,
  sheetErrors,
  sheetFields,
  sheetValues,
} from "../../src/screens/entries/specs.ts";
import { renderScreen } from "../support/screen.tsx";

const all = {
  permissions: [
    "content.*.*",
    "content_types.*",
    "taxonomy.*",
    "media.*",
    "roles.*",
    "currencies.*",
    "layout_templates.*",
    "membership_plans.*",
    "customer_groups.*",
  ],
};
const spring = { id: "ent_1" };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const reading: Reading = {
  locale: "en",
  words: (key, values) => (values ? `${key} ${Object.values(values).join("/")}` : key),
  money: (minor) => String(minor),
};

/** Opens the `⋯` that belongs to this name and chooses from it. */
async function choose(name: string, item: string) {
  const menu = (await screen.findAllByRole("button", { name: `Actions for ${name}` }))[0]!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
}

/* ---- What a type's fields hold ------------------------------------------ */

const field = (key: string, kind: string, more: Partial<TypeField> = {}): TypeField => ({
  key,
  type: kind,
  kind: "string",
  label: key,
  required: false,
  config: {},
  capabilities: {},
  ...more,
});
const cover = { id: "a1", originalName: "cover.jpg" } as MediaAsset;
const FIELDS = [
  field("summary", "TEXTAREA"),
  field("cover", "IMAGE"),
  field("day", "DATE"),
  field("place", "TEXT", { visibleWhen: { field: "in_person", equals: true } }),
  field("in_person", "BOOLEAN"),
  field("tags", "TAXONOMY"),
  field("one", "TAXONOMY", { config: { multiple: false } }),
  field("words", "NUMBER", { computedFrom: ["summary"] }),
  field("faqs", "GROUP", {
    config: {
      subFields: [
        { key: "question", type: "TEXT", label: "Question" },
        { key: "by", type: "REFERENCE", label: "By" },
      ],
    },
  }),
];
const STORED = {
  summary: "Before",
  cover: { assetId: "a1", alt: "A shop" },
  day: "2026-06-01T00:00:00.000Z",
  tags: ["t1"],
  one: "t2",
  words: 1,
  faqs: [{ question: "Why?", by: "e9" }],
  retired: "gone from the type",
};
const known = { ...NOTHING_KNOWN, assets: { a1: cover }, names: { e9: "Ada" } };

test("a form that was only opened has nothing to send", () => {
  const held = heldIn(FIELDS, STORED, known);
  assert.equal(held.cover, cover);
  assert.deepEqual(held.one, ["t2"]);
  assert.equal(dataOf(FIELDS, held, STORED, known), undefined);
  // An empty box is as good as none.
  assert.equal(dataOf(FIELDS, { ...held, place: "" }, STORED, known), undefined);
});

test("one change sends the rest back exactly as it came", () => {
  const held = heldIn(FIELDS, STORED, known);
  assert.deepEqual(dataOf(FIELDS, { ...held, summary: "After" }, STORED, known), {
    summary: "After",
    cover: STORED.cover,
    day: STORED.day,
    tags: ["t1"],
    one: "t2",
    faqs: STORED.faqs,
  });
  const sent = dataOf(
    FIELDS,
    { ...held, cover: { ...cover, id: "a2" }, one: [], in_person: true, place: "Vienna" },
    STORED,
    known,
  );
  assert.equal(sent?.cover, "a2");
  assert.equal(sent?.one, null);
  assert.equal(sent?.place, "Vienna");
  // What the server works out is never sent, and what is hidden is refused.
  assert.ok(!Object.hasOwn(sent!, "words"));
  assert.ok(!Object.hasOwn(dataOf(FIELDS, { ...held, summary: "x", place: "y" })!, "place"));
});

test("a condition is read as the server reads it", () => {
  assert.ok(conditionMet(null, {}));
  assert.ok(conditionMet({ field: "a", equals: null }, {}));
  assert.ok(conditionMet({ field: "a", equals: ["x"] }, { a: ["x"] }));
  assert.ok(!conditionMet({ field: "a", equals: "x" }, { a: ["x"] }));
});

test("the ids to be read are found inside the rows too", () => {
  assert.deepEqual(idsIn(FIELDS, STORED), { assets: ["a1"], entries: ["e9"] });
});

test("a refusal is put where the form has the field", () => {
  assert.deepEqual(placed({ "faqs[0].question": "Too long.", slug: "Taken." }, FIELDS), {
    "data.faqs.0.question": "Too long.",
    slug: "Taken.",
  });
});

test("a type's fields are read in upper case, the way core's registry does not write them", () => {
  const [body, group] = inOrder({
    fields: [
      { key: "body", type: "richtext", label: "Body" },
      {
        key: "rows",
        type: "group",
        label: "Rows",
        config: { subFields: [{ key: "a", type: "text" }], min: 1 },
      },
    ] as unknown as TypeField[],
    groups: [],
  } as unknown as Parameters<typeof inOrder>[0]);
  assert.equal(body!.type, "RICHTEXT");
  assert.equal(group!.type, "GROUP");
  assert.deepEqual(group!.config, { subFields: [{ key: "a", type: "TEXT" }], min: 1 });
  // A rich text read this way is shown without its markup.
  assert.equal(shownValue(body, "<p>Light</p>", reading), "Light");
});

test("a value is said in a line, whatever it is", () => {
  const say = (kind: string, raw: unknown, config = {}) =>
    shownValue(field("f", kind, { config }), raw, reading, known);
  assert.equal(say("TEXT", ""), null);
  assert.equal(say("BOOLEAN", false), "no");
  assert.equal(say("NUMBER", 1200), "1,200");
  assert.equal(say("IMAGE", { assetId: "a1" }), "cover.jpg");
  assert.equal(say("GALLERY", ["a1", "a2"]), "files 2");
  assert.equal(say("REFERENCE", "e9"), "Ada");
  assert.equal(say("TAXONOMY", ["t1"]), "terms 1");
  assert.equal(say("GROUP", STORED.faqs), "rows 1");
  assert.equal(say("RICHTEXT", "<p>Light <b>cotton</b></p>"), "Light cotton");
  assert.equal(say("SELECT", "r", { options: [{ value: "r", label: "Red" }] }), "Red");
  assert.equal(say("MULTISELECT", ["r", "b"]), "r and b");
  assert.equal(say("DATE", "2026-06-01"), "Jun 1, 2026");
  assert.equal(shownValue(undefined, { a: 1 }, reading), '{"a":1}');
  assert.equal(excerpt("a ".repeat(20), 5), "a a a…");
});

test("only what differs between two versions is shown", () => {
  const then = { title: "Old", slug: "s", data: { summary: "Before", place: "" } };
  const now = { title: "New", slug: "s", data: { summary: "Before" } };
  assert.deepEqual(compared(then, now, FIELDS, reading), [
    { key: "entry-title", label: "title", then: "Old", now: "New" },
  ]);
});

test("an empty value of an entry's own still wins over its parent's", () => {
  const rows = inheritedRows(
    { own: { summary: "" }, inherited: { summary: "Above", day: null, place: "Vienna" } },
    FIELDS,
    reading,
  );
  assert.deepEqual(
    rows.map(({ key, isOwn }) => [key, isOwn]),
    [
      ["summary", true],
      ["place", false],
    ],
  );
});

/* ---- What is around them ------------------------------------------------ */

const ENTRY: Entry = {
  id: "e1",
  title: "Spring",
  slug: "spring",
  seo: { title: "Old way", keywords: ["cotton"] },
  isTemplate: false,
  sortOrder: 0,
  visibleToRoleIds: ["r2", "r1"],
};

test("an edit sends the parts that changed, and keeps the rest of the SEO", () => {
  const held = heldAround(ENTRY);
  assert.deepEqual(entryChanges(held, undefined, ENTRY), {});
  assert.deepEqual(
    entryChanges(
      {
        basics: { title: "Spring ", slug: "spring-2" },
        seo: { metaTitle: "New", metaDescription: "", noindex: false },
        settings: { roles: ["r1", "r2"], isTemplate: true, sortOrder: 0 },
      },
      undefined,
      ENTRY,
    ),
    {
      slug: "spring-2",
      seo: { keywords: ["cotton"], metaTitle: "New", metaDescription: null, noindex: false },
      isTemplate: true,
    },
  );
  // Without the roles to choose from, the ones it has are not touched.
  assert.deepEqual(entryChanges({ ...held, settings: {} }, undefined, ENTRY), {});
});

test("a new entry leaves the order to the server unless somebody wrote one", () => {
  const values = { basics: { title: " New ", slug: "new" }, settings: { roles: [] } };
  assert.deepEqual(entryBody(values, undefined, { typeId: "t", locale: "fa" }), {
    contentTypeId: "t",
    locale: "fa",
    title: "New",
    slug: "new",
    data: {},
    seo: { metaTitle: null, metaDescription: null, noindex: false },
    isTemplate: false,
  });
});

const PRICE = { id: "p", currencyCode: "IRT", amountMinor: 1200, productUnitId: "u1" } as Price;

test("a price is sent whole, in the units of its own currency", () => {
  assert.equal(priceValues(PRICE, 0).amount, 1200);
  assert.deepEqual(priceBody({ currency: "EUR:2", amount: 12.5, validFrom: "" }, PRICE), {
    currencyCode: "EUR",
    amountMinor: 1250,
    compareAtMinor: null,
    priceListId: null,
    validFrom: null,
    validTo: null,
    productUnitId: "u1",
  });
});

test("a price says when it holds", () => {
  const day = "2026-06-01T12:00:00.000Z";
  const at = Date.parse(day);
  assert.equal(priceState({ ...PRICE, validFrom: day }, reading, at - 1).label, "price-later");
  assert.equal(priceState({ ...PRICE, validTo: day }, reading, at).label, "price-over");
  assert.equal(priceState({ ...PRICE, onSale: true }, reading, at).label, "price-sale");
  assert.equal(priceState(PRICE, reading, at).label, "price-now");
  assert.equal(validity(PRICE, reading), "always");
  assert.match(validity({ ...PRICE, validFrom: day }, reading), /^valid-from /);
  assert.match(validity({ ...PRICE, validTo: day }, reading), /^valid-until /);
  assert.match(validity({ ...PRICE, validFrom: day, validTo: day }, reading), /^valid-between /);
});

test("a translation is asked for the way the server tells the three apart", () => {
  assert.deepEqual(translationBody({ to: ["fa"], mode: "missing", only: ["", "body"] }), {
    targetLocales: ["fa"],
    only: ["body"],
  });
  assert.deepEqual(translationBody({ to: ["fa"], mode: "stale", only: ["body"] }), {
    targetLocales: ["fa"],
    staleOnly: true,
  });
  assert.deepEqual(translationBody({ to: ["fa"], mode: "overwrite" }), {
    targetLocales: ["fa"],
    force: true,
  });
});

test("a template is never published, and an odd language keeps its code", () => {
  assert.ok(canPublish({ status: "DRAFT" }));
  assert.ok(!canPublish({ status: "DRAFT", isTemplate: true }));
  assert.equal(languageName("fa", { locale: "en" }), "Persian");
  assert.equal(languageName("not a code", { locale: "en" }), "not a code");
});

/* ---- The layout --------------------------------------------------------- */

const column = (id: string, blockIds: string[] = [], sortOrder = 0) => ({
  id,
  blockIds,
  sortOrder,
  width: 6,
});
const LAYOUT: Layout = {
  version: "v1",
  rows: [
    {
      id: "r2",
      shape: "6-6",
      sortOrder: 1,
      depth: 0,
      parentBlockId: null,
      columns: [column("c3", [], 1), column("c2", ["b2", "b3"])],
    },
    {
      id: "r1",
      shape: "12",
      sortOrder: 0,
      depth: 0,
      parentBlockId: null,
      columns: [column("c1", ["b1"])],
    },
    {
      id: "r3",
      shape: "12",
      sortOrder: 0,
      depth: 1,
      parentBlockId: "b1",
      columns: [column("c4")],
    },
  ],
};

test("rows are read down the page, the inner ones after the row they are in", () => {
  const rows = placedRows(LAYOUT);
  assert.deepEqual(
    rows.map(({ id, number, outer }) => [id, number, outer]),
    [
      ["r1", 1, undefined],
      ["r3", 1, 1],
      ["r2", 2, undefined],
    ],
  );
  assert.equal(countIn(rows[2]!), 2);
  assert.deepEqual(rowUp(rows[2]!), {
    rowIds: ["r2", "r1"],
    parentBlockId: null,
    expectedVersion: "v1",
  });
});

test("a block moves within its column or to another, and no other column is sent", () => {
  const columns = placedColumns(placedRows(LAYOUT));
  assert.deepEqual(
    columns.map(({ id, number }) => [id, number]),
    [
      ["c1", 1],
      ["c4", 1],
      ["c2", 1],
      ["c3", 2],
    ],
  );
  const [, last] = blocksOf(columns[2]!, columns);
  assert.deepEqual(blockUp(last!), {
    columns: [{ columnId: "c2", blockIds: ["b3", "b2"] }],
    expectedVersion: "v1",
  });
  assert.deepEqual(blockTo(last!, "c1"), {
    columns: [
      { columnId: "c2", blockIds: ["b2"] },
      { columnId: "c1", blockIds: ["b1", "b3"] },
    ],
    expectedVersion: "v1",
  });
});

test("a block is known by the first words it says", () => {
  assert.equal(firstWords({ data: { size: 3, text: "<p>Hello there</p>" } }), "Hello there");
  assert.equal(firstWords({ data: {} }), null);
  assert.equal(firstWords(undefined), null);
});

/* ---- The spec sheet ----------------------------------------------------- */

test("a sheet goes back whole, without the values of what is off", () => {
  const key = (id: string, kind: "TEXT" | "NUMBER" | "GROUP", isActive = true) => ({
    id,
    key: id,
    label: id,
    type: kind,
    unit: null,
    options: [],
    config: {},
    sortOrder: 0,
    isActive,
  });
  const sheet = {
    formKey: "f",
    form: {
      id: "f",
      key: "f",
      name: "F",
      isActive: true,
      groups: [
        {
          id: "g1",
          name: "One",
          isActive: true,
          sortOrder: 0,
          keys: [
            key("a.b", "TEXT"),
            key("c", "NUMBER"),
            key("rows", "GROUP"),
            key("old", "TEXT", false),
          ],
        },
        { id: "g2", name: "Two", isActive: true, sortOrder: 1, keys: [key("d", "TEXT")] },
      ],
    },
    values: { "a.b": "x", c: 2, rows: [{ n: 1 }], old: "y", d: "z" },
    disabledGroupIds: [],
    disabledKeyIds: [],
    version: null,
  };
  const held = sheetValues(sheet) as Record<string, Record<string, unknown>>;
  assert.deepEqual(sheetBody(held, sheet), {
    values: { "a.b": "x", c: 2, rows: [{ n: 1 }], d: "z" },
    disabledGroupIds: [],
    disabledKeyIds: [],
    version: null,
  });
  const typed = { g0: { ...held.g0, "k1-on": false }, g1: { ...held.g1, on: false } };
  assert.deepEqual(sheetBody(typed, sheet), {
    values: { "a.b": "x", rows: [{ n: 1 }] },
    disabledGroupIds: ["g2"],
    disabledKeyIds: ["c"],
    version: null,
  });
  const drawn = sheetFields(sheet, typed, reading);
  assert.deepEqual(
    drawn.map(({ fields }) => fields?.map((one) => one.key)),
    [["on", "k0", "k0-on", "k1-on", "k2-on"], ["on"]],
  );
  assert.deepEqual(sheetErrors({ "a.b": "Too long.", other: "No." }, sheet), {
    "g0.k0": "Too long.",
    other: "No.",
  });
});

/* ---- The pages ---------------------------------------------------------- */

test("the list says each type's name, and leaves the deleted ones to the trash", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  assert.ok((await screen.findAllByText("Spring collection")).length > 0);
  assert.ok((await screen.findAllByText("Article")).length > 0);
  assert.ok((await screen.findAllByText("Scheduled")).length > 0);
  // A language is named, never shown as its code, and drawn as words.
  assert.ok(screen.getAllByText("English").length > 0);
  for (const name of screen.getAllByText("English")) {
    assert.ok(!name.closest(".font-mono"), "a language's name is drawn as an identifier");
  }
  assert.ok(screen.queryByText("en") === null);
  assert.ok(screen.queryByText("Winter sale") === null);
  assert.ok(sent.some(({ path }) => path.startsWith("/admin/entries")));
});

test("the trash gives an entry back as a draft, under the slug it got", async () => {
  const { sent } = renderScreen(<EntriesScreen view="trash" />, all);
  assert.ok((await screen.findAllByText("Winter sale")).length > 0);
  assert.equal(sent.find(({ path }) => path.startsWith("/admin/entries"))?.query?.deleted, "only");
  await choose("Winter sale", "Restore as a draft");
  fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /ent_31\/restore$/);
  assert.ok((await screen.findAllByText("Restored as a draft as winter-sale")).length > 0);
});

test("a page reads its own type's fields, and says a save is live", async () => {
  renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Spring collection" }));
  assert.ok(await screen.findByText("What is new this spring, and how it was made."));
  assert.ok(await screen.findByText("banner-home.jpg"));
  assert.ok(screen.getByText("Every save goes live at once"));
  assert.ok(await screen.findByText("Nothing comes from the parent chain"));
});

test("a reader is offered nothing that writes", async () => {
  renderScreen(<EntriesScreen view="detail" params={spring} />, {
    permissions: ["content.*.view", "content.*.list", "content_types.view"],
  });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Spring collection" }));
  assert.ok(screen.queryByRole("button", { name: "Unpublish" }) === null);
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
});

test("an entry something points to cannot go to the trash", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  await choose("Spring collection", "Move to trash");
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(await dialog.findByText("One entry points to this one"));
  assert.ok(dialog.getByText("Summer plans"));
  const confirm = dialog.getByRole("button", { name: "Move to trash" }) as HTMLButtonElement;
  assert.ok(confirm.disabled);
  assert.equal(writes(sent).length, 0);
});

test("one nothing points to goes, and the list is next", async () => {
  const { sent, pushed } = renderScreen(
    <EntriesScreen view="detail" params={{ id: "ent_2" }} />,
    all,
  );
  await choose("Summer plans", "Move to trash");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Move to trash" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  await waitFor(() => assert.deepEqual(pushed, ["/content/entries"]));
});

test("an edit sends the one thing that changed", async () => {
  const { sent, pushed } = renderScreen(<EntriesScreen view="edit" params={spring} />, all);
  type(await screen.findByDisplayValue("Spring collection"), "Spring, at last");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    title: "Spring, at last",
    version: "2026-06-10T09:00:00.000Z",
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/entries/ent_1"]));
});

test("a change to a field sends the others with it, as they were", async () => {
  const { sent } = renderScreen(<EntriesScreen view="edit" params={{ id: "ent_2" }} />, all);
  type(await screen.findByDisplayValue("What comes after spring."), "What comes next.");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    data: { summary: "What comes next.", related: "ent_1" },
    version: "2026-06-10T09:00:00.000Z",
  });
});

test("somebody else's save is not written over, and theirs can be read", async () => {
  let refused = false;
  const { sent } = renderScreen(<EntriesScreen view="edit" params={{ id: "ent_2" }} />, {
    ...all,
    answer: ({ method }) => {
      if (method !== "PATCH" || refused) return null;
      refused = true;
      return {
        ok: false,
        status: 409,
        body: {
          error: {
            code: "CONFLICT",
            key: "common.changed_since_read",
            message: "Somebody saved this after you opened it.",
          },
        },
      };
    },
  });
  type(await screen.findByDisplayValue("Summer plans"), "Mine too");
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("Someone else saved this first"));
  const { title, version } = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(title, "Mine too");
  assert.ok(typeof version === "string", "the version the form was opened on");
  assert.ok(screen.getByDisplayValue("Mine too"));
});

test("a new entry has the fields of the type that is chosen for it", async () => {
  const { sent, pushed } = renderScreen(<EntriesScreen view="form" />, all);
  assert.ok(await screen.findByText("Choose a content type first"));
  await screen.findByRole("option", { name: "Article" });
  type(screen.getByLabelText(/^Content type/), "cty_5");
  type(await screen.findByRole("textbox", { name: /^Title/ }), "Autumn");
  type(screen.getByRole("textbox", { name: /^Slug/ }), "autumn");
  type(screen.getByRole("textbox", { name: /^Summary/ }), "What is next.");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { data, title, slug, contentTypeId } = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual(
    [data, title, slug, contentTypeId],
    [{ summary: "What is next." }, "Autumn", "autumn", "cty_5"],
  );
  await waitFor(() => assert.match(pushed[0] ?? "", /^\/content\/entries\/ent_new_/));
});

test("a slug that is taken is said on the slug", async () => {
  renderScreen(<EntriesScreen view="edit" params={spring} />, all);
  type(await screen.findByDisplayValue("spring-collection"), "summer-plans");
  fireEvent.submit(document.querySelector("form")!);
  assert.ok((await screen.findAllByText("This slug is taken.")).length > 0);
});

test("a copy leaves the child pages behind unless they are asked for", async () => {
  const { sent, pushed } = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  await choose("Spring collection", "Duplicate");
  const dialog = await screen.findByRole("dialog");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { count, scope } = writes(sent)[0]!.body as {
    count: number;
    scope: Record<string, boolean>;
  };
  assert.equal(count, 1);
  assert.equal(scope.children, false);
  assert.ok(scope.fields && scope.blocks && scope.prices);
  await waitFor(() => assert.match(pushed[0] ?? "", /^\/content\/entries\/ent_new_/));
});

test("a preview link is made when it is asked for, and all can be revoked", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Preview" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(dialog.getByRole("button", { name: "Make a new link" }));
  assert.ok(await dialog.findByText(/^https:\/\/shop\.example\.com\/preview/));
  assert.ok(dialog.getByText("15 minutes"));
  fireEvent.click(dialog.getByRole("button", { name: "Revoke all links" }));
  const sure = within(await screen.findByRole("alertdialog"));
  fireEvent.click(sure.getByRole("button", { name: "Revoke" }));
  await waitFor(() => assert.match(writes(sent).at(-1)!.path, /preview-token\/revoke$/));
});

const openTab = async (name: string) => {
  const tab = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
};

test("the spec sheet is filled in and sent whole", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  await openTab("Terms and specs");
  assert.ok(await screen.findByText("180 g/m²"));
  fireEvent.click(screen.getByRole("button", { name: "Fill values" }));
  const dialog = within(await screen.findByRole("dialog"));
  type(await dialog.findByDisplayValue("180"), "200");
  fireEvent.click(dialog.getByRole("button", { name: "Save specs" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    values: { spk_1: "Cotton", spk_2: 200, spk_3: true },
    disabledGroupIds: [],
    disabledKeyIds: [],
    version: "2026-12-01T09:00:00.000Z",
  });
});

test("a price opens as people say it and goes back in the smallest unit", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  await openTab("Prices");
  assert.ok((await screen.findAllByText("Wholesale, toman")).length > 0);
  await choose("EUR", "Edit");
  const dialog = within(await screen.findByRole("dialog"));
  type(await dialog.findByDisplayValue("49"), "45.5");
  fireEvent.click(dialog.getByRole("button", { name: "Save price" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    currencyCode: "EUR",
    amountMinor: 4550,
    compareAtMinor: 5900,
    priceListId: null,
    validFrom: null,
    validTo: null,
    productUnitId: null,
  });
});

test("a translation that is started is opened, and found again on the page", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={{ id: "ent_2" }} />, all);
  await openTab("Translations");
  assert.ok(await screen.findByText("No translation was started in this browser"));
  assert.ok((await screen.findAllByText("Not made yet")).length > 0);
  fireEvent.click(screen.getByRole("button", { name: "Machine translate" }));
  const form = await screen.findByRole("dialog");
  fireEvent.click(await within(form).findByLabelText(/^Persian/));
  fireEvent.submit(form.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { targetLocales: ["fa"] });
  assert.ok(await screen.findByText("Translation job"));
  const job = within(screen.getByRole("dialog"));
  // The page reads it too, so it may be over before it is asked about again.
  await waitFor(() => {
    const again = job.queryByRole("button", { name: "Check again" });
    if (again) fireEvent.click(again);
    assert.ok(job.queryByText("rate_limited"));
  });
  fireEvent.click(job.getAllByRole("button", { name: "Close" }).at(-1)!);
  assert.ok(await screen.findByText("Into Persian"));
});

test("a row and a block are moved, and the version they were read in goes along", async () => {
  const { sent } = renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^Layout of/ }));
  await choose("Row 2", "Move up");
  const sure = within(await screen.findByRole("alertdialog"));
  fireEvent.click(sure.getByRole("button", { name: "Move up" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    rowIds: ["row_2", "row_1"],
    parentBlockId: null,
    expectedVersion: "2026-06-20T09:00:00.000Z",
  });
});

test("a block goes to a column that is chosen by where it is", async () => {
  const { sent } = renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  await choose("Hero: Members see it first", "Move to another column");
  const dialog = within(await screen.findByRole("dialog"));
  type(dialog.getByLabelText(/^Column/), "row_1_col_1");
  fireEvent.click(dialog.getByRole("button", { name: "Move" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { columns: unknown }).columns, [
    { columnId: "row_2_col_1", blockIds: [] },
    { columnId: "row_1_col_1", blockIds: ["blk_1", "blk_2"] },
  ]);
});

test("a block's own fields are edited where it stands", async () => {
  const { sent } = renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  await choose("Hero: Welcome to spring", "Edit data and timing");
  const dialog = within(await screen.findByRole("dialog"));
  type(await dialog.findByDisplayValue("Welcome to spring"), "Welcome");
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    data: { heading: "Welcome" },
    visibleFrom: null,
    visibleUntil: null,
    requiresEntitlement: null,
  });
});

test("a new block takes the fields of its type", async () => {
  const { sent } = renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Add a block" }));
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByRole("option", { name: "Hero" });
  type(dialog.getByLabelText(/^Block type/), "cty_6");
  type(await dialog.findByRole("textbox", { name: /^Heading/ }), "Hello");
  fireEvent.click(dialog.getByRole("button", { name: "Add block" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { blockTypeId, data } = writes(sent)[0]!.body as Record<string, unknown>;
  assert.deepEqual([blockTypeId, data], ["cty_6", { heading: "Hello" }]);
});

test("a row is added in the shape that is chosen", async () => {
  const { sent } = renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Add a row" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(await dialog.findByRole("radio", { name: /^Wide, then narrow/ }));
  fireEvent.click(dialog.getByRole("button", { name: "Add" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { shape: "8-4" });
});

test("a version is compared with the entry as it is now, and gone back to", async () => {
  const { sent } = renderScreen(<EntriesScreen view="versions" params={spring} />, all);
  await choose("Version 1", "View and compare");
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText("To be written."));
  assert.ok(dialog.getByText("Spring collection (first draft)"));
  assert.ok(dialog.queryByText("banner-home.jpg") === null);
  fireEvent.click(dialog.getAllByRole("button", { name: "Close" }).at(-1)!);
  await choose("Version 1", "Roll back to this");
  fireEvent.click(await screen.findByRole("button", { name: "Roll back" }));
  await waitFor(() => assert.match(writes(sent)[0]?.path ?? "", /versions\/ent_1_v1\/rollback$/));
});

test("own values stand beside the ones from above", async () => {
  renderScreen(<EntriesScreen view="detail" params={{ id: "ent_2" }} />, all);
  assert.ok(await screen.findByText("Light cotton in five colours."));
  fireEvent.click(screen.getByRole("button", { name: "Own vs inherited" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByText("What comes after spring."));
  assert.ok(dialog.getAllByText("Own").length > 0);
});

test("a label is put on many entries at once, sent by its key", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  const row = await screen.findByRole("row", { name: /Spring collection/ });
  fireEvent.click(within(row).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Apply label" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("option", { name: /VIP/ });
  // A label this operator may not put on anything is not offered.
  assert.ok(within(dialog).queryByRole("option", { name: /Fraud review/ }) === null);
  fireEvent.change(within(dialog).getByLabelText(/^Label/), { target: { value: "vip" } });
  fireEvent.submit(
    within(dialog)
      .getByLabelText(/^Label/)
      .closest("form")!,
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    action: "apply_label",
    ids: ["ent_1"],
    params: { label: "vip" },
  });
});

test("the entries an editor keeps as views are tabs above the list, each with its count", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  const tabs = await screen.findByRole("group", { name: "Saved views" });
  const drafts = await within(tabs).findByRole("button", { name: "Spring drafts 3" });
  fireEvent.click(drafts);
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ method, path, query }) =>
          method === "GET" && /^\/admin\/entries\/?$/.test(path) && query?.status === "DRAFT",
      ),
    ),
  );
  assert.equal(drafts.getAttribute("aria-pressed"), "true");
});

test("the list's toolbar ends with its order and its columns", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  await screen.findByRole("row", { name: /Spring collection/ });
  fireEvent.keyDown(screen.getByRole("button", { name: "Sort by: Default order" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Title, ascending" }));
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ method, path, query }) =>
          method === "GET" && /^\/admin\/entries\/?$/.test(path) && query?.sort === "title",
      ),
    ),
  );
  // The columns are picked from a button at the row's end, not one above the table.
  assert.equal(screen.getAllByRole("button", { name: "Columns" }).length, 1);
});

test("the board's own tabs come before any saved view, each counted, and mine says it is mine", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  const tabs = await screen.findByRole("group", { name: "Saved views" });
  const names = async () => {
    await within(tabs).findByRole("button", { name: /^Templates \d+$/ });
    return [...tabs.querySelectorAll("button[aria-pressed]")].map((one) => one.textContent);
  };
  const drawn = await names();
  assert.match(drawn[0]!, /^All/);
  // The drafts and the published ones are figures over the list, and not tabs too.
  assert.match(drawn[1]!, /^Templates \d+$/);
  assert.match(drawn[2]!, /^My entries/);
  assert.match(drawn[3]!, /^Spring drafts/);
  assert.ok(within(tabs).getByRole("button", { name: /^My entries Only me/ }));
  // A preset is the screen's, not the operator's: nothing offers to save over it.
  fireEvent.click(within(tabs).getByRole("button", { name: /^Templates/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ method, path, query }) =>
          method === "GET" &&
          /^\/admin\/entries\/?$/.test(path) &&
          query?.isTemplate === "true" &&
          query?.pageSize !== "1",
      ),
    ),
  );
  assert.ok(screen.queryByRole("button", { name: /^Manage/ }) === null);
});

test("a type with no layout says so once, offers nothing to arrange, and asks for no rows", async () => {
  const flat = {
    id: "cty_1",
    key: "product",
    name: "Product",
    kind: "COLLECTION",
    isRoutable: true,
    isActive: true,
    searchable: true,
    config: {},
    fields: [],
  };
  const { sent } = renderScreen(<EntriesScreen view="layout" params={{ id: "ent_21" }} />, {
    ...all,
    answer: (spec) =>
      spec.method === "GET" && spec.path === "/admin/content-types/cty_1"
        ? { ok: true, status: 200, body: { contentType: flat } }
        : null,
  });
  assert.ok(await screen.findByText(/^The type “Product” is not built of rows and columns/));
  assert.equal(screen.queryAllByText(/could not be loaded/i).length, 0);
  assert.equal(screen.queryByRole("button", { name: /row|block|template/i }), null);
  assert.ok(!sent.some(({ path }) => /\/rows$/.test(path)));
});

test("an entry is offered to be pinned, and not unpinned when nothing says it is pinned", async () => {
  renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  const menu = (
    await screen.findAllByRole("button", { name: "Actions for Spring collection" })
  )[0]!;
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Pin to the top" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Unpin" }), null);
});

/* ---- After rc.5 --------------------------------------------------------- */

/** May write an entry, and not put one on the site or take it off. */
const WRITER = ["content.*.view", "content.*.list", "content.*.create", "content.*.edit"];

/** Answers one write in the test's own way, and leaves the rest to the samples. */
const refusing =
  (path: RegExp, status: number, error: Record<string, unknown>) => (spec: RequestSpec) =>
    spec.method !== "GET" && path.test(spec.path)
      ? { ok: false as const, status, body: { error: { code: "X", ...error } } }
      : null;

test("the list is narrowed by a schedule, a language and a label", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, {
    ...all,
    search: "?f.locale=en&f.schedule=publish",
  });
  assert.ok((await screen.findAllByText("Summer plans")).length > 0);
  assert.ok(
    sent.some(({ query }) => query?.locale === "en" && query?.schedule === "publish"),
    JSON.stringify(sent.map(({ query }) => query)),
  );
  assert.ok(await screen.findByPlaceholderText("Search English entries"));
  assert.equal(screen.queryByText("Spring collection"), null);
});

test("a pinned entry says until when, and is taken down in every language", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  assert.ok((await screen.findAllByText(/^Pinned until /)).length > 0);
  await choose("Opening hours", "Unpin");
  // A write with no words of its own to warn with is still asked about once.
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Unpin" }),
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.match(writes(sent)[0]!.path, /ent_5\/pin$/);
  assert.ok((await screen.findAllByText("Unpinned: one entry across all languages")).length > 0);
});

test("a pin counts every language it reached, and opens on the one there is", async () => {
  const first = renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  await choose("Spring collection", "Pin to the top");
  const form = await screen.findByRole("dialog");
  fireEvent.click(await within(form).findByRole("button", { name: "Pin" }));
  await waitFor(() => assert.equal(writes(first.sent).length, 1));
  assert.ok((await screen.findAllByText("Pinned: 2 entries across all languages")).length > 0);
  first.unmount();

  renderScreen(<EntriesScreen view="detail" params={{ id: "ent_5" }} />, all);
  assert.ok(await screen.findByText(/^Order 1 · until /));
  await choose("Opening hours", "Pin to the top");
  const again = within(await screen.findByRole("dialog"));
  assert.ok(await again.findByDisplayValue("1"));
});

test("many are pinned with an order that is sent as a number", async () => {
  const { sent } = renderScreen(<EntriesScreen view="list" />, all);
  const row = await screen.findByRole("row", { name: /Summer plans/ });
  fireEvent.click(within(row).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Pin" }));
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^Order among pins/), "2");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    action: "pin",
    ids: ["ent_2"],
    params: { order: 2 },
  });
});

test("a type that is not pinned has no pin, and one that is not sold no prices", async () => {
  renderScreen(<EntriesScreen view="detail" params={{ id: "clothes" }} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Clothes" }));
  await waitFor(() => assert.equal(screen.queryByRole("tab", { name: "Prices" }), null));
  const menu = screen.getAllByRole("button", { name: "Actions for Clothes" })[0]!;
  fireEvent.keyDown(menu, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Schedule" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Pin to the top" }), null);
});

test("the spec sheet has no tab where the install has no specs", async () => {
  renderScreen(<EntriesScreen view="detail" params={spring} />, {
    ...all,
    answer: ({ path }) =>
      /\/specs$/.test(path)
        ? {
            ok: false,
            status: 404,
            body: { error: { code: "NOT_FOUND", key: "feature.not_found", message: "Off." } },
          }
        : null,
  });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Spring collection" }));
  await waitFor(() => assert.equal(screen.queryByRole("tab", { name: "Specs" }), null));
});

test("a page says its labels, its base price and who changed what", async () => {
  renderScreen(<EntriesScreen view="detail" params={spring} />, all);
  assert.ok(await screen.findByText("Phone follow-up"));
  await openTab("Prices");
  assert.ok(await screen.findByText(/^Base price: .*1,300,000/));
  await openTab("Change history");
  assert.ok(await screen.findByText("Title changed"));
  assert.ok(screen.getByText(/Spring → Spring collection/));
  assert.ok(screen.getByText(/Search and sharing: Not recorded → Not recorded/));
});

test("a page that points at a draft is not published, and the draft is a step away", async () => {
  renderScreen(<EntriesScreen view="detail" params={{ id: "ent_2" }} />, {
    ...all,
    answer: refusing(/\/publish$/, 422, {
      key: "reference.publish_unpublished_refs",
      message: "Some of what it points at is not published.",
      details: {
        fields: { related: "Not published yet: Spring notes" },
        fieldParams: { related: { titles: "Spring notes", entryIds: "ent_9" } },
      },
    }),
  });
  await choose("Summer plans", "Publish");
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Publish" }));
  assert.ok(await dialog.findByText("Some of what it points at is not published."));
  assert.ok(await dialog.findByText("Related article"));
  const link = dialog.getByRole("link", { name: "Open “Spring notes”" });
  assert.match(link.getAttribute("href")!, /\/content\/entries\/ent_9$/);
});

test("a title with a comma in it is not cut in two", () => {
  const error = {
    details: { fieldParams: { a: { titles: "One, two", entryIds: "e1" } } },
  } as never;
  assert.deepEqual(unpublishedIn(error, "a"), [{ id: "e1", name: "One, two" }]);
  const many = {
    details: { fieldParams: { a: { titles: "One, two, three", entryIds: "e1,e2" } } },
  } as never;
  assert.deepEqual(unpublishedIn(many, "a"), [
    { id: "e1", name: "e1" },
    { id: "e2", name: "e2" },
  ]);
});

test("a version whose tax class is gone is refused, and can be read instead", async () => {
  renderScreen(<EntriesScreen view="versions" params={spring} />, {
    ...all,
    answer: refusing(/\/rollback$/, 422, {
      key: "validation.failed",
      message: "Check the fields.",
      details: { fields: { tax_class: "There is no tax class “old”." } },
    }),
  });
  await choose("Version 1", "Roll back to this");
  fireEvent.click(await screen.findByRole("button", { name: "Roll back" }));
  assert.ok(await screen.findByText("Not rolled back to this version"));
  assert.ok(screen.getByText("There is no tax class “old”."));
  fireEvent.click(screen.getByRole("button", { name: "View and compare" }));
  assert.ok(await screen.findByText("To be written."));
});

test("a sheet somebody else saved is read again before it is written over", async () => {
  const { sent } = renderScreen(<EntriesScreen view="detail" params={spring} />, {
    ...all,
    answer: refusing(/\/specs$/, 409, {
      key: "common.changed_since_read",
      message: "Somebody saved it after you opened it.",
    }),
  });
  await openTab("Terms and specs");
  fireEvent.click(await screen.findByRole("button", { name: "Fill values" }));
  const dialog = within(await screen.findByRole("dialog"));
  type(await dialog.findByDisplayValue("180"), "200");
  fireEvent.click(dialog.getByRole("button", { name: "Save specs" }));
  assert.ok(await dialog.findByText("The spec sheet was not saved"));
  const reads = () => sent.filter(({ method, path }) => method === "GET" && /specs$/.test(path));
  const before = reads().length;
  fireEvent.click(dialog.getByRole("button", { name: "Reload" }));
  assert.ok(await dialog.findByDisplayValue("180"));
  assert.ok(reads().length > before);
});

test("rewriting a translation on the site is warned of, and needs the right to publish", async () => {
  const open = async () => {
    await openTab("Translations");
    // Its cards are there once what they draw is read.
    assert.ok((await screen.findAllByText("English")).length > 0);
    fireEvent.click(await screen.findByRole("button", { name: "Machine translate" }));
    return within(await screen.findByRole("dialog"));
  };
  const first = renderScreen(<EntriesScreen view="detail" params={{ id: "ent_3" }} />, all);
  const dialog = await open();
  fireEvent.click(await dialog.findByLabelText(/^English/));
  assert.equal(dialog.queryByText(/leaves it until it is reviewed/), null);
  fireEvent.click(dialog.getByRole("radio", { name: /^Overwrite/ }));
  assert.ok(await dialog.findByText(/leaves it until it is reviewed.*English/));
  first.unmount();

  renderScreen(<EntriesScreen view="detail" params={{ id: "ent_3" }} />, {
    permissions: ["content.*.view", "content.*.list", "content.*.create", "content.*.edit"],
  });
  const narrower = await open();
  assert.ok(await narrower.findByRole("radio", { name: /^Only missing/ }));
  assert.equal(narrower.queryByRole("radio", { name: /^Overwrite/ }), null);
  assert.ok(narrower.getByText(/needs the right to publish/));
});

test("a template says how many rows the page would have", async () => {
  renderScreen(<EntriesScreen view="layout" params={spring} />, all);
  fireEvent.click(await screen.findByRole("button", { name: /template/i }));
  const dialog = within(await screen.findByRole("dialog"));
  const option = (await dialog.findAllByRole("option")).find((one) =>
    Boolean((one as HTMLOptionElement).value),
  ) as HTMLOptionElement;
  fireEvent.change(dialog.getByLabelText(/^Template/), { target: { value: option.value } });
  assert.ok(await dialog.findByText(/This page has 2 rows and 3 blocks/));
});

test("a suggestion is edited, kept, and said to take the page off the site", async () => {
  const { sent } = renderScreen(<EntriesScreen view="edit" params={spring} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Summarise this entry" }));
  const dialog = within(await screen.findByRole("dialog"));
  const box = await dialog.findByDisplayValue("Light cotton for spring, in five colours.");
  assert.equal(writes(sent).length, 1);
  type(box, "Light cotton, five colours.");
  fireEvent.click(dialog.getByRole("button", { name: /off the site/ }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.match(writes(sent)[1]!.path, /entry\.summarise\/accept$/);
  const body = writes(sent)[1]!.body as Record<string, unknown>;
  assert.equal(body.value, "Light cotton, five colours.");
  assert.equal(body.suggestion, "Light cotton for spring, in five colours.");
  assert.ok(body.usageId);
  assert.ok((await screen.findAllByText("Text saved; the entry is a draft now")).length > 0);
  // The form is on the entry as it is now, and not on what it was opened with.
  assert.ok(await screen.findByDisplayValue("Light cotton, five colours."));
});

test("who may not publish copies a suggestion for a live page, and does not keep it", async () => {
  renderScreen(<EntriesScreen view="edit" params={spring} />, {
    permissions: [...all.permissions.filter((one) => one !== "content.*.*"), ...WRITER],
  });
  fireEvent.click(await screen.findByRole("button", { name: "Summarise this entry" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(await dialog.findByRole("button", { name: "Copy the text" }));
  assert.equal(dialog.queryByRole("button", { name: /Accept/ }), null);
});

test("a suggestion waits until the form is saved", async () => {
  renderScreen(<EntriesScreen view="edit" params={spring} />, all);
  const action = await screen.findByRole("button", { name: "Summarise this entry" });
  type(await screen.findByDisplayValue("Spring collection"), "Spring, at last");
  await waitFor(() => assert.ok((action as HTMLButtonElement).disabled));
});

test("a refusal lands on the form's own field, whatever the server calls it", async () => {
  renderScreen(<EntriesScreen view="edit" params={spring} />, {
    ...all,
    answer: refusing(/ent_1$/, 422, {
      key: "validation.failed",
      message: "Check the fields.",
      details: {
        fields: {
          summary: "Not in the shape this field asks for.",
          visibleToRoleIds: "Pick one of your own roles too.",
        },
      },
    }),
  });
  type(await screen.findByDisplayValue("Spring collection"), "Spring, at last");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  assert.ok((await screen.findAllByText("Not in the shape this field asks for.")).length > 0);
  assert.ok((await screen.findAllByText("Pick one of your own roles too.")).length > 0);
});
