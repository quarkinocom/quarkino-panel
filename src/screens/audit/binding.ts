import {
  getSupportVisit,
  listAuditActions,
  listAuditLogs,
  listSupportVisits,
  listUsers,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type {
  ChoiceSource,
  Chip,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { nameOf } from "../users/users";
import {
  detailsOf,
  hasActor,
  kindOf,
  marksOf,
  whoIs,
  type Act,
  type Entry,
  type Visit,
} from "./audit";
import { LogAbove, VisitsAbove } from "./above-the-log";
import { knownType } from "./activity";
import { EntryDialog } from "./EntryDialog";
import { ExportDialog } from "./ExportDialog";

type Labelled = Answer<"listAuditActions">["actionLabels"][number];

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
/** The visits' names for who went in, and whose account it was. */
const OPERATOR = "operatorId";
const SUBJECT = "subjectId";

/** Everybody who works in the panel. */
const admins: ChoiceSource = {
  operation: listUsers,
  query: () => ({ filters: { role: "ADMIN" } }),
  choice: (user: Row<"listUsers", "users">) => ({ value: user.id, label: nameOf(user) }),
};

const list: ListBinding<Entry> = {
  kind: "list",
  operation: listAuditLogs,
  rowId: (entry) => entry.id,
  rowName: (entry, reading) =>
    `${entry.actionLabel} · ${kindOf(entry.targetType, entry.action, reading)}`,
  counts: [{ words: "count-total" }],
  columns: {
    when: { value: (entry) => entry.createdAt, sort: "createdAt" },
    actor: {
      value: (entry, reading) => ({
        title: whoIs(entry.actor, entry.actorId, reading),
        // Who was really at the keyboard, where it was done in a support visit.
        subtitle: entry.impersonator
          ? reading.words("in-visit-by", { name: entry.impersonator.displayName })
          : null,
      }),
    },
    action: { value: (entry) => ({ title: entry.actionLabel, subtitle: entry.action }) },
    type: { value: (entry, reading) => kindOf(entry.targetType, entry.action, reading) },
    target: { value: (entry) => entry.targetId },
    tag: { value: marksOf },
  },
  filters: {
    // The people who act in the panel; the server matches the id exactly.
    actor: {
      key: ACTOR,
      choices: admins,
    },
    action: {
      key: "action",
      choices: {
        operation: listAuditActions,
        pick: (answer: Answer<"listAuditActions">) => answer.actionLabels,
        // Two actions may be called the same, so the code is beside the name.
        choice: ({ action, actionLabel }: Labelled) => ({
          value: action,
          label: actionLabel === action ? action : `${actionLabel} · ${action}`,
        }),
      },
    },
    "target-type": {
      key: "targetType",
      choices: {
        operation: listAuditActions,
        pick: (answer: Answer<"listAuditActions">) => answer.targetTypes,
        choice: (type: string, _page, _about, reading) => ({
          value: type,
          label: kindOf(type, type, reading),
        }),
      },
    },
    when: { key: "created", range: true },
  },
  Above: LogAbove,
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
  filters: {
    operator: { key: OPERATOR, choices: admins },
    started: { key: "created", range: true },
  },
  Above: VisitsAbove,
};

type Detail = NonNullable<Answer<"getSupportVisit">["visit"]>;

const acts: TableBlockBinding<Act> = {
  kind: "table",
  operation: getSupportVisit,
  rowId: (act) => act.id,
  rowName: (act) => act.actionLabel,
  empty: "no-acts",
  columns: {
    at: { value: (act) => act.at },
    a: { value: (act) => ({ title: act.actionLabel, subtitle: act.action }) },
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
      },
    },
    "acts.callout": { kind: "callout" },
    "what-is-recorded.note-from-the-system": {
      kind: "callout",
      values: ({ recording }: Detail) => ({ note: recording.note }),
    },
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
              : { label: words("only-counted"), tone: "warning" },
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
    "every-act-on-this-record": {
      when: ({ targetId }: Entry) => Boolean(targetId),
      query: ({ targetId, targetType }: Entry) => ({
        "f.targetId": targetId ?? "",
        "f.targetType": targetType,
      }),
    },
    "target-s-change-history": {
      when: ({ targetId, targetType }: Entry) => Boolean(targetId && knownType(targetType)),
      href: ({ targetId, targetType }: Entry) =>
        `/system/records/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId ?? "")}`,
    },
    "this-operator-s-visits": {
      when: ({ operator }: Visit) => operator !== null,
      query: ({ operator }: Visit) => ({ [`f.${OPERATOR}`]: operator?.id ?? "" }),
    },
    "this-person-s-visits": {
      when: ({ subject }: Visit) => subject !== null,
      query: ({ subject }: Visit) => ({ [`f.${SUBJECT}`]: subject?.id ?? "" }),
    },
    "all-visits-to-this-person": {
      when: ({ subject }: Visit) => subject !== null,
      query: ({ subject }: Visit) => ({ [`f.${SUBJECT}`]: subject?.id ?? "" }),
    },
  },
  dialogs: {
    entry: { kind: "custom", Component: EntryDialog },
    export: { kind: "custom", Component: ExportDialog },
    // The same dialog, for whoever may not have the personal columns.
    exportPlain: { kind: "custom", Component: ExportDialog },
  },
};
