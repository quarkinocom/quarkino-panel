import {
  getEntry,
  getEntryInheritance,
  getEntrySpecs,
  getEntryTranslationCoverage,
  getEntryTranslationJob,
  listContentTypes,
  listIncomingEntryReferences,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import type { Chip, ChoiceSource, Reading, RecordSource } from "@/lib/pages/binding";

export type Entry = NonNullable<Answer<"getEntry">["entry"]>;
export type EntryRow = Row<"listEntries", "entries">;
export type TypeRow = Row<"listContentTypes", "contentTypes">;
export type Price = Row<"listEntryPrices", "prices">;
export type Sister = Row<"getEntryTranslationGroup", "entries">;
export type Reference = Row<"listIncomingEntryReferences", "references">;
export type Version = Row<"listEntryVersions", "versions">;
export type Coverage = Answer<"getEntryTranslationCoverage">;
export type Job = NonNullable<Answer<"getEntryTranslationJob">["job"]>;
export type Specs = Answer<"getEntrySpecs">;
export type Inheritance = Answer<"getEntryInheritance">;

export const thisEntry: RecordSource<Entry> = {
  operation: getEntry,
  pick: ({ entry }: Answer<"getEntry">) => entry,
};
export const inheritance: RecordSource<Inheritance> = { operation: getEntryInheritance };
export const specs: RecordSource<Specs> = { operation: getEntrySpecs };
export const coverage: RecordSource<Coverage> = { operation: getEntryTranslationCoverage };

const NO_REFERENCES: Reference[] = [];
export const pointing = ({ references }: Answer<"listIncomingEntryReferences">) =>
  references ?? NO_REFERENCES;
export const pointingAt = (id: string): RecordSource<Reference[]> => ({
  operation: listIncomingEntryReferences,
  params: () => ({ id }),
  pick: pointing,
});
export const jobOf = (id: string, jobId: string): RecordSource<Job> => ({
  operation: getEntryTranslationJob,
  params: () => ({ id, jobId }),
  pick: ({ job }: Answer<"getEntryTranslationJob">) => job,
});

/** What a type's id is called. A block is no page of its own, so no entry has its type. */
export const typeNames: ChoiceSource = {
  operation: listContentTypes,
  choice: ({ id, key, name, kind }: TypeRow) =>
    kind === "BLOCK" ? null : { value: id!, label: name ?? key! },
};

/* ---- States ------------------------------------------------------------- */

const STATUS_TONES: Record<string, Chip["tone"]> = {
  DRAFT: "warning",
  PUBLISHED: "success",
  ARCHIVED: "neutral",
};
export const STATUSES = Object.keys(STATUS_TONES);

/** A status the panel has no word for is said in the server's own. */
export const statusChip = (status: string | undefined, { words }: Reading): Chip | null =>
  status
    ? {
        label: STATUSES.includes(status) ? words(`status-${status}`) : status,
        tone: STATUS_TONES[status] ?? "neutral",
      }
    : null;

export const chipsOf = (entry: Entry | EntryRow, reading: Reading): Chip[] => {
  const status = statusChip(entry.status, reading);
  return [
    ...(status ? [status] : []),
    ...(entry.scheduledPublishAt || entry.scheduledUnpublishAt
      ? [{ label: reading.words("scheduled"), tone: "info" as const }]
      : []),
    ...(entry.pinnedAt
      ? [
          {
            label: entry.pinnedUntil
              ? reading.words("pinned-until", { until: moment(entry.pinnedUntil, reading)! })
              : reading.words("pinned"),
            tone: "progress" as const,
          },
        ]
      : []),
    ...(entry.isTemplate ? [{ label: reading.words("template"), tone: "neutral" as const }] : []),
  ];
};

/** Its place among the pinned ones, and when that ends. */
export const pinOf = ({ pinnedAt, pinnedOrder, pinnedUntil }: Entry, reading: Reading) => {
  if (!pinnedAt) return null;
  const order = pinnedOrder ?? 0;
  return pinnedUntil
    ? reading.words("pin-end", { order, until: moment(pinnedUntil, reading)! })
    : reading.words("pin-place", { order });
};

export const canPublish = ({ status, isTemplate }: EntryRow) =>
  status !== "PUBLISHED" && !isTemplate;

export const moment = (at: string | null | undefined, { locale }: Pick<Reading, "locale">) =>
  at ? formatDateTime(at, { locale }) : null;

/** A language's name in the reader's own, or its code where it has none. */
export function languageName(code: string, { locale }: Pick<Reading, "locale">): string {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    // Not even the shape of a code.
    return code;
  }
}

/** The days a price holds between, in words. */
export function validity({ validFrom, validTo }: Price, reading: Reading): string {
  const from = moment(validFrom, reading);
  const until = moment(validTo, reading);
  const { words } = reading;
  if (from && until) return words("valid-between", { from, until });
  if (from) return words("valid-from", { from });
  return until ? words("valid-until", { until }) : words("always");
}

export function priceState(
  { validFrom, validTo, onSale }: Price,
  { words }: Reading,
  now = Date.now(),
): Chip {
  if (validFrom && Date.parse(validFrom) > now)
    return { label: words("price-later"), tone: "info" };
  if (validTo && Date.parse(validTo) <= now) return { label: words("price-over"), tone: "neutral" };
  return onSale
    ? { label: words("price-sale"), tone: "progress" }
    : { label: words("price-now"), tone: "success" };
}

const EVENTS: Record<Version["event"], Chip["tone"]> = {
  SAVE: "neutral",
  PUBLISH: "success",
  UNPUBLISH: "warning",
  ROLLBACK: "progress",
  SCHEDULED_PUBLISH: "success",
  SCHEDULED_UNPUBLISH: "warning",
  RESTORE: "info",
};
export const eventChip = ({ event }: Version, { words }: Reading): Chip => ({
  label: event in EVENTS ? words(`event-${event}`) : event,
  tone: EVENTS[event] ?? "neutral",
});

const COVERED: Record<string, Chip["tone"]> = {
  covered: "success",
  stale: "warning",
  missing: "danger",
};
export const coverageChip = (state: string | undefined, { words }: Reading): Chip | null =>
  state && state in COVERED ? { label: words(`coverage-${state}`), tone: COVERED[state]! } : null;

const JOB_TONES: Record<string, Chip["tone"]> = {
  QUEUED: "neutral",
  RUNNING: "progress",
  COMPLETED: "success",
  PARTIAL: "warning",
  FAILED: "danger",
};
export const jobChip = (status: string | undefined, { words }: Reading): Chip | null =>
  status
    ? {
        label: status in JOB_TONES ? words(`job-${status}`) : status,
        tone: JOB_TONES[status] ?? "neutral",
      }
    : null;
export const isOver = ({ status }: Job) => status !== "QUEUED" && status !== "RUNNING";

/** Where the browser keeps the id of an entry's last translation: nothing lists them. */
export const lastJobKey = (entryId: string) => `entry-translation:${entryId}`;

/** What was asked for, as the server asks for it. */
export function translationBody({
  to,
  mode,
  only,
}: {
  to?: unknown;
  mode?: unknown;
  only?: unknown;
}) {
  const named = Array.isArray(only) ? (only as string[]).filter(Boolean) : [];
  return {
    targetLocales: to as string[],
    ...(mode === "stale" && { staleOnly: true }),
    ...(mode === "overwrite" && { force: true }),
    ...(mode !== "stale" && named.length > 0 && { only: named }),
  };
}
