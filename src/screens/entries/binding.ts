import {
  getEntryTranslationGroup,
  getRecordHistory,
  listBulkActions,
  listEntries,
  listEntryPrices,
  listEntryRows,
  listEntryVersions,
  listIncomingEntryReferences,
  listLabels,
  listPriceLists,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { locales } from "@/i18n/config";
import { formatDate, formatList, formatNumber, metaLine } from "@/lib/format";
import type {
  BulkAskBinding,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBinding,
  FieldsBlockBinding,
  FormDialogBinding,
  ListBinding,
  ListBlockBinding,
  PageBinding,
  Reading,
  RecordBinding,
  StatsBlockBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { ApplyTemplateDialog, PublishDialog, RollbackDialog, TranslateDialog } from "./ask-dialogs";
import { AssistDialog } from "./assist";
import { BasePrice } from "./BasePrice";
import { AddBlockDialog, EditBlockDialog } from "./block-dialogs";
import { DeleteEntryDialog } from "./DeleteEntryDialog";
import {
  canPublish,
  chipsOf,
  coverage,
  eventChip,
  languageName,
  moment,
  pinOf,
  pointing,
  priceState,
  statusChip,
  STATUSES,
  thisEntry,
  typeNames,
  validity,
  type Coverage,
  type Entry,
  type EntryRow,
  type Price,
  type Reference,
  type Sister,
  type Version,
} from "./entries";
import { EditEntry, NewEntry } from "./entry-pages";
import { EntryLabels } from "./EntryLabels";
import { EntryTerms, TermsDialog } from "./EntryTerms";
import { PlaceInTree } from "./PlaceInTree";
import { EntryPreviewDialog } from "./EntryPreviewDialog";
import { EntryValues, InheritedValues } from "./EntryValues";
import {
  blockUp,
  countIn,
  placedRows,
  rowName,
  rowUp,
  shapeName,
  SHAPES,
  type PlacedBlock,
  type PlacedRow,
} from "./layout";
import { LayoutBlocks } from "./LayoutBlocks";
import { AddRowDialog, CopyRowDialog, MoveBlockDialog } from "./layout-dialogs";
import { PriceDialog } from "./PriceDialog";
import { EffectiveDialog, JobDialog, VersionDialog } from "./read-dialogs";
import { SpecsDialog } from "./lazy";
import { SpecSheet } from "./SpecSheet";
import { useHiddenTabs, useLayoutClosed, useOfType, type OfType } from "./useKnown";
import { CoverageList, LastJob } from "./entry-translations";
import { savedViewsFor } from "../saved-views";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const time = (value: unknown) => text(value) || null;
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);
const count = (value: number | undefined, { locale }: Reading) =>
  formatNumber(value ?? 0, { locale });

/* ---- The lists ---------------------------------------------------------- */

const row = {
  rowId: ({ id }: EntryRow) => id!,
  rowName: ({ title }: EntryRow) => title ?? "",
  rowParams: ({ id }: EntryRow) => ({ id: id! }),
};
const named = ({ title, slug }: { title?: string; slug?: string }) => ({
  title: title ?? "",
  subtitle: slug,
});
type Label = Row<"listLabels", "labels">;

/** A label is sent by its key, which is what core's bulk label actions take. */
const labelAsk: BulkAskBinding = {
  key: "label",
  label: "bulk-label",
  choices: {
    operation: listLabels,
    query: () => ({ filters: { ownerType: "entries" } }),
    choice: (label: Label) =>
      label.canApply === false
        ? null
        : { value: label.key, label: label.displayName ?? label.name },
  },
};

const PIN_ASKS: BulkAskBinding[] = [
  { key: "order", label: "order", help: "order-help", kind: "number", optional: true },
  { key: "until", label: "until", help: "until-help", kind: "datetime", optional: true },
];

const typeColumn = { value: ({ contentTypeId }: EntryRow) => contentTypeId, names: typeNames };
const byType = { key: "contentTypeId", choices: typeNames };

const list: ListBinding<EntryRow> = {
  kind: "list",
  operation: listEntries,
  ...row,
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "drafts",
      words: "figure-drafts",
      filter: { key: "status", value: "DRAFT" },
      tone: "warning",
    },
    {
      name: "published",
      words: "figure-published",
      filter: { key: "status", value: "PUBLISHED" },
      tone: "success",
    },
    {
      name: "toPublish",
      words: "figure-to-publish",
      filter: { key: "schedule", value: "publish" },
      tone: "info",
    },
    {
      name: "toUnpublish",
      words: "figure-to-unpublish",
      filter: { key: "schedule", value: "unpublish" },
      tone: "neutral",
    },
  ],
  searchUnsorted: true,
  searchHint: ({ filters }, reading) => {
    const locale = filters?.locale;
    return typeof locale === "string" && locale
      ? reading.words("search-in", { language: languageName(locale, reading) })
      : reading.words("search-in-every");
  },
  columns: {
    title: { value: named, sort: "title" },
    type: typeColumn,
    status: { value: chipsOf },
    loc: { value: ({ locale }, reading) => locale && languageName(locale, reading) },
    author: { value: ({ author }) => author?.displayName },
    updated: { value: ({ updatedAt }) => updatedAt, sort: "updatedAt" },
  },
  filters: {
    "content-type": byType,
    status: {
      key: "status",
      options: (reading) =>
        STATUSES.map((value) => ({ value, label: statusChip(value, reading)!.label })),
    },
    language: {
      key: "locale",
      options: (reading) =>
        locales.map((value) => ({ value, label: languageName(value, reading) })),
    },
    schedule: {
      key: "schedule",
      options: ({ words }) => [
        { value: "publish", label: words("figure-to-publish") },
        { value: "unpublish", label: words("figure-to-unpublish") },
      ],
    },
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        query: () => ({ filters: { ownerType: "entries" } }),
        choice: ({ key, name, displayName }: Label) => ({
          value: key,
          label: displayName ?? name,
        }),
      },
    },
    template: {
      key: "isTemplate",
      options: ({ words }) => [
        { value: "true", label: words("only-templates") },
        { value: "false", label: words("no-templates") },
      ],
    },
    created: { key: "created", range: true },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "entries" },
    acts: {
      publish: "publish",
      unpublish: "unpublish",
      pin: "pin",
      unpin: "unpin",
      duplicate: "duplicate",
      "move-to-trash": "delete",
      label: "apply_label",
      "remove-a-label": "remove_label",
    },
    namedByServer: true,
    rehearses: true,
    most: 200,
    subject: "entries",
    asks: { label: [labelAsk], "remove-a-label": [labelAsk], pin: PIN_ASKS },
  },
  // The views an editor keeps over the list, as tabs, each with its count.
  savedViews: {
    ...savedViewsFor("entries", listEntries.list),
    // What the figures above do not already narrow the list to.
    presets: {
      operation: listEntries,
      items: [
        { id: "templates", label: "preset-templates", filters: () => ({ isTemplate: "true" }) },
        {
          id: "mine",
          label: "preset-mine",
          filters: (me) => (me ? { createdBy: me } : null),
          scope: "PRIVATE",
        },
      ],
    },
  },
};

const trash: ListBinding<EntryRow> = {
  kind: "list",
  operation: listEntries,
  ...row,
  counts: [{ words: "count-in-trash" }],
  searchUnsorted: true,
  query: () => ({ filters: { deleted: "only" } }),
  columns: {
    title: { value: named },
    type: typeColumn,
    was: { value: ({ status }, reading) => statusChip(status, reading) },
    when: { value: ({ deletedAt }) => deletedAt },
  },
  filters: { "content-type": byType },
};

/* ---- One entry ---------------------------------------------------------- */

const priceListNames: ChoiceSource = {
  operation: listPriceLists,
  choice: ({ id, name }: Row<"listPriceLists", "priceLists">) => ({ value: id, label: name }),
};

const prices: TableBlockBinding<Price> = {
  kind: "table",
  operation: listEntryPrices,
  rowId: ({ id }) => id,
  rowName: ({ currencyCode }) => currencyCode,
  empty: "no-prices",
  columns: {
    cur: { value: ({ currencyCode }) => currencyCode },
    list: { value: ({ priceListId }) => priceListId, names: priceListNames },
    amount: {
      value: ({ amountMinor, currencyCode }, { money }) => money(amountMinor, currencyCode),
    },
    compare: {
      value: ({ compareAtMinor, currencyCode }, { money }) =>
        typeof compareAtMinor === "number" ? money(compareAtMinor, currencyCode) : null,
    },
    valid: { value: validity },
    s: { value: (price, reading) => priceState(price, reading) },
  },
};

const NO_SISTERS: Sister[] = [];
const group: TableBlockBinding<Sister> = {
  kind: "table",
  operation: getEntryTranslationGroup,
  pick: ({ entries }: Answer<"getEntryTranslationGroup">) => entries ?? NO_SISTERS,
  rowId: ({ id }) => id!,
  rowName: ({ locale = "" }, reading) => languageName(locale, reading),
  rowParams: ({ id }) => ({ id: id! }),
  empty: "no-sisters",
  columns: {
    loc: { value: ({ locale }, reading) => locale && languageName(locale, reading) },
    t: { value: named },
    s: { value: ({ status }, reading) => statusChip(status, reading) },
  },
};

const references: TableBlockBinding<Reference> = {
  kind: "table",
  operation: listIncomingEntryReferences,
  pick: pointing,
  rowId: ({ fromEntryId, fieldKey }) => `${fromEntryId}/${fieldKey}`,
  rowName: ({ fromTitle }) => fromTitle ?? "",
  rowParams: ({ fromEntryId }) => ({ id: fromEntryId! }),
  empty: "no-references",
  columns: {
    t: { value: ({ fromTitle, fromSlug }) => named({ title: fromTitle, slug: fromSlug }) },
    f: { value: ({ fieldKey }) => fieldKey },
    s: { value: ({ fromStatus }, reading) => statusChip(fromStatus, reading) },
  },
};

type Change = Answer<"getRecordHistory">["changes"][number];

/** A text field may hold a whole page. */
const SHOWN = 120;
const history: TimelineBlockBinding<Change> = {
  kind: "timeline",
  operation: getRecordHistory,
  params: ({ id = "" }) => ({ targetType: "entry", targetId: id }),
  rowId: ({ id }) => id,
  rowName: ({ changes, operation }, { locale }) =>
    formatList(
      changes.map(({ label }) => label),
      { locale },
    ) || operation,
  empty: "no-history",
  entry: ({ changes, operation, actor, occurredAt }, { words, locale }) => {
    const said = (value: string | null, recorded: boolean) => {
      if (!recorded) return words("withheld-value");
      if (!value) return words("empty");
      return value.length > SHOWN ? `${value.slice(0, SHOWN)}…` : value;
    };
    const values = changes.map(({ label, oldValue, newValue, valuesRecorded }) => {
      const both = words("changed-from-to", {
        before: said(oldValue, valuesRecorded),
        after: said(newValue, valuesRecorded),
      });
      return changes.length > 1 ? `${label}: ${both}` : both;
    });
    return {
      title:
        changes.length > 0
          ? words("changed", {
              field: formatList(
                changes.map(({ label }) => label),
                { locale },
              ),
            })
          : operation,
      detail: metaLine([...values, actor?.displayName ?? words("by-system")], { locale }),
      at: occurredAt,
    };
  },
};

const isLimited = ({ visibleToRoleIds }: Entry) => (visibleToRoleIds ?? []).length > 0;

const detail: RecordBinding<Entry> = {
  kind: "record",
  source: thisEntry,
  title: ({ title }) => title ?? "",
  subtitle: ({ slug, locale: language = "", author, updatedAt }, reading) =>
    metaLine(
      [
        slug,
        languageName(language, reading),
        author?.displayName,
        updatedAt && formatDate(updatedAt, { locale: reading.locale }),
      ],
      { locale: reading.locale },
    ),
  chips: chipsOf,
  blocks: {
    callout: { kind: "callout", when: ({ status }: Entry) => status === "PUBLISHED" },
    "content.fields": { kind: "custom", Component: EntryValues },
    "content.inherited": { kind: "custom", Component: InheritedValues },
    "content.publishing": {
      kind: "fields",
      rows: {
        status: { value: ({ status }, reading) => statusChip(status, reading) },
        "first-published": { value: ({ publishedAt }, reading) => moment(publishedAt, reading) },
        "publishes-on": {
          value: ({ scheduledPublishAt }, reading) => moment(scheduledPublishAt, reading),
        },
        "unpublishes-on": {
          value: ({ scheduledUnpublishAt }, reading) => moment(scheduledUnpublishAt, reading),
        },
        pin: { value: pinOf },
        template: { value: ({ isTemplate }) => isTemplate === true },
      },
    } satisfies FieldsBlockBinding<Entry>,
    "content.seo": {
      kind: "fields",
      rows: {
        "seo-title": { value: ({ seo }) => seo?.metaTitle ?? seo?.title },
        description: { value: ({ seo }) => seo?.metaDescription ?? seo?.description },
      },
    } satisfies FieldsBlockBinding<Entry>,
    "content.visibility": {
      kind: "list",
      items: {
        everyone: { when: (entry) => !isLimited(entry) },
        "some-roles-only": {
          when: isLimited,
          chip: ({ visibleToRoleIds }, { words }) => ({
            label: words("roles-count", { count: visibleToRoleIds?.length ?? 0 }),
            tone: "info",
          }),
        },
      },
    } satisfies ListBlockBinding<Entry>,
    "content.labels": { kind: "custom", Component: EntryLabels },
    "content.place-in-the-tree": { kind: "custom", Component: PlaceInTree },
    "terms-and-specs.terms": { kind: "custom", Component: EntryTerms },
    "terms-and-specs.spec-sheet": { kind: "custom", Component: SpecSheet },
    "prices.base-price": { kind: "custom", Component: BasePrice },
    "prices.authored-prices": prices,
    "translations.translation-group": group,
    "translations.stats": {
      kind: "stats",
      source: coverage,
      items: {
        covered: { value: ({ covered }, reading) => count(covered, reading) },
        stale: { value: ({ stale }, reading) => count(stale, reading) },
        missing: { value: ({ missing }, reading) => count(missing, reading) },
        "languages-awaiting-review": {
          value: ({ locales = [] }, reading) =>
            count(locales.filter(({ reviewNeeded }) => reviewNeeded).length, reading),
        },
      },
    } satisfies StatsBlockBinding<Coverage>,
    "translations.translation-coverage": { kind: "custom", Component: CoverageList },
    "translations.last-translation-job": { kind: "custom", Component: LastJob },
    "references.entries-that-point-to-this-one": references,
    "change-history.who-changed-what": history,
  },
  useHiddenTabs,
};

const layout: RecordBinding<Entry> = {
  kind: "record",
  source: thisEntry,
  title: ({ title = "" }, { words }) => words("layout-of", { name: title }),
  blocks: {
    "all.rows": {
      kind: "table",
      operation: listEntryRows,
      pick: placedRows,
      rowId: ({ id }) => id,
      rowName,
      empty: "no-rows",
      columns: {
        r: {
          value: (row, reading) => ({
            title: rowName(row, reading),
            subtitle: shapeName(row.shape, reading),
          }),
        },
        n: { value: countIn },
      },
    } satisfies TableBlockBinding<PlacedRow>,
    "all.blocks": { kind: "custom", Component: LayoutBlocks },
  },
  // A type not built of rows and columns has no layout to arrange.
  useClosed: useLayoutClosed,
};

const versions: RecordBinding<Entry> = {
  kind: "record",
  source: thisEntry,
  title: ({ title = "" }, { words }) => words("versions-of", { name: title }),
  blocks: {
    "all.table": {
      kind: "table",
      operation: listEntryVersions,
      rowId: ({ id }) => id,
      rowName: ({ versionNumber }, { words }) => words("version", { number: versionNumber }),
      empty: "no-versions",
      columns: {
        e: { value: eventChip },
        t: { value: named },
        s: { value: ({ status }, reading) => statusChip(status, reading) },
        who: { value: ({ createdBy }) => createdBy?.displayName },
        when: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
      },
    } satisfies TableBlockBinding<Version>,
  },
};

/* ---- Its dialogs -------------------------------------------------------- */

const ofRow = {
  kind: "confirm",
  request: ({ id }: { id?: string }) => ({ params: { id: id! } }),
} satisfies ConfirmDialogBinding<{ id?: string }>;

/** The spec draws one type's address before the slug; every type has its own. */
const slugOnly = { config: () => ({ prefix: undefined }) } satisfies Partial<FieldBinding>;

/** A pin reaches every language, those out of the operator's sight too. */
const affected = ({ affected }: Answer<"pinEntry">) => ({ count: affected });

const pin: FormDialogBinding<EntryRow> = {
  kind: "form",
  fields: {
    order: { name: "order", rules: { min: 0 }, errors: ["entry.pin_order_not_integer"] },
    until: { name: "until", errors: ["entry.pin_until_in_the_past", "entry.pin_until_too_far"] },
  },
  // Pinning again is how a pin is changed, so it opens on the one there is.
  initial: ({ pinnedAt, pinnedOrder, pinnedUntil }) =>
    pinnedAt ? { order: pinnedOrder, until: pinnedUntil } : {},
  answered: affected,
  request: ({ order, until }, _page, { id }) => ({
    params: { id: id! },
    body: {
      ...(typeof order === "number" && { order }),
      ...(text(until) && { until: text(until) }),
    } satisfies Body<"pinEntry">,
  }),
};

const schedule: FormDialogBinding<Entry> = {
  kind: "form",
  fields: {
    pub: {
      name: "publishAt",
      errors: ["entry.schedule_must_be_future", "entry.schedule_already_published"],
    },
    unpub: { name: "unpublishAt", errors: ["entry.unpublish_after_publish"] },
  },
  initial: ({ scheduledPublishAt, scheduledUnpublishAt }) => ({
    publishAt: scheduledPublishAt,
    unpublishAt: scheduledUnpublishAt,
  }),
  request: ({ publishAt, unpublishAt }) => ({
    body: {
      publishAt: time(publishAt),
      unpublishAt: time(unpublishAt),
    } satisfies Body<"scheduleEntry">,
  }),
};

/** Entries of the same type as the one the dialog is about, by a search. */
const alike = (fits: (row: EntryRow, about: Entry) => boolean) =>
  ({
    operation: listEntries,
    query: (_page: unknown, { contentTypeId }: Entry) => ({
      filters: { contentTypeId: contentTypeId! },
    }),
    choice: (row: EntryRow, _page: unknown, about: Entry) =>
      row.id !== about.id && fits(row, about)
        ? { value: row.id!, label: `${row.title} · ${row.locale}` }
        : null,
    search: {},
  }) satisfies FieldBinding["choices"];

const parent: FormDialogBinding<Entry> = {
  kind: "form",
  fields: {
    parent: {
      name: "parentId",
      errors: [
        "entry.parent_is_self",
        "entry.parent_would_cycle",
        "entry.parent_wrong_type",
        "entry.parent_wrong_locale",
        "entry.hierarchy_too_deep",
      ],
      choices: alike((row, { locale }) => row.locale === locale),
      when: ({ top }) => top !== true,
    },
    top: { name: "top" },
  },
  // Nothing chosen is not the same as the top: it is sent as nothing, and refused.
  request: ({ parentId, top }) => ({
    body: top === true ? { parentId: null } : parentId ? { parentId } : {},
  }),
};

const SCOPE = {
  fields: "fields",
  "blocks-and-layout": "blocks",
  terms: "terms",
  specs: "specs",
  attachments: "attachments",
  references: "references",
  prices: "prices",
  "child-pages-up-to-5-levels": "children",
} as const;

const duplicate: FormDialogBinding<EntryRow> = {
  kind: "form",
  fields: {
    title: { name: "title" },
    slug: {
      name: "slug",
      errors: ["entry.slug_exists"],
      // Several copies cannot share one.
      when: ({ count: copies }) => (whole(copies) ?? 1) === 1,
      ...slugOnly,
    },
    count: { name: "count", rules: { min: 1, max: 20 } },
    scope: { name: "scope", values: SCOPE },
  },
  initial: () => ({
    count: 1,
    scope: Object.values(SCOPE).filter((part) => part !== "children"),
  }),
  request: ({ title, slug, count: copies, scope }, _page, { id }) => {
    const chosen = Array.isArray(scope) ? (scope as string[]) : [];
    return {
      params: { id: id! },
      body: {
        ...(text(title) && { title: text(title) }),
        ...(text(slug) && (whole(copies) ?? 1) === 1 && { slug: text(slug) }),
        count: whole(copies) ?? 1,
        scope: Object.fromEntries(
          Object.values(SCOPE).map((part) => [part, chosen.includes(part)]),
        ),
      } satisfies Body<"duplicateEntry">,
    };
  },
  after: ({ entries = [] }: Answer<"duplicateEntry">, tools) => {
    if (entries[0]?.id) tools.go("detail", { id: entries[0].id });
  },
};

const NO_LOCALES: string[] = [];
const addTranslation: FormDialogBinding<Entry> = {
  kind: "form",
  fields: {
    loc: {
      name: "locale",
      errors: ["entry.translation_locale_exists"],
      choices: {
        operation: getEntryTranslationGroup,
        pick: ({ missingLocales }: Answer<"getEntryTranslationGroup">) =>
          missingLocales ?? NO_LOCALES,
        choice: (code: string, _page, _about, reading) => ({
          value: code,
          label: languageName(code, reading),
        }),
      },
    },
    mode: { name: "mode", values: { "a-copy-of-this-entry": "clone", blank: "blank" } },
    slug: { name: "slug", errors: ["entry.slug_exists"], ...slugOnly },
  },
  initial: () => ({ mode: "clone" }),
  request: ({ locale, mode, slug }) => ({
    body: {
      locale: text(locale),
      mode: mode as Body<"createEntryTranslation">["mode"],
      ...(text(slug) && { slug: text(slug) }),
    } satisfies Body<"createEntryTranslation">,
  }),
  after: ({ entry }: Answer<"createEntryTranslation">, tools) => {
    if (entry?.id) tools.go("edit", { id: entry.id });
  },
};

const link: FormDialogBinding<Entry> = {
  kind: "form",
  fields: {
    target: {
      name: "targetEntryId",
      errors: ["entry.translation_type_mismatch", "entry.translation_locale_exists"],
      choices: alike((row, { locale }) => row.locale !== locale),
    },
  },
  request: ({ targetEntryId }) => ({
    body: { targetEntryId: text(targetEntryId) } satisfies Body<"linkEntryTranslation">,
  }),
};

const reshape: FormDialogBinding<PlacedRow> = {
  kind: "form",
  fields: {
    shape: {
      name: "shape",
      errors: ["layout.reshape_would_discard_blocks", "layout.shape_unknown"],
      options: (reading) => SHAPES.map((value) => ({ value, label: shapeName(value, reading) })),
    },
  },
  initial: ({ shape }) => ({ shape }),
  request: ({ shape }, _page, { id }) => ({
    params: { rowId: id },
    body: { shape: shape as PlacedRow["shape"] } satisfies Body<"updateEntryRow">,
  }),
};

/** The dialog has said that what is inside goes too, so the server need not ask. */
const withContents = { force: "true" };

const canPin = (_entry: EntryRow, known?: unknown) =>
  (known as OfType | undefined)?.pinning !== false;

/* ---- The page ----------------------------------------------------------- */

export const binding: PageBinding = {
  recordName: ({ title }: Entry) => title,
  views: {
    list,
    trash,
    detail,
    form: { kind: "custom", Component: NewEntry },
    edit: { kind: "custom", Component: EditEntry },
    layout,
    versions,
  },
  // The actions ask it whether the entry's type is pinned at all.
  useKnown: useOfType,
  actions: {
    "pin-to-the-top": { when: canPin },
    "change-pin": { when: canPin },
    unpin: {
      when: ({ pinnedAt }: EntryRow) => Boolean(pinnedAt),
      request: ({ id }: EntryRow) => ({ params: { id: id! } }),
      answered: affected,
    },
    publish: { when: canPublish },
    "publish-drafts": { when: canPublish },
    unpublish: { when: ({ status }: Entry) => status === "PUBLISHED" },
    "move-up": {
      when: ({ number }: PlacedRow) => number > 1,
      request: (row: PlacedRow) => ({ body: rowUp(row) }),
    },
    "move-block-up": {
      when: ({ index }: PlacedBlock) => index > 0,
      request: (placed: PlacedBlock) => ({ body: blockUp(placed) }),
    },
    // One the entry's answer does not have cannot be opened.
    "edit-data-and-timing": { when: ({ block }: PlacedBlock) => block !== undefined },
  },
  dialogs: {
    publish: { kind: "custom", Component: PublishDialog },
    unpublish: ofRow,
    schedule,
    pin,
    parent,
    duplicate,
    delete: { kind: "custom", Component: DeleteEntryDialog },
    restore: {
      ...ofRow,
      answered: ({ entry }: Answer<"restoreEntry">) => ({ slug: entry.slug ?? "" }),
    } satisfies ConfirmDialogBinding<EntryRow>,
    preview: { kind: "custom", Component: EntryPreviewDialog },
    revoke: ofRow,
    effective: { kind: "custom", Component: EffectiveDialog },
    terms: { kind: "custom", Component: TermsDialog },
    specs: { kind: "custom", Component: SpecsDialog },
    price: { kind: "custom", Component: PriceDialog },
    deletePrice: {
      kind: "confirm",
      values: ({ currencyCode }) => ({ currency: currencyCode }),
      request: ({ id }) => ({ params: { priceId: id } }),
    } satisfies ConfirmDialogBinding<Price>,
    addTranslation,
    link,
    unlink: {
      ...ofRow,
      values: ({ locale = "" }, reading) => ({ language: languageName(locale, reading) }),
    } satisfies ConfirmDialogBinding<Sister>,
    translate: { kind: "custom", Component: TranslateDialog },
    job: { kind: "custom", Component: JobDialog },
    addRow: { kind: "custom", Component: AddRowDialog },
    reshape,
    removeRow: {
      kind: "confirm",
      request: ({ id }) => ({ params: { rowId: id }, query: withContents }),
    } satisfies ConfirmDialogBinding<PlacedRow>,
    copyRow: { kind: "custom", Component: CopyRowDialog },
    addBlock: { kind: "custom", Component: AddBlockDialog },
    editBlock: { kind: "custom", Component: EditBlockDialog },
    removeBlock: {
      kind: "confirm",
      request: ({ id }) => ({ params: { blockId: id }, query: withContents }),
    } satisfies ConfirmDialogBinding<PlacedBlock>,
    applyTemplate: { kind: "custom", Component: ApplyTemplateDialog },
    assist: { kind: "custom", Component: AssistDialog },
    version: { kind: "custom", Component: VersionDialog },
    rollback: { kind: "custom", Component: RollbackDialog },
    moveBlock: { kind: "custom", Component: MoveBlockDialog },
  },
};
