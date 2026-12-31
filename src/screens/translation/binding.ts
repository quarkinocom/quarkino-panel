import { locales } from "@/i18n/config";
import {
  getBulkTranslation,
  getTranslationReview,
  listEntries,
  listGlossaryTerms,
  listTranslatableTypes,
  listTranslationMemory,
  listTranslationReviews,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDateTime, formatList } from "@/lib/format";
import { toTranslations } from "@/lib/forms/translations";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { CoveragePage } from "./CoveragePage";
import { ImportDialog } from "./ImportDialog";
import { KindsDialog } from "./KindsDialog";
import { LeftOut } from "./LeftOut";
import { NotPriced, refusedRun } from "./run-refused";
import { QuoteDialog, type Quote } from "./QuoteDialog";
import { RecordForm } from "./RecordForm";
import { RunProgress } from "./RunProgress";
import {
  characters,
  fieldState,
  knownLanguage,
  languageName,
  type Language,
  providerChip,
  savedWords,
  savings,
  thisRun,
  type Asked,
  type Estimate,
  type MachineField,
  type Run,
  type Savings,
  type Sheet,
  type Term,
  type Unit,
  type Waiting,
} from "./translation";

type Entry = Row<"listEntries", "entries">;

const text = (value: unknown) => String(value ?? "").trim();
const listed = (parts: string[], { locale }: Reading) => formatList(parts, { locale });

/* ---- Review ------------------------------------------------------------- */

const review: ListBinding<Waiting> = {
  kind: "list",
  operation: listTranslationReviews,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-review" }],
  columns: {
    t: {
      value: ({ title, rejectionReason }, { words }) => ({
        title,
        subtitle: rejectionReason && words("rejected-because", { reason: rejectionReason }),
      }),
    },
    s: {
      value: ({ rejectedAt }, { words }): Chip =>
        rejectedAt
          ? { label: words("state-rejected"), tone: "warning" }
          : { label: words("state-waiting"), tone: "info" },
    },
    l: { value: ({ locale }) => locale },
    n: { value: ({ machineFields }) => machineFields },
    p: {
      value: ({ providerKeys }, reading) => providerKeys.map((key) => providerChip(key, reading)),
    },
    u: { value: ({ updatedAt }) => updatedAt },
  },
};

const changedCount = ({ fields }: Sheet) =>
  fields.filter(({ sourceChanged }) => sourceChanged).length;

const sheet: RecordBinding<Sheet> = {
  kind: "record",
  source: { operation: getTranslationReview },
  title: ({ title, locale }, reading) =>
    reading.words("sheet-title", { title, language: languageName(locale, reading) }),
  subtitle: ({ fields }, reading) => {
    const distinct = (parts: string[]) => listed([...new Set(parts)], reading);
    return fields.length === 0
      ? reading.words("no-machine-fields")
      : reading.words("sheet-subtitle", {
          count: fields.length,
          providers: distinct(
            fields.map((field) => providerChip(field.providerKey, reading).label),
          ),
          source: distinct(fields.map((field) => languageName(field.sourceLocale, reading))),
        });
  },
  chips: (record, { words }) => {
    const count = changedCount(record);
    return [
      { label: record.status === "DRAFT" ? words("draft") : record.status, tone: "neutral" },
      ...(count > 0
        ? [{ label: words("changed-fields", { count }), tone: "warning" } satisfies Chip]
        : []),
    ];
  },
  blocks: {
    callout: { kind: "callout" },
    "fields.source-next-to-machine-text": {
      kind: "table",
      operation: getTranslationReview,
      pick: ({ fields }: Sheet) => fields,
      rowId: ({ fieldPath }: MachineField) => fieldPath,
      rowName: ({ fieldPath }: MachineField) => fieldPath,
      empty: "no-machine-fields",
      columns: {
        f: { value: ({ fieldPath }: MachineField) => fieldPath },
        s: { value: ({ sourceText }: MachineField) => sourceText },
        m: { value: ({ machineText }: MachineField) => machineText },
        c: { value: fieldState },
      },
    },
  },
};

/** Opened from a row of the queue, or from the page of the same entry. */
type Judged = Waiting | Sheet;
const idOf = (judged: Judged) => ("entryId" in judged ? judged.entryId : judged.id);

const approve: ConfirmDialogBinding<Judged> = {
  kind: "confirm",
  values: (judged) => ({
    count: "fields" in judged ? judged.fields.length : judged.machineFields,
  }),
  request: (judged) => ({
    params: { id: idOf(judged) },
    // A row of the queue does not say which version it is of; the sheet does.
    ...("version" in judged && {
      body: { version: judged.version } satisfies Body<"approveTranslationReview">,
    }),
  }),
  // What is approved has left the queue, and its page has nothing more to show.
  after: (_answer, tools, judged) => {
    if ("entryId" in judged) tools.go("review");
  },
};

const reject: FormDialogBinding<Judged> = {
  kind: "form",
  fields: { reason: { name: "reason", rules: { maxLength: 500 } } },
  request: ({ reason }, _page, judged) => ({
    params: { id: idOf(judged) },
    body: (text(reason) ? { reason: text(reason) } : {}) satisfies Body<"rejectTranslationReview">,
  }),
};

/* ---- Glossary ----------------------------------------------------------- */

const targetChip = ([code, target]: [string, string], { words, locale }: Reading): Chip => {
  const language = knownLanguage(code, locale);
  // The server takes any word for a language, and never uses one it does not know.
  return language
    ? { label: words("target", { language, text: target }), tone: "info" }
    : { label: words("target-unknown", { code }), tone: "danger" };
};

const glossary: ListBinding<Term> = {
  kind: "list",
  operation: listGlossaryTerms,
  rowId: ({ id }) => id,
  rowName: ({ term }) => term,
  counts: [{ words: "count-terms" }],
  columns: {
    t: { value: ({ term }) => term },
    g: {
      value: ({ targets }, reading) => {
        const chips = Object.entries(targets).map((entry) => targetChip(entry, reading));
        return chips.length > 0
          ? chips
          : [{ label: reading.words("unchanged"), tone: "neutral" } satisfies Chip];
      },
    },
    u: { value: ({ updatedAt }) => updatedAt },
  },
};

const termFields: FieldBindings = {
  term: { name: "term", rules: { maxLength: 200 }, errors: ["glossary.term_exists"] },
  targets: {
    name: "targets",
    rules: { maxLength: 500 },
    // The panel's languages, and whatever else this term already has: only what
    // is on the form can be corrected.
    config: (reading, about) => {
      const own = Object.keys((about as Term | undefined)?.targets ?? {});
      return {
        locales: [...new Set<string>([...locales, ...own])].map((code) => ({
          code,
          label: languageName(code, reading),
        })),
      };
    },
  },
};

const termOf = (values: FormValues) => ({
  term: text(values.term),
  // An empty text is refused; a language left out has no translation of its own.
  targets: Object.fromEntries(
    Object.entries(toTranslations(values.targets)).flatMap(([code, target]) =>
      target.trim() ? [[code, target.trim()]] : [],
    ),
  ),
});

const term: FormDialogBinding<unknown> = {
  kind: "form",
  fields: termFields,
  request: (values) => ({ body: termOf(values) satisfies Body<"createGlossaryTerm"> }),
};

const termEdit: FormDialogBinding<Term> = {
  kind: "form",
  fields: termFields,
  initial: ({ term: word, targets }) => ({ term: word, targets }),
  request: (values, _page, { id }) => ({
    params: { id },
    body: termOf(values) satisfies Body<"updateGlossaryTerm">,
  }),
};

const deleteTerm: ConfirmDialogBinding<Term> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
  overtaken: ["glossary.not_found"],
};

/* ---- Memory ------------------------------------------------------------- */

const memory: RecordBinding<Savings> = {
  kind: "record",
  source: savings,
  blocks: {
    "all.stats": {
      kind: "stats",
      items: {
        "versions-served-from-memory": { value: ({ serves }: Savings) => serves },
        "characters-served": { value: ({ unitsServed }: Savings) => unitsServed },
        saved: { value: savedWords },
      },
    },
    "all.callout": { kind: "callout" },
    "all.units-newest-first": {
      kind: "table",
      operation: listTranslationMemory,
      rowId: ({ id }: Unit) => id,
      rowName: ({ sourceText }: Unit) => sourceText,
      empty: "no-units",
      columns: {
        l: {
          value: ({ sourceLocale, targetLocale }: Unit, { words }) =>
            words("from-to", { from: sourceLocale, to: targetLocale }),
        },
        c: { value: ({ context }: Unit) => context },
        s: { value: ({ sourceText }: Unit) => sourceText },
        t: { value: ({ targetText }: Unit) => targetText },
        v: {
          value: ({ approvedVia }: Unit, { words }) =>
            approvedVia === "review" || approvedVia === "human_edit"
              ? {
                  label: words(`via.${approvedVia}`),
                  tone: approvedVia === "review" ? "success" : "info",
                }
              : { label: approvedVia, tone: "neutral" },
        },
      },
    },
  },
};

/* ---- A bulk run --------------------------------------------------------- */

type Job = Run["jobs"][number];

const JOB_TONES: Record<Run["status"], Chip["tone"]> = {
  QUEUED: "warning",
  RUNNING: "info",
  COMPLETED: "success",
  PARTIAL: "warning",
  FAILED: "danger",
};
const isStatus = (status: string): status is Run["status"] => status in JOB_TONES;
const statusChip = ({ status }: Pick<Job, "status">, { words }: Reading): Chip =>
  isStatus(status)
    ? { label: words(`job.${status}`), tone: JOB_TONES[status] }
    : { label: status, tone: "neutral" };

const counted = (key: keyof Run["counts"]) => ({
  value: ({ counts }: Run) => counts[key],
});

const run: RecordBinding<Run> = {
  kind: "record",
  source: thisRun,
  subtitle: ({ counts, targetLocales, createdAt }, reading) =>
    reading.words("run-subtitle", {
      count: counts.total,
      languages: listed(
        targetLocales.map((code) => languageName(code, reading)),
        reading,
      ),
      when: formatDateTime(createdAt, { locale: reading.locale }),
    }),
  chips: (record, reading) => [statusChip(record, reading)],
  blocks: {
    "all.bars": { kind: "custom", Component: RunProgress },
    "all.stats": {
      kind: "stats",
      items: {
        done: counted("completed"),
        partly: counted("partial"),
        failed: counted("failed"),
        pending: counted("pending"),
      },
    },
    "all.cost": {
      kind: "fields",
      rows: {
        estimate: {
          value: ({ estimatedCostMinor, currencyCode }: Run, reading) => ({
            title: reading.money(estimatedCostMinor, currencyCode),
          }),
        },
        "characters-estimated": {
          value: ({ estimatedUnits }: Run, reading) => ({
            title: characters(estimatedUnits, reading),
          }),
        },
        "quoted-at-start": {
          value: ({ quotedCostMinor, quotedUnits, currencyCode }: Run, reading) =>
            quotedCostMinor === null
              ? null
              : {
                  title: reading.money(quotedCostMinor, currencyCode),
                  subtitle: quotedUnits === null ? null : characters(quotedUnits, reading),
                },
        },
        "actually-bought": {
          value: ({ usageUnits }: Run, reading) => ({ title: characters(usageUnits, reading) }),
        },
        "from-memory": {
          value: ({ estimatedMemoryUnits }: Run, reading) => ({
            title: characters(estimatedMemoryUnits, reading),
          }),
        },
      },
    },
    "all.jobs": {
      kind: "table",
      operation: getBulkTranslation,
      pick: ({ jobs }: Run) => jobs,
      rowId: ({ id }: Job) => id,
      rowName: ({ entryId }: Job) => entryId,
      empty: "no-jobs",
      columns: {
        e: { value: ({ entryId }: Job) => entryId },
        s: { value: statusChip },
      },
    },
    "all.left-out": { kind: "custom", Component: LeftOut },
    "all.callout": { kind: "callout" },
  },
};

const askedFor = (values: FormValues): Asked => {
  const targets = (values.targetLocales ?? []) as string[];
  return {
    entryIds: (values.entryIds ?? []) as string[],
    // None is every enabled language, and is said by leaving it out.
    ...(targets.length > 0 && { targetLocales: targets }),
    force: values.force === true,
  };
};

/** Asks the price, which is free. The dialog after it is the one that buys. */
const bulk: FormDialogBinding<Run | Partial<Quote> | undefined> = {
  kind: "form",
  fields: {
    entryIds: {
      name: "entryIds",
      errors: ["translation_bulk.too_many", "entry.not_found"],
      choices: {
        operation: listEntries,
        choice: ({ id, title, locale }: Entry) =>
          id ? { value: id, label: [title ?? id, locale].filter(Boolean).join(" · ") } : null,
        search: {
          first: {
            operation: listEntries,
            query: () => ({ filters: {}, sort: [{ field: "updatedAt", dir: "desc" }] }),
          },
        },
      },
    },
    targetLocales: {
      name: "targetLocales",
      choices: {
        operation: listTranslatableTypes,
        pick: ({ locales: on }: Answer<"listTranslatableTypes">) => on,
        choice: ({ code }: Language, _page, _about, reading) => ({
          value: code,
          label: languageName(code, reading),
        }),
      },
    },
    force: { name: "force" },
  },
  // From a run it is the same again, and from a refused one the choice to change.
  initial: (from) => ({
    entryIds:
      from && "jobs" in from
        ? [...new Set([...from.jobs, ...from.skipped].map(({ entryId }) => entryId))]
        : (from?.asked?.entryIds ?? []),
    targetLocales: from && "jobs" in from ? from.targetLocales : (from?.asked?.targetLocales ?? []),
    force: from && "jobs" in from ? from.force : (from?.asked?.force ?? false),
  }),
  request: (values) => ({ body: askedFor(values) }),
  after: (estimate: Estimate, tools, values) =>
    tools.open(estimate.providerConfigured ? "quote" : "quoteNone", {
      asked: askedFor(values),
      estimate,
    } satisfies Quote),
};

export const binding: PageBinding = {
  // A sheet's own title has the language beside it, and the dialogs ask about the entry.
  recordName: (record: Partial<Sheet>) => record.title,
  views: {
    coverage: { kind: "custom", Component: CoveragePage },
    record: { kind: "custom", Component: RecordForm },
    review,
    sheet,
    glossary,
    memory,
    run,
  },
  actions: {
    "correct-in-the-entry-editor": {
      href: ({ entryId }: Sheet) => `/content/entries/${encodeURIComponent(entryId)}/edit`,
    },
  },
  dialogs: {
    bulk,
    quote: { kind: "custom", Component: QuoteDialog },
    quoteNone: { kind: "custom", Component: NotPriced },
    runEmpty: { kind: "custom", Component: refusedRun("runEmpty") },
    runBusy: { kind: "custom", Component: refusedRun("runBusy") },
    runNoPublish: { kind: "custom", Component: refusedRun("runNoPublish") },
    kinds: { kind: "custom", Component: KindsDialog },
    approve,
    reject,
    term,
    termEdit,
    deleteTerm,
    import: { kind: "custom", Component: ImportDialog },
  },
};
