/**
 * The shape of the content: a form whose fields follow its type, a refusal that
 * is asked about again, an order moved a step at a time, and rules only the
 * server knows.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { FormValues } from "../../src/lib/forms/types.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import {
  attachBody,
  conditionValue,
  fieldBody,
  fieldChanges,
  fieldValues,
  memberRows,
  membersOf,
  moved,
  readChoices,
  ruleOf,
  cardChoices,
  pathMoves,
  typeChanges,
  typeName,
  typeValues,
  type ContentType,
  type Field,
} from "../../src/screens/content-types/content-types.ts";
import { ContentTypesScreen } from "../../src/screens/content-types/ContentTypesScreen.tsx";
import {
  bodyOf,
  heldBy,
  isEmpty,
  placed,
  shown,
  type SaleRules,
} from "../../src/screens/content-types/sale-rules.ts";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["content_types.*", "taxonomy.list", "specs.list", "media.list"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const submit = () => fireEvent.submit(document.querySelector("form")!);

const reading: Reading = {
  locale: "en",
  words: (key, values) => (values ? `${key} ${Object.values(values).join("/")}` : key),
  money: (minor) => String(minor),
};

/* ---- What is made of what was typed ------------------------------------- */

test("a field says only what its own type has to say", () => {
  const typed: FormValues = {
    key: " size ",
    label: "Size",
    options: [
      { value: "s", label: "Small" },
      { value: "m", label: "" },
    ],
    facet: true,
    min: 1,
    max: 5,
    minLength: 2,
    shared: true,
    unique: true,
  };
  assert.deepEqual(fieldBody({ ...typed, type: "SELECT" }).config, {
    options: [{ value: "s", label: "Small" }, { value: "m" }],
    facet: true,
    shared: true,
    unique: true,
  });
  // A filter needs a list of the field's own.
  assert.deepEqual(fieldBody({ ...typed, type: "SELECT", optionsFrom: "plans" }).config, {
    optionsFrom: "plans",
    shared: true,
    unique: true,
  });
  assert.deepEqual(fieldBody({ ...typed, type: "NUMBER", shared: false }).config, {
    min: 1,
    max: 5,
  });
  assert.equal(fieldBody({ ...typed, type: "TEXT", shared: false }).config, null);
  const shaped = { ...typed, pattern: " ^Q-\\d+$ ", checksum: "luhn", shared: false };
  assert.deepEqual(fieldBody({ ...shaped, type: "TEXT" }).config, {
    pattern: "^Q-\\d+$",
    checksum: "luhn",
  });
  assert.deepEqual(fieldBody({ ...shaped, type: "NUMBER" }).config, { min: 1, max: 5 });
  assert.deepEqual(
    fieldBody({ type: "ALBUM", access: "members", uploadPolicyKey: "films" }).config,
    { assetKind: "IMAGE", access: "members", uploadPolicyKey: "films" },
  );
  assert.deepEqual(fieldBody({ type: "TAXONOMY", taxonomyKey: "tags" }).config, {
    taxonomyKey: "tags",
    multiple: false,
  });
  assert.equal(fieldBody({ key: " size ", type: "TEXT" }).key, "size");
});

test("an edit sends what changed, and keeps what the form does not show", () => {
  const album: Field = {
    id: "f1",
    key: "photos",
    label: "Photos",
    type: "ALBUM",
    config: {
      assetKind: "IMAGE",
      access: "lead",
      leadFormSlug: "ask",
      allowedMime: ["image/png"],
      itemFields: [{ key: "credit" }],
    },
  };
  assert.deepEqual(fieldChanges({ ...fieldValues(album), label: "Pictures" }, album), {
    label: "Pictures",
  });
  const opened = fieldChanges({ ...fieldValues(album), access: "public" }, album);
  assert.deepEqual(opened.config, {
    assetKind: "IMAGE",
    access: "public",
    allowedMime: ["image/png"],
    itemFields: [{ key: "credit" }],
  });
  // The contract has no change of nothing.
  assert.deepEqual(fieldChanges(fieldValues(album), album), { label: "Photos" });
});

test("a type's settings go back whole, without the sale rules", () => {
  const product: ContentType = {
    id: "t1",
    key: "product",
    name: "Product",
    isActive: true,
    config: {
      hierarchy: { enabled: true, maxDepth: 4, composedUrls: true },
      case: { enabled: true },
      sale: { enabled: true },
    },
  };
  assert.deepEqual(typeChanges(typeValues(product), product), { name: "Product" });
  const { config } = typeChanges({ ...typeValues(product), tree: false, pinning: true }, product);
  assert.deepEqual(config, {
    case: { enabled: true },
    // An address made of a chain cannot be without the chain, and no rule can stand in for it.
    hierarchy: { enabled: false, maxDepth: 4, composedUrls: false },
    engagement: { pinning: true },
  });
  const inherits = { ...product, config: { inheritsFrom: { fieldKey: "category" } } };
  assert.deepEqual(typeChanges({ ...typeValues(inherits), inheritsFrom: "" }, inherits).config, {
    inheritsFrom: null,
  });
});

test("reviews are set with their scale, and what is said of them elsewhere stays", () => {
  const post: ContentType = { name: "Post", config: { ugc: { enabled: false, media: true } } };
  const { config } = typeChanges(
    { ...typeValues(post), reviews: true, scale: 10, replies: 2 },
    post,
  );
  assert.deepEqual(config, {
    ugc: { enabled: true, media: true, maxDepth: 2, rating: { enabled: true, scale: 10 } },
  });
});

test("a condition's value is the kind its field holds", () => {
  assert.equal(conditionValue("true", "BOOLEAN"), true);
  assert.equal(conditionValue("12", "NUMBER"), 12);
  assert.deepEqual(conditionValue("a، b", "MULTISELECT"), ["a", "b"]);
  assert.equal(conditionValue("12", "TEXT"), "12");
  const about: ContentType = { fields: [{ fieldId: "x", key: "sold", type: "BOOLEAN" }] };
  assert.deepEqual(attachBody({ fieldId: "y", controls: "sold", equals: "false" }, about), {
    fieldId: "y",
    required: false,
    visibleWhen: { field: "sold", equals: false },
  });
  assert.deepEqual(attachBody({ fieldId: "y", required: true, group: "internal" }, about), {
    fieldId: "y",
    required: true,
    group: "internal",
  });
});

test("a member's choices are read from one cell, and the rest of it is kept", () => {
  assert.deepEqual(readChoices("red=Red, blue"), [
    { value: "red", label: "Red" },
    { value: "blue" },
  ]);
  const member = {
    key: "kind",
    label: "Kind",
    type: "SELECT",
    required: false,
    config: { options: [{ value: "home", label: "Home" }], shared: true },
    visibleWhen: { field: "city", equals: "x" },
  };
  const [row] = memberRows([member]);
  assert.equal(row!.choices, "home=Home");
  assert.deepEqual(membersOf([row]), [member]);
  assert.deepEqual(membersOf([{ ...row!, choices: "home=Home, work" }])[0]!.config, {
    options: [{ value: "home", label: "Home" }, { value: "work" }],
    shared: true,
  });
});

test("a field moves one step, and its rule is said in words", () => {
  const order = ["a", "b", "c"];
  assert.deepEqual(moved({ fieldId: "b", order, types: {} }, -1), ["b", "a", "c"]);
  assert.deepEqual(moved({ fieldId: "b", order, types: {} }, 1), ["a", "c", "b"]);
  assert.equal(ruleOf({ type: "TEXT", minLength: 3, maxLength: 9 }, reading), "rule-between 3/9");
  assert.equal(ruleOf({ type: "NUMBER", config: { min: 0 } }, reading), "rule-least 0");
  assert.equal(ruleOf({ type: "TEXT", maxLength: 9 }, reading), "rule-most 9");
  assert.equal(
    ruleOf({ type: "TAXONOMY", visibleWhen: { field: "kind", equals: "x" } }, reading),
    "rule-several · rule-when kind/x",
  );
  assert.equal(ruleOf({ type: "BOOLEAN" }, reading), null);
});

/* ---- Sale rules --------------------------------------------------------- */

const ruled = (key: string, kind: string, more = {}) => ({
  key,
  type: kind,
  label: key,
  labelKey: key,
  required: false,
  disabled: false,
  ...more,
});
const RULES: SaleRules = {
  typeKey: "product",
  enabled: true,
  updatedAt: "then",
  source: {},
  values: { most: 10, deposit: false, percent: null, codes: null, gift: null },
  panels: [
    {
      key: "p",
      group: "g",
      title: "P",
      titleKey: "p",
      sortOrder: 1,
      fields: [
        ruled("most", "number"),
        ruled("deposit", "boolean"),
        ruled("percent", "percent", { dependsOn: { field: "deposit", equals: true } }),
        ruled("codes", "multiselect", { options: [{ value: "a", label: "A" }] }),
        ruled("gift", "boolean"),
        ruled("note", "alert"),
      ],
    },
  ],
};
const formed = (own: FormValues, enabled = true): FormValues => ({
  selling: { enabled },
  "panel-p": { ...(heldBy(RULES)["panel-p"] as FormValues), ...own },
});

test("only the rules that were changed and may be are sent", () => {
  // How an untouched list and an untouched switch say that there was no value.
  assert.ok(isEmpty(bodyOf(RULES, formed({ codes: [], gift: false }))));
  assert.deepEqual(bodyOf(RULES, formed({ most: 5 }, false)), {
    updatedAt: "then",
    enabled: false,
    values: { most: 5 },
  });
  assert.equal(bodyOf(RULES, formed({ percent: 30 })).values, undefined);
  assert.deepEqual(bodyOf(RULES, formed({ deposit: true, percent: 30, most: null })).values, {
    most: null,
    deposit: true,
    percent: 30,
  });
});

test("a refusal finds its rule, and a value is read as a person would", () => {
  assert.deepEqual(placed(RULES, { "values.most": "No.", other: "Hm." }), {
    "panel-p.most": "No.",
    other: "Hm.",
  });
  const codes = RULES.panels[0]!.fields[3];
  assert.equal(shown(codes, ["a", "b"], reading), "A, b");
  assert.equal(shown(codes, [], reading), "not-set");
  assert.equal(shown(undefined, true, reading), "yes");
  assert.equal(shown(undefined, 1200, reading), "1,200");
  assert.equal(shown(undefined, null, reading), "not-set");
});

test("rules are changed, previewed with the switch among them, and saved from there", async () => {
  const { sent } = renderScreen(<ContentTypesScreen view="saleRules" params={{ id: "cty_1" }} />, {
    ...all,
    capabilities: ["settings:manage"],
  });
  const most = await screen.findByLabelText(/^Most in one order/);
  assert.ok(screen.getByText(/Gateways are set for the whole shop/));
  type(most, "5");
  fireEvent.click(screen.getByLabelText(/^This type is sold/));
  await waitFor(() => assert.ok(screen.getByRole("button", { name: "Preview changes" })));
  fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
  const dialog = within(await screen.findByRole("dialog"));
  const rows = dialog.getAllByRole("row").map((row) => row.textContent);
  assert.deepEqual(rows.slice(1), [
    "This type is soldSellingOnOff",
    "Most in one orderPurchase limits105",
  ]);
  fireEvent.click(dialog.getByRole("button", { name: "Save these changes" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.match(writes(sent)[1]!.path, /product\/sale-rules$/);
  assert.deepEqual(writes(sent)[1]!.body, {
    updatedAt: "2026-08-18T12:00:00.000Z",
    enabled: false,
    values: { max_per_order: 5 },
  });
});

test("a preview of nothing asks nothing", async () => {
  const { sent } = renderScreen(
    <ContentTypesScreen view="saleRules" params={{ id: "cty_1" }} />,
    all,
  );
  await screen.findByLabelText(/^Most in one order/);
  fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
  assert.ok((await screen.findAllByText("You have not changed anything yet.")).length > 0);
  assert.equal(writes(sent).length, 0);
});

test("rules somebody else has changed are not written over", async () => {
  renderScreen(<ContentTypesScreen view="saleRules" params={{ id: "cty_1" }} />, {
    ...all,
    answer: ({ method }) =>
      method === "PUT"
        ? {
            ok: false,
            status: 409,
            body: { error: { code: "CONFLICT", key: "sale_rules.stale_write", message: "Late." } },
          }
        : null,
  });
  type(await screen.findByLabelText(/^Most in one order/), "5");
  submit();
  assert.ok(await screen.findByRole("button", { name: "See the new version" }));
});

/* ---- The pages ---------------------------------------------------------- */

test("a type shows its fields in order, and a move saves the whole order", async () => {
  const { sent } = renderScreen(<ContentTypesScreen view="detail" params={{ id: "cty_1" }} />, all);
  const [first] = await screen.findAllByRole("button", { name: "Actions for Title" });
  assert.ok(screen.getAllByText("3 to 120").length > 0);
  assert.ok(screen.getAllByText("When category = clothes").length > 0);
  fireEvent.keyDown(first!, { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Move down" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Move up" }) === null);
  fireEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
  const sure = within(await screen.findByRole("alertdialog"));
  fireEvent.click(sure.getByRole("button", { name: "Move down" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { fieldIds: ["cfd_2", "cfd_1", "cfd_3", "cfd_5"] });
});

test("detaching a field says how many entries still hold a value", async () => {
  const { sent } = renderScreen(<ContentTypesScreen view="detail" params={{ id: "cty_1" }} />, all);
  const [first] = await screen.findAllByRole("button", { name: "Actions for Title" });
  fireEvent.keyDown(first!, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Detach from this type" }));
  fireEvent.click(await screen.findByRole("button", { name: "Detach" }));
  assert.ok((await screen.findAllByText("Detached; 12 entries keep a stored value")).length > 0);
  assert.match(writes(sent)[0]!.path, /cty_1\/fields\/cfd_1$/);
});

test("a new field asks what its type needs, and nothing else's", async () => {
  renderScreen(<ContentTypesScreen view="fieldForm" />, all);
  assert.ok(await screen.findByLabelText(/^Min length/));
  assert.ok(screen.queryByLabelText(/^Target type/) === null);
  assert.ok(screen.queryByLabelText(/^Unique/) === null);
  fireEvent.click(screen.getByLabelText(/^Shared across translations/));
  assert.ok(await screen.findByLabelText(/^Unique/));
});

test("a changed key is refused, asked about, and saved with the second yes", async () => {
  const { sent, pushed } = renderScreen(
    <ContentTypesScreen view="fieldForm" editing params={{ id: "cfd_3" }} />,
    all,
  );
  type(await screen.findByDisplayValue("colour"), "color");
  // Its own options are there, and a text's lengths are not.
  assert.ok(screen.getByDisplayValue("red"));
  assert.ok(screen.queryByLabelText(/^Min length/) === null);
  submit();
  assert.ok(await screen.findByText("Save “Colour” although values are stored?"));
  assert.ok(screen.getAllByText(/Entries have values under this key/).length > 0);
  fireEvent.click(screen.getByRole("button", { name: "Save anyway" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[0]!.body, { key: "color" });
  assert.deepEqual(writes(sent)[1]!.body, { key: "color", force: true });
  await waitFor(() => assert.deepEqual(pushed, ["/content/types/fields"]));
});

test("the field library names each type in words, not by the server's code", async () => {
  renderScreen(<ContentTypesScreen view="fields" />, all);
  assert.ok((await screen.findAllByText("Short text")).length > 0);
  assert.ok(screen.queryByText("TEXT") === null);
  assert.equal(typeName("TEXT", reading), "type-TEXT");
  assert.equal(typeName("SOMETHING_NEW", reading), "SOMETHING_NEW");
});

test("a choice offers the ready lists core has, by name or by key, and sends the one chosen", async () => {
  const { sent } = renderScreen(
    <ContentTypesScreen view="fieldForm" editing params={{ id: "cfd_3" }} />,
    all,
  );
  const from = (await screen.findByLabelText(/^Or from a ready list/)) as HTMLSelectElement;
  await waitFor(() =>
    assert.deepEqual(
      [...from.options].filter(({ value }) => value).map(({ textContent }) => textContent),
      ["Kinds of order line", "The tiers a plan is sold in. · sample.plan.tier"],
    ),
  );
  fireEvent.change(from, { target: { value: "commerce.order.lineKind" } });
  // The field's own options give way to the list's.
  await waitFor(() => assert.ok(screen.queryByDisplayValue("red") === null));
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { config } = writes(sent)[0]!.body as { config?: Record<string, unknown> };
  assert.equal(config?.optionsFrom, "commerce.order.lineKind");
  assert.ok(config !== undefined && !("options" in config));
});

test("a set's name is changed without writing its members over again", async () => {
  const { sent } = renderScreen(
    <ContentTypesScreen view="fieldSetForm" editing params={{ id: "fst_1" }} />,
    all,
  );
  type(await screen.findByDisplayValue("Address"), "Addresses");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Addresses",
    description: "Where something is sent.",
    isActive: true,
  });
});

test("a type that was made is opened, to be given its fields", async () => {
  const { sent, pushed } = renderScreen(<ContentTypesScreen view="form" />, all);
  type(await screen.findByLabelText(/^Name/), "Event");
  type(screen.getByLabelText(/^Key/), "event");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Event",
    key: "event",
    kind: "COLLECTION",
    description: null,
    isRoutable: true,
    searchable: true,
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/types/cty_7"]));
});

test("settings open on the type's own, and send its other sections back", async () => {
  const { sent } = renderScreen(
    <ContentTypesScreen view="settings" editing params={{ id: "cty_1" }} />,
    all,
  );
  type(await screen.findByLabelText(/^Max depth/), "6");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { config, ...rest } = writes(sent)[0]!.body as { config: Record<string, unknown> };
  assert.deepEqual(rest, { version: "2026-12-01T09:00:00.000Z" });
  assert.deepEqual(config.hierarchy, { enabled: true, maxDepth: 6, composedUrls: true });
  assert.deepEqual(config.layout, { enabled: true, container: "wide" });
  assert.ok(!Object.hasOwn(config, "sale"));
});

test("the list's tabs are its kinds, each counted, and nothing offers to save one", async () => {
  const { sent } = renderScreen(<ContentTypesScreen view="list" />, all);
  const tabs = await screen.findByRole("group", { name: "Saved views" });
  await within(tabs).findByRole("button", { name: /^Blocks \d+$/ });
  const drawn = [...tabs.querySelectorAll("button[aria-pressed]")].map((one) => one.textContent);
  assert.match(drawn[0]!, /^All/);
  assert.match(drawn[1]!, /^Collections \d+$/);
  assert.match(drawn[2]!, /^Singletons \d+$/);
  assert.match(drawn[3]!, /^Blocks \d+$/);
  // The server keeps no views of types: there is nothing to save one to.
  assert.equal(within(tabs).queryByRole("button", { name: "Save this view" }), null);
  // Each kind is counted by the server, asked for one row.
  for (const kind of ["COLLECTION", "SINGLETON", "BLOCK"]) {
    assert.ok(
      sent.some(({ path, query }) => /content-types\/?$/.test(path) && query?.kind === kind),
    );
  }
  fireEvent.click(within(tabs).getByRole("button", { name: /^Blocks/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) =>
          /content-types\/?$/.test(path) && query?.kind === "BLOCK" && query?.pageSize !== "1",
      ),
    ),
  );
});

/* ---- Where the entries live, and what a card carries ---------------------- */

const article: ContentType = {
  id: "t2",
  key: "article",
  name: "Article",
  config: { pathPattern: "/blog/{slug}", hierarchy: { enabled: true }, access: { mode: "all" } },
  fields: [
    { key: "title", label: "Title", type: "TEXT" },
    { key: "cost", label: "Cost", type: "NUMBER", readPermission: "costs.read" },
    { key: "body", label: "Body", type: "RICHTEXT" },
  ],
};

test("addresses that move are redirected unless the operator says not to", () => {
  const values = typeValues(article);
  const moved = { ...values, path: "/news/{slug}" };
  assert.ok(pathMoves(moved) && !pathMoves(values));
  assert.equal(typeChanges(moved, article).redirectOldAddresses, undefined);
  assert.deepEqual(typeChanges({ ...moved, keepOld: false }, article), {
    config: {
      access: { mode: "all" },
      hierarchy: { enabled: true, maxDepth: 6 },
      pathPattern: "/news/{slug}",
    },
    redirectOldAddresses: false,
  });
  // Nothing moves, so nothing is said of it.
  assert.equal(typeChanges({ ...values, keepOld: false }, article).redirectOldAddresses, undefined);
  // The two ways to make an address are not sent together.
  assert.deepEqual(typeChanges({ ...values, composed: true }, article).config, {
    access: { mode: "all" },
    pathPattern: null,
    hierarchy: { enabled: true, maxDepth: 6, composedUrls: true },
  });
});

test("a card is offered the fields it can carry, and keeps the ones it names", () => {
  assert.deepEqual(cardChoices(article), [{ value: "title", label: "Title · title" }]);
  const carded = { ...article, config: { card: { fields: ["gone", "title"] } } };
  assert.deepEqual(
    cardChoices(carded).map(({ value }) => value),
    ["title", "gone"],
  );
  assert.deepEqual(
    typeChanges({ ...typeValues(carded), card: [{ field: "title" }] }, carded).config,
    { card: { fields: ["title"] } },
  );
});

test("addresses stop being made from the tree only after a yes", async () => {
  const { sent, pushed } = renderScreen(
    <ContentTypesScreen view="settings" editing params={{ id: "cty_1" }} />,
    all,
  );
  const composed = await screen.findByLabelText(/^Compose addresses from the tree/);
  // While it is on, the address of its own is closed.
  assert.ok((screen.getByLabelText(/^Page address/) as HTMLInputElement).readOnly);
  fireEvent.click(composed);
  submit();
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const { config } = writes(sent)[0]!.body as { config: { hierarchy: object } };
  assert.equal((config.hierarchy as { composedUrls: boolean }).composedUrls, false);
  await waitFor(() => assert.deepEqual(pushed, ["/content/types/cty_1"]));
});

test("a field is edited where the type has it, and only what changed is sent", async () => {
  const { sent } = renderScreen(<ContentTypesScreen view="detail" params={{ id: "cty_1" }} />, all);
  const row = await screen.findByRole("row", { name: /Colour/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit in this type" }));
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^Label in this type/), "Shade");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "PATCH");
  assert.match(writes(sent)[0]!.path, /content-types\/cty_1\/fields\/cfd_3$/);
  assert.deepEqual(writes(sent)[0]!.body, { labelOverride: "Shade" });
});
