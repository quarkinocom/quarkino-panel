import {
  getSupportVisit,
  listAuditLogs,
  listSupportVisits,
  listUsers,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type {
  Chip,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { nameOf } from "../users/users";
import {
  actOf,
  detailsOf,
  hasActor,
  kindOf,
  marksOf,
  typeChoices,
  whoIs,
  type Act,
  type Entry,
  type Visit,
} from "./audit";
import { EntryDialog } from "./EntryDialog";
import { ExportDialog } from "./ExportDialog";

const person = (actor: Visit["operator"]) =>
  actor ? { title: actor.displayName, subtitle: null } : null;

const kindChip = (visit: Pick<Visit, "kind">, { words }: Reading): Chip =>
  visit.kind === "write"
    ? { label: words("write"), tone: "info" }
    : { label: words("readonly"), tone: "neutral" };

const stateChip = (visit: Pick<Visit, "live">, { words }: Reading): Chip =>
  visit.live
    ? { label: words("running"), tone: "warning" }
    : { label: words("ended"), tone: "neutral" };

/** The list's own name for the filter by who did it. */
const ACTOR = "actorId";

const list: ListBinding<Entry> = {
  kind: "list",
  operation: listAuditLogs,
  rowId: (entry) => entry.id,
  rowName: (entry, reading) =>
    `${actOf(entry.action, reading)} · ${kindOf(entry.targetType, entry.action, reading)}`,
  counts: [{ words: "count-total" }],
  columns: {
    when: { value: (entry) => entry.createdAt, sort: "createdAt" },
    actor: {
      value: (entry, reading) => ({
        title: whoIs(entry.actor, entry.actorId, reading),
        subtitle: null,
      }),
    },
    action: { value: (entry, reading) => actOf(entry.action, reading) },
    type: { value: (entry, reading) => kindOf(entry.targetType, entry.action, reading) },
    target: { value: (entry) => entry.targetId },
    tag: { value: marksOf },
  },
  filters: {
    // The people who act in the panel; the server matches the id exactly.
    actor: {
      key: ACTOR,
      choices: {
        operation: listUsers,
        query: () => ({ filters: { role: "ADMIN" } }),
        choice: (user: Row<"listUsers", "users">) => ({ value: user.id, label: nameOf(user) }),
      },
    },
    "target-type": { key: "targetType", options: typeChoices },
    when: { key: "created", range: true },
  },
};

const visits: ListBinding<Visit> = {
  kind: "list",
  operation: listSupportVisits,
  rowId: (visit) => visit.visitId,
  rowName: (visit, { words }) => visit.subject?.displayName ?? words("system"),
  rowParams: ({ visitId }) => ({ visitId }),
  counts: [{ words: "count-visits" }],
  columns: {
    op: { value: (visit) => person(visit.operator) },
    who: { value: (visit) => person(visit.subject) },
    kind: { value: kindChip },
    at: { value: (visit) => visit.startedAt, sort: "startedAt" },
    state: { value: stateChip },
    acts: { value: (visit) => visit.actionCount },
    read: {
      // Reads are counted apart from acts, and a visit that could not count them says so.
      value: (visit, { words, locale }) =>
        visit.volume
          ? {
              title: formatNumber(visit.volume.recordsRead, { locale }),
              subtitle: words("read-detail", {
                personal: formatNumber(visit.volume.personalRecordsRead, { locale }),
                models: formatNumber(visit.volume.distinctModels, { locale }),
              }),
            }
          : words("not-counted"),
      sort: "recordsRead",
    },
  },
  filters: { started: { key: "created", range: true } },
};

type Detail = NonNullable<Answer<"getSupportVisit">["visit"]>;

const acts: TableBlockBinding<Act> = {
  kind: "table",
  operation: getSupportVisit,
  rowId: (act) => act.id,
  rowName: (act, reading) => actOf(act.action, reading),
  empty: "no-acts",
  columns: {
    at: { value: (act) => act.at },
    a: { value: (act, reading) => actOf(act.action, reading) },
    ty: { value: (act, reading) => kindOf(act.targetType, act.action, reading) },
    id: { value: (act) => act.targetId },
    m: { value: (act) => detailsOf(act.metadata) },
  },
};

const volume = (pick: (volume: NonNullable<Detail["volume"]>) => number) => ({
  value: (visit: Detail, { locale }: Reading) =>
    visit.volume ? formatNumber(pick(visit.volume), { locale }) : null,
});

const minutes = (visit: Detail, { words, locale }: Reading) => {
  if (!visit.volume) return null;
  const count = Math.round(visit.volume.durationMs / 60_000);
  return count < 1
    ? words("under-a-minute")
    : words("minutes", { n: formatNumber(count, { locale }) });
};

const visit: RecordBinding<Detail> = {
  kind: "record",
  source: {
    operation: getSupportVisit,
    pick: (answer: Answer<"getSupportVisit">) => answer.visit,
  },
  title: (one, { words }) =>
    `${one.operator?.displayName ?? words("system")} → ${one.subject?.displayName ?? words("system")}`,
  chips: (one, reading) => [kindChip(one, reading), stateChip(one, reading)],
  blocks: {
    callout: {
      kind: "callout",
      values: (one: Detail, { words, locale }) => ({
        acts: formatNumber(one.actionCount, { locale }),
        reads: one.volume
          ? formatNumber(one.volume.recordsRead, { locale })
          : words("unknown-count"),
        personal: one.volume
          ? formatNumber(one.volume.personalRecordsRead, { locale })
          : words("unknown-count"),
      }),
    },
    "acts.recorded-acts-oldest-first": acts,
    "acts.stats": {
      kind: "stats",
      items: {
        requests: volume((v) => v.requestCount),
        "records-read": volume((v) => v.recordsRead),
        "personal-records": volume((v) => v.personalRecordsRead),
        "distinct-models": volume((v) => v.distinctModels),
      },
    },
    "acts.visit": {
      kind: "fields",
      rows: {
        operator: { value: (one: Detail) => one.operator?.displayName },
        person: { value: (one: Detail) => one.subject?.displayName },
        kind: { value: kindChip },
        duration: { value: minutes },
        "visit-id": { value: (one: Detail) => one.visitId },
        reason: { value: (_one: Detail, { words }) => words("not-asked") },
      },
    },
    "acts.callout": { kind: "callout" },
    "what-is-recorded.recording-in-this-visit": {
      kind: "list",
      items: {
        acts: {
          chip: (one: Detail, { words }) =>
            one.recording.actions
              ? { label: words("recorded"), tone: "success" }
              : { label: words("not-recorded"), tone: "warning" },
        },
        reads: {
          chip: (one: Detail, { words }) =>
            one.recording.reads
              ? { label: words("recorded"), tone: "success" }
              : { label: words("not-recorded"), tone: "warning" },
        },
        "start-and-end": {
          chip: (_one: Detail, { words }) => ({ label: words("boundary"), tone: "neutral" }),
        },
      },
    },
  },
};

export const binding: PageBinding = {
  views: { list, visits, visit },
  actions: {
    "everything-this-actor-did": {
      when: hasActor,
      // The list's own filter, in the address the list reads it from.
      query: ({ actorId }: Entry) => ({ [`f.${ACTOR}`]: actorId ?? "" }),
    },
  },
  dialogs: {
    entry: { kind: "custom", Component: EntryDialog },
    export: { kind: "custom", Component: ExportDialog },
  },
};
