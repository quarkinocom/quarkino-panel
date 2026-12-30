/**
 * What is translated and what is not: a table made of many answers, a form made
 * of one, a price that is asked before it is paid, and a file read before it is sent.
 */
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { readCsv, readGlossary } from "../../src/screens/translation/csv.ts";
import {
  changedIn,
  heldIn,
  knownLanguage,
  type Translatable,
} from "../../src/screens/translation/translation.ts";
import { TranslationScreen } from "../../src/screens/translation/TranslationScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const all = { permissions: ["content.*.*", "translation_review.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

beforeEach(() => window.localStorage.clear());

const record: Translatable = {
  entityType: "specKey",
  id: "spk_1",
  defaultLocale: "fa",
  enabledLocales: ["fa", "en"],
  fields: [
    { field: "label", kind: "text", source: "جنس", values: { en: "Material" } },
    {
      field: "options",
      kind: "json-labels",
      source: { "merino.wool": "مرینوس", cotton: "پنبه" },
      values: { en: { cotton: "Cotton" } },
    },
  ],
};

test("only what was changed is sent, and labels go whole", () => {
  const held = heldIn(record, "en");
  assert.deepEqual(changedIn(record, "en", held), {});
  assert.deepEqual(changedIn(record, "en", { ...held, label: "Fabric" }), { label: "Fabric" });
  // The option's own key has a dot in it, which a form would read as a step down.
  const options = { ...(held.options as Record<string, string>), o0: "Merino" };
  assert.deepEqual(changedIn(record, "en", { ...held, options }), {
    options: { "merino.wool": "Merino", cotton: "Cotton" },
  });
});

test("a language is known by its code, and another word is not one", () => {
  assert.equal(knownLanguage("fa", "en"), "Persian");
  assert.equal(knownLanguage("farsi", "en"), null);
  assert.equal(knownLanguage("not a code", "en"), null);
});

test("a spreadsheet's file is read, quotes, semicolons and all", () => {
  assert.deepEqual(readCsv('\uFEFFterm,fa\r\n"a, ""b""",x\r\n\r\nc,"two\nlines"\r\nd,y'), [
    { line: 1, cells: ["term", "fa"] },
    { line: 2, cells: ['a, "b"', "x"] },
    { line: 4, cells: ["c", "two\nlines"] },
    { line: 6, cells: ["d", "y"] },
  ]);
  assert.deepEqual(readGlossary("term;fa;en\nmerino;مرینوس;\nQuarkino;;"), {
    rows: [{ term: "merino", targets: { fa: "مرینوس" } }, { term: "Quarkino" }],
    problems: [],
  });
});

test("everything wrong with a file is told, with the row it is on", () => {
  assert.deepEqual(readGlossary("word,fa\na,b").problems, [{ key: "file-no-term" }]);
  assert.deepEqual(readGlossary("term,fa").problems, [{ key: "file-no-rows" }]);
  assert.deepEqual(readGlossary(`term,farsi\n,x\n${"a".repeat(201)},y`).problems, [
    { key: "file-row-column", values: { name: "farsi" } },
    { key: "file-row-empty", values: { row: 2 } },
    { key: "file-row-long", values: { row: 3 } },
  ]);
  const many = ["term", ...Array.from({ length: 501 }, (_, index) => `t${index}`)].join("\n");
  assert.deepEqual(readGlossary(many).problems, [
    { key: "file-too-many", values: { count: 501, max: 500 } },
  ]);
});

test("each kind has its own answer: one refused and one not there leave the rest", async () => {
  const { sent } = renderScreen(<TranslationScreen view="coverage" />, {
    ...all,
    search: "?language=en",
    answer: ({ path, query }) => {
      if (!path.endsWith("/coverage")) return null;
      if (query?.entityType === "setting") return refusal(403, "FORBIDDEN");
      if (query?.entityType === "campaign") return refusal(404, "NOT_FOUND");
      return null;
    },
  });
  assert.ok(await screen.findByText("1 of 3 · 33%"));
  assert.ok(await screen.findByText("No access"));
  assert.ok(screen.queryByText("Campaigns") === null);
  const asked = sent.find(({ query }) => query?.entityType === "coupon");
  assert.equal(asked?.query?.locale, "en");
});

test("an English reader is offered the other language first", async () => {
  const { sent } = renderScreen(<TranslationScreen view="coverage" />, all);
  await waitFor(() => {
    const asked = sent.find(({ query }) => query?.entityType === "coupon");
    assert.equal(asked?.query?.locale, "fa");
  });
});

test("a kind is opened, and its records lead to their forms", async () => {
  renderScreen(<TranslationScreen view="coverage" />, {
    ...all,
    search: "?language=en&kind=orderState",
  });
  const link = await screen.findByRole("link", { name: "Translate: ost_2" });
  assert.equal(
    link.getAttribute("href"),
    "/content/translation/records/orderState/ost_2?language=en",
  );
  assert.ok(screen.queryByRole("link", { name: "Translate: cpn_81A" }) === null);
  // A kind is named in words; its key is not shown under the name.
  assert.ok(screen.queryByText("orderState") === null);
});

test("a language the instance does not have is said once, not on every row", async () => {
  renderScreen(<TranslationScreen view="coverage" />, {
    ...all,
    answer: ({ path }) =>
      path.endsWith("/coverage")
        ? {
            ok: false,
            status: 400,
            body: {
              error: { code: "VALIDATION_ERROR", key: "locale.not_enabled", message: "Refused." },
            },
          }
        : null,
  });
  assert.ok(await screen.findByText("This language is not enabled on the instance"));
});

const coupon = { entityType: "coupon", id: "cpn_81A" };

test("a record is saved in its language, and leads back to its kind", async () => {
  const { sent, pushed } = renderScreen(<TranslationScreen view="record" params={coupon} />, {
    ...all,
    search: "?language=en",
  });
  type(await screen.findByLabelText("Description in English"), "Ten per cent off");
  fireEvent.click(screen.getByRole("button", { name: "Save translation" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "PUT");
  assert.deepEqual(writes(sent)[0]!.body, {
    locale: "en",
    values: { description: "Ten per cent off" },
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/translation?language=en&kind=coupon"]));
});

test("a text that is too long says so on its field, and stays", async () => {
  const { sent, pushed } = renderScreen(<TranslationScreen view="record" params={coupon} />, {
    ...all,
    search: "?language=en",
  });
  const field = await screen.findByLabelText("Description in English");
  type(field, "a".repeat(201));
  fireEvent.click(screen.getByRole("button", { name: "Save translation" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok((await screen.findAllByText("This text is too long.")).length > 0);
  assert.equal(pushed.length, 0);
});

test("the default language is not translated here", async () => {
  renderScreen(<TranslationScreen view="record" params={coupon} />, {
    ...all,
    search: "?language=fa",
  });
  assert.ok(await screen.findByText("This is the default language"));
  assert.ok(screen.queryByRole("button", { name: "Save translation" }) === null);
});

test("a sheet is approved for its own entry, and the queue is next", async () => {
  const { sent, pushed } = renderScreen(
    <TranslationScreen view="sheet" params={{ id: "ent_21" }} />,
    all,
  );
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^Cotton shirt · English/ }));
  assert.ok(screen.getByText("1 field: source changed"));
  assert.ok(screen.getAllByText("Cleared by approval only").length > 0);
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/^3 fields are released/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /review\/ent_21\/approve$/);
  // The draft as it was read: one rewritten since is not approved unseen.
  assert.deepEqual(writes(sent)[0]!.body, { version: "2026-06-18T08:00:00.000Z" });
  await waitFor(() => assert.deepEqual(pushed, ["/content/translation/review"]));
});

test("a text that is wrong is corrected where the entry is written", async () => {
  const { pushed } = renderScreen(
    <TranslationScreen view="sheet" params={{ id: "ent_21" }} />,
    all,
  );
  await screen.findByRole("heading", { level: 1, name: /^Cotton shirt/ });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Correct in the entry editor" }));
  await waitFor(() => assert.deepEqual(pushed, ["/content/entries/ent_21/edit"]));
});

test("who may only read the queue is offered no verdict", async () => {
  renderScreen(<TranslationScreen view="sheet" params={{ id: "ent_21" }} />, {
    permissions: ["content.*.view"],
  });
  assert.ok(await screen.findByRole("heading", { level: 1, name: /^Cotton shirt/ }));
  assert.ok(screen.queryByRole("button", { name: "Approve" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Reject" }) === null);
});

test("a language the server never uses is marked, and can be emptied", async () => {
  const { sent } = renderScreen(<TranslationScreen view="glossary" />, all);
  assert.ok((await screen.findAllByText("farsi: unknown language")).length > 0);
  fireEvent.click(screen.getAllByRole("button", { name: "chino" })[0]!);
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^farsi/), "");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { term: "chino", targets: { fa: "چینو" } });
});

test("a term that is there already is refused on its field", async () => {
  renderScreen(<TranslationScreen view="glossary" />, all);
  fireEvent.click((await screen.findAllByRole("button", { name: "New term" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^Term/), "merino");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(
    (await within(dialog).findAllByText("This term is in the glossary already.")).length > 0,
  );
});

test("a glossary file is read here, and only a whole one can be sent", async () => {
  const { sent } = renderScreen(<TranslationScreen view="glossary" />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Import" }));
  const dialog = await screen.findByRole("dialog");
  const input = dialog.querySelector<HTMLInputElement>("input[type=file]")!;
  const send = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Import" });
  const choose = (text: string) => {
    const file = new File([text], "glossary.csv", { type: "text/csv" });
    // jsdom's own `File` cannot be read as text.
    Object.defineProperty(file, "text", { value: () => Promise.resolve(text) });
    fireEvent.change(input, { target: { files: [file] } });
  };

  choose("term,fa\n,x");
  assert.ok(await within(dialog).findByText("Row 2: the term is empty."));
  assert.ok(send.disabled);

  choose("term,fa\nmerino,مرینوس\nsuede,");
  assert.ok(await within(dialog).findByText(/^2 terms in glossary\.csv/));
  assert.ok(!send.disabled);
  fireEvent.click(send);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    rows: [{ term: "merino", targets: { fa: "مرینوس" } }, { term: "suede" }],
  });
  assert.ok(await screen.findByText("1 created · 1 updated"));
});

/** Opens the price of two entries. */
async function quoted(
  options: Parameters<typeof renderScreen>[1] = {},
  title = "Start translating at this price?",
) {
  const view = renderScreen(<TranslationScreen view="coverage" />, { ...all, ...options });
  fireEvent.click(await screen.findByRole("button", { name: "Bulk translate entries" }));
  const form = await screen.findByRole("dialog");
  // Not clicks: the list opens, and a choice is made, as the pointer goes down.
  fireEvent.pointerDown(within(form).getByRole("combobox", { name: /^Entries/ }));
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Spring collection/ }));
  fireEvent.pointerDown(await screen.findByRole("option", { name: /^Summer plans/ }));
  fireEvent.submit(form.querySelector("form")!);
  await screen.findByRole("heading", { name: title });
  return { ...view, dialog: screen.getByRole("dialog") };
}

test("a run is bought at the price that was shown, and is found again", async () => {
  const { sent, pushed, dialog } = await quoted();
  assert.ok(within(dialog).getByText("1 entry will be translated"));
  assert.ok(within(dialog).getByText("1 left out: already translated"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Start and pay" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [asked, bought] = writes(sent);
  assert.match(asked!.path, /estimate$/);
  assert.deepEqual(asked!.body, { entryIds: ["ent_1", "ent_2"], force: false });
  assert.deepEqual(bought!.body, {
    entryIds: ["ent_1", "ent_2"],
    force: false,
    quotedCostMinor: 8,
    quotedUnits: 4000,
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/translation/runs/blk_2"]));
  assert.ok(await screen.findByText("Latest bulk run"));
});

test("a price that moved is shown again before anything is bought", async () => {
  let estimates = 0;
  const { sent, pushed, dialog } = await quoted({
    answer: ({ method, path }) => {
      if (method !== "POST" || !path.includes("bulk-translate")) return null;
      if (!path.endsWith("/estimate")) {
        return {
          ok: false,
          status: 409,
          body: {
            error: {
              code: "CONFLICT",
              key: "translation_bulk.quote_expired",
              message: "The price has changed.",
            },
          },
        };
      }
      estimates += 1;
      return {
        ok: true,
        status: 200,
        body: {
          entries: 2,
          translatable: 2,
          targetLocales: ["en"],
          skipped: [],
          units: 4000 * estimates,
          memoryUnits: 0,
          currencyCode: "EUR",
          estimatedCostMinor: 800 * estimates,
          estimatedAvoidedCostMinor: 0,
          providerConfigured: true,
        },
      };
    },
  });
  assert.ok(within(dialog).getByText(/€8\.00/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Start and pay" }));
  assert.ok(await within(dialog).findByText(/^Since the estimate/));
  assert.ok(within(dialog).getByText(/€16\.00/));
  assert.equal(writes(sent).length, 3);
  assert.equal(pushed.length, 0);
});

test("without a provider there is no price, and nothing to start", async () => {
  const { dialog } = await quoted(
    {
      answer: ({ path }) =>
        path.endsWith("/estimate")
          ? {
              ok: true,
              status: 200,
              body: {
                entries: 2,
                translatable: 2,
                targetLocales: ["en"],
                skipped: [],
                units: 4000,
                memoryUnits: 0,
                currencyCode: "EUR",
                estimatedCostMinor: 0,
                estimatedAvoidedCostMinor: 0,
                providerConfigured: false,
              },
            }
          : null,
    },
    "Not priced",
  );
  assert.ok(within(dialog).getByText("No translation service is set up"));
  assert.equal(within(dialog).queryByRole("button", { name: "Start and pay" }), null);
});

test("a start that was refused says why, and leads back to the choice", async () => {
  const { sent, dialog } = await quoted({
    answer: ({ method, path }) =>
      method === "POST" && /bulk-translate\/?$/.test(path)
        ? {
            ok: false,
            status: 400,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                key: "translation_bulk.nothing_to_do",
                message: "Every selected entry is translated already.",
              },
            },
          }
        : null,
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Start and pay" }));
  assert.ok(await screen.findByText("Every selected entry is translated already."));
  fireEvent.click(screen.getByRole("button", { name: "Choose other entries" }));
  // What was chosen is still chosen.
  const again = within(await screen.findByRole("dialog"));
  assert.ok(await again.findByRole("heading", { name: "Bulk translate entries" }));
  assert.ok(again.getAllByText(/ent_1/).length > 0);
  assert.equal(writes(sent).length, 2);
});

test("a rejection carries its reason, and the queue shows the one before", async () => {
  const { sent } = renderScreen(<TranslationScreen view="review" />, all);
  assert.ok((await screen.findAllByText("Rejected: The tone is too casual.")).length > 0);
  const row = screen.getByRole("row", { name: /Cotton shirt/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Reject" }));
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^Reason/), "Too stiff");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { reason: "Too stiff" });
});

test("only the kinds the server allows are asked about, and entries when they are wanted", async () => {
  const { sent } = renderScreen(<TranslationScreen view="coverage" />, {
    permissions: all.permissions,
    capabilities: ["locales:manage"],
    search: "?language=en",
    answer: ({ path }) =>
      /translatable\/?$/.test(path)
        ? {
            ok: true,
            status: 200,
            body: {
              types: [
                { entityType: "entry", translatedAs: "rows", fields: [] },
                {
                  entityType: "coupon",
                  translatedAs: "fields",
                  fields: [{ field: "description", kind: "text" }],
                },
              ],
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Count entries" }));
  assert.ok(await screen.findByText("224 of 342 groups · 118 without English"));
  const kinds = sent.flatMap(({ query }) => query?.entityType ?? []);
  assert.deepEqual([...new Set(kinds)], ["coupon"]);
  fireEvent.click(screen.getByRole("button", { name: "Kinds you may translate" }));
  assert.ok(within(await screen.findByRole("dialog")).getByText(/one entry per language/));
});

test("a run says how far it is, and what became of each entry", async () => {
  renderScreen(<TranslationScreen view="run" params={{ id: "blk_1" }} />, all);
  assert.ok(await screen.findByRole("progressbar", { name: "Progress" }));
  assert.ok(screen.getByText("38,900 characters"));
  assert.ok(screen.getAllByText("Partial").length > 0);
});

test("the memory shows what it saved, and who approved each unit", async () => {
  renderScreen(<TranslationScreen view="memory" />, all);
  assert.ok((await screen.findAllByText("Free delivery")).length > 0);
  assert.ok(screen.getByText("€1.68"));
  assert.ok(screen.getAllByText("Human edit").length > 0);
});

test("a record is called by the name the server gives it, and by its id where it gives none", async () => {
  const coverage = (id: string) => ({
    ok: true as const,
    status: 200,
    body: {
      entityType: "contentType",
      locale: "en",
      total: 2,
      translated: 0,
      missing: [
        { id, name: "Blog post", missingFields: ["name"] },
        { id: "cty_gone", name: null, missingFields: ["name"] },
      ],
    },
  });
  renderScreen(<TranslationScreen view="coverage" />, {
    permissions: ["content.*.*", "content_types.*"],
    search: "?language=en&kind=contentType",
    answer: ({ path, query }) =>
      path.startsWith("/admin/i18n/coverage") && query?.entityType === "contentType"
        ? coverage("cty_blog")
        : path.startsWith("/admin/content-types")
          ? {
              ok: true,
              status: 200,
              body: {
                contentTypes: [{ id: "cty_blog", key: "blog", name: "Blog post" }],
                total: 1,
                page: 1,
                pageSize: 100,
              },
            }
          : null,
  });
  assert.ok(await screen.findByRole("link", { name: "Translate: Blog post" }));
  assert.ok(screen.getByRole("link", { name: "Translate: cty_gone" }));
});
