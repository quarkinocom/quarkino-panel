import {
  getLinkCheck,
  getRedirect,
  getShortLink,
  listEntries,
  listLinkCheckResults,
  listLinkChecks,
  listNotFoundUrls,
  listRedirects,
  listShortLinks,
  updateRedirect,
  updateShortLink,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatDateTime, metaLine } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ConfirmDialogBinding,
  FieldBinding,
  FieldChoice,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { fixedTabs } from "../saved-views";
import { Campaigns } from "./Campaigns";
import { Clicks } from "./Clicks";
import { RuleExistsDialog } from "./RuleExistsDialog";
import {
  addressOf,
  answerChip,
  coveredHref,
  coversWords,
  isAddressRule,
  makerOf,
  ruleName,
  ruleTarget,
  stateChip,
  type Finding,
  type Missed,
  type Redirect,
  type Run,
  type ShortLink,
} from "./links";

type Entry = Row<"listEntries", "entries">;

const text = (value: unknown) => String(value ?? "").trim();
const onOff = ({ words }: Reading): FieldChoice[] => [
  { value: "true", label: words("in-force") },
  { value: "false", label: words("paused") },
];

/* ---- Redirects ---------------------------------------------------------- */

const thisRedirect: RecordSource<Redirect> = { operation: getRedirect };

const codeChip = ({ statusCode }: Redirect): Chip => ({
  label: String(statusCode),
  tone: statusCode === 301 ? "info" : "warning",
});
const codeWords = ({ statusCode }: Redirect, { words }: Reading) =>
  words(statusCode === 301 ? "permanent" : "temporary");
const matchWords = ({ matchKind, sortOrder }: Redirect, { words }: Reading) =>
  matchKind === "address"
    ? words("old-addresses")
    : matchKind === "pattern"
      ? words("pattern-order", { order: sortOrder ?? 0 })
      : words("exact");
const provenanceWords = ({ provenance }: Redirect, { words }: Reading) =>
  words(provenance === "MANUAL" ? "manual" : "automatic");

const redirects: ListBinding<Redirect> = {
  kind: "list",
  operation: listRedirects,
  searchAs: "search",
  rowId: ({ id }) => id,
  rowName: ruleName,
  rowParams: ({ id }) => ({ id }),
  counts: [
    { words: "count-total" },
    { words: "count-patterns", filters: { matchKind: "pattern" } },
  ],
  columns: {
    src: { value: ruleName, sort: "sourcePath" },
    tgt: { value: ruleTarget },
    code: { value: codeChip },
    kind: {
      value: (rule, reading) => [
        {
          label: matchWords(rule, reading),
          tone: rule.matchKind === "pattern" ? "warning" : isAddressRule(rule) ? "info" : "neutral",
        },
        {
          label: provenanceWords(rule, reading),
          tone: rule.provenance === "MANUAL" ? "progress" : "neutral",
        },
        ...(rule.targetKind === "external"
          ? [{ label: reading.words("external"), tone: "info" as const }]
          : []),
      ],
    },
    hits: { value: ({ hitCount }) => hitCount, sort: "hitCount" },
    on: { value: ({ enabled }) => enabled, toggle: { on: "resume", off: "pause" } },
    by: { value: (rule, reading) => ({ title: makerOf(rule, reading) }) },
  },
  filters: {
    status: { key: "enabled", options: onOff },
    provenance: {
      key: "provenance",
      options: ({ words }) => [
        { value: "MANUAL", label: words("manual") },
        { value: "AUTOMATIC", label: words("automatic") },
      ],
    },
    match: {
      key: "matchKind",
      options: ({ words }) => [
        { value: "exact", label: words("exact") },
        { value: "pattern", label: words("pattern") },
        { value: "address", label: words("old-addresses") },
      ],
    },
    created: { key: "created", range: true },
  },
  // The board's tabs. The server keeps no saved views of redirects.
  savedViews: {
    resource: "redirects",
    presets: {
      operation: listRedirects,
      items: [
        { id: "manual", label: "tab-manual", filters: () => ({ provenance: "MANUAL" }) },
        { id: "automatic", label: "tab-automatic", filters: () => ({ provenance: "AUTOMATIC" }) },
        { id: "patterns", label: "tab-patterns", filters: () => ({ matchKind: "pattern" }) },
        { id: "addresses", label: "tab-addresses", filters: () => ({ matchKind: "address" }) },
        { id: "paused", label: "tab-paused", filters: () => ({ enabled: "false" }) },
      ],
    },
  },
};

const redirect: RecordBinding<Redirect> = {
  kind: "record",
  source: thisRedirect,
  title: (rule, reading) =>
    isAddressRule(rule) ? ruleName(rule, reading) : `${rule.sourcePath} → ${rule.target}`,
  subtitle: (rule, reading) =>
    metaLine(
      [
        codeWords(rule, reading),
        matchWords(rule, reading),
        provenanceWords(rule, reading),
        reading.words("made-by", { who: makerOf(rule, reading) }),
        rule.createdAt ? formatDate(rule.createdAt, { locale: reading.locale }) : null,
      ],
      { locale: reading.locale },
    ),
  chips: ({ enabled }, { words }) => [
    enabled
      ? { label: words("in-force"), tone: "success" }
      : { label: words("paused"), tone: "warning" },
  ],
  blocks: {
    callout: {
      kind: "callout",
      when: ({ enabled: on }: Redirect) => !on,
    },
    "rule.fields": {
      kind: "fields",
      rows: {
        from: {
          value: (rule: Redirect, reading) =>
            isAddressRule(rule) ? coversWords(rule, reading) : rule.sourcePath,
        },
        to: { value: ruleTarget },
        code: { value: codeWords },
        match: { value: matchWords },
        "target-kind": {
          value: ({ targetKind }: Redirect, { words }) => words(targetKind),
        },
        provenance: { value: provenanceWords },
        hits: { value: ({ hitCount }: Redirect) => hitCount },
        note: { value: ({ note }: Redirect) => note },
      },
    },
    "rule.this-rule-follows-the-page-address-of-product": { kind: "callout", when: isAddressRule },
    "rule.hand-made-rules-come-first": { kind: "callout", when: isAddressRule },
  },
};

const CODES = { "301-permanent": "301", "302-temporary": "302" };
const codeOf = (value: unknown): 301 | 302 => (String(value) === "302" ? 302 : 301);

const source: FieldBinding = {
  name: "sourcePath",
  errors: ["redirect.source_exists"],
  rules: { maxLength: 512 },
};
const target: FieldBinding = {
  name: "target",
  errors: ["redirect.would_loop"],
  rules: { maxLength: 2048 },
};
const order: FieldBinding = { name: "sortOrder", rules: { min: 0, max: 10_000 } };
const code: FieldBinding = { name: "statusCode", values: CODES };
const enabled: FieldBinding = { name: "enabled" };
const note: FieldBinding = { name: "note", rules: { maxLength: 1000 } };

/** What both of a rule's forms send alike. */
const ruleOf = (values: FormValues) => ({
  sourcePath: text(values.sourcePath),
  target: text(values.target),
  statusCode: codeOf(values.statusCode),
  enabled: values.enabled === true,
  note: text(values.note) || null,
});
const orderOf = (values: FormValues) =>
  typeof values.sortOrder === "number" ? { sortOrder: values.sortOrder } : {};

const redirectForm: FormBinding<Redirect> = {
  kind: "form",
  fields: {
    matchKind: {
      name: "matchKind",
      values: { "one-address": "exact", pattern: "pattern" },
    },
    sourcePath: source,
    sortOrder: order,
    target,
    statusCode: code,
    enabled,
    note,
  },
  initial: { matchKind: "exact", statusCode: "301", enabled: true },
  request: (values) => {
    const pattern = values.matchKind === "pattern";
    return {
      body: {
        ...ruleOf(values),
        matchKind: pattern ? "pattern" : "exact",
        // Only patterns are tried one after another.
        ...(pattern ? orderOf(values) : {}),
      } satisfies Body<"createRedirect">,
    };
  },
};

/**
 * Only what was changed: a target's site is judged whenever it is sent, and one
 * no longer allowed would refuse a new note with it.
 */
function ruleChanges(values: FormValues, rule: Redirect): Body<"updateRedirect"> {
  const own = isAddressRule(rule);
  const kind = values.matchKind === "pattern" ? "pattern" : "exact";
  const { sourcePath, target: to, ...rest } = ruleOf(values);
  const next: Body<"updateRedirect"> = {
    ...rest,
    ...(own ? {} : { sourcePath, target: to, matchKind: kind }),
    ...(!own && kind === "pattern" ? orderOf(values) : {}),
  };
  const before: Record<string, unknown> = { ...rule, sortOrder: rule.sortOrder ?? 0 };
  const changed = Object.entries(next).filter(([key, value]) => value !== (before[key] ?? null));
  return changed.length > 0
    ? (Object.fromEntries(changed) as Body<"updateRedirect">)
    : { enabled: rest.enabled };
}

const redirectEdit: FormBinding<Redirect> = {
  kind: "form",
  fields: {
    // An address rule's own two addresses follow the pattern, and are never sent.
    covers: { name: "covers", when: ({ matchKind }) => matchKind === "address" },
    matchKind: {
      name: "matchKind",
      values: { "one-address": "exact", pattern: "pattern" },
      when: ({ matchKind }) => matchKind !== "address",
    },
    sourcePath: { ...source, when: ({ matchKind }) => matchKind !== "address" },
    target: { ...target, when: ({ matchKind }) => matchKind !== "address" },
    sortOrder: { ...order, when: ({ matchKind }) => matchKind === "pattern" },
    statusCode: code,
    enabled,
    note,
  },
  edit: {
    source: thisRedirect,
    operation: updateRedirect,
    name: ({ sourcePath, appliesTo }) => appliesTo?.name ?? appliesTo?.key ?? sourcePath,
    initial: (rule) => ({
      covers: rule.appliesTo?.name ?? rule.appliesTo?.key ?? "",
      matchKind: rule.matchKind,
      sourcePath: rule.sourcePath,
      target: rule.target,
      sortOrder: rule.sortOrder ?? 0,
      statusCode: String(rule.statusCode),
      enabled: rule.enabled,
      note: rule.note ?? "",
    }),
    request: (values, _page, rule) => ({ body: ruleChanges(values, rule) }),
  },
};

/* ---- Broken addresses --------------------------------------------------- */

const notFound: ListBinding<Missed> = {
  kind: "list",
  operation: listNotFoundUrls,
  // Not asked, the server answers those that wait, so the first tab is that.
  savedViews: fixedTabs(
    "not_found",
    listNotFoundUrls,
    { dismissed: { dismissed: "true" } },
    "waiting",
  ),
  searchAs: "search",
  rowId: ({ id }) => id,
  rowName: ({ path }) => path,
  counts: [{ words: "count-not-found" }],
  columns: {
    path: { value: ({ path }) => path, sort: "path" },
    hits: { value: ({ hitCount }) => hitCount, sort: "hitCount" },
    ref: { value: ({ referrer }) => referrer },
    first: { value: ({ firstSeenAt }) => firstSeenAt, sort: "firstSeenAt" },
    last: { value: ({ lastSeenAt }) => lastSeenAt, sort: "lastSeenAt" },
  },
  filters: {
    // Not asked, the server answers those that wait.
    status: {
      key: "dismissed",
      options: ({ words }) => [
        { value: "false", label: words("waiting") },
        { value: "true", label: words("dismissed") },
      ],
    },
    "first-seen": { key: "firstSeen", range: true },
  },
};

/** Makes the rule and takes the address out of the queue, in one request. */
const nfRedirect: FormDialogBinding<Missed> = {
  kind: "form",
  fields: {
    target,
    statusCode: code,
    note,
  },
  initial: () => ({ statusCode: "301" }),
  request: (values, _page, { id }) => ({
    params: { id },
    body: {
      target: text(values.target),
      statusCode: codeOf(values.statusCode),
      note: text(values.note) || null,
    } satisfies Body<"redirectNotFoundUrl">,
  }),
  refusals: { "redirect.source_exists": "nfRuleExists" },
};

/* ---- Link checks -------------------------------------------------------- */

const RUN_TONES: Record<NonNullable<Run["status"]>, Chip["tone"]> = {
  PENDING: "warning",
  RUNNING: "info",
  COMPLETED: "success",
  FAILED: "danger",
};
const runChip = ({ status }: Run, { words }: Reading): Chip | null =>
  status ? { label: words(`run.${status}`), tone: RUN_TONES[status] } : null;
const startOf = ({ startedAt, createdAt }: Run) => startedAt ?? createdAt;
/** A run counts at its end. Until then its noughts are not a result. */
const counted = (key: "checkedCount" | "brokenCount" | "refusedCount" | "internalCount") => ({
  value: (run: Run) => (run.finishedAt ? run[key] : null),
});

const checks: ListBinding<Run> = {
  kind: "list",
  operation: listLinkChecks,
  rowId: ({ id }) => id ?? "",
  rowName: (run, { words, locale }) => {
    const at = startOf(run);
    return words("check-of", { when: at ? formatDateTime(at, { locale }) : "" });
  },
  rowParams: ({ id }) => ({ id: id ?? "" }),
  columns: {
    when: { value: startOf },
    s: { value: runChip },
    n: counted("checkedCount"),
    b: counted("brokenCount"),
    r: counted("refusedCount"),
    i: counted("internalCount"),
  },
};

const findings = {
  kind: "table",
  operation: listLinkCheckResults,
  rowId: ({ id }: Finding) => id ?? "",
  rowName: ({ url }: Finding) => url ?? "",
} as const;

/** The answer has an entry's id alone. One past the first pages keeps it. */
const entryNames = {
  operation: listEntries,
  choice: ({ id, title }: Entry) => (id ? { value: id, label: title ?? id } : null),
};

const broken: TableBlockBinding<Finding> = {
  ...findings,
  query: () => ({ filters: { outcome: "BROKEN" }, sort: [] }),
  columns: {
    u: { value: ({ url }) => url, sort: "url" },
    c: { value: answerChip, sort: "statusCode" },
    e: { value: ({ entryId }) => entryId, names: entryNames },
    t: { value: ({ checkedAt }) => checkedAt, sort: "checkedAt" },
  },
  empty: "no-broken",
};

const OUTCOME_TONES: Record<NonNullable<Finding["outcome"]>, Chip["tone"]> = {
  REACHABLE: "success",
  BROKEN: "danger",
  REFUSED: "warning",
  INTERNAL: "neutral",
};

const everyResult: TableBlockBinding<Finding> = {
  ...findings,
  columns: {
    u: { value: ({ url }) => url, sort: "url" },
    o: {
      value: ({ outcome }, { words }) =>
        outcome && { label: words(`outcome.${outcome}`), tone: OUTCOME_TONES[outcome] },
      sort: "outcome",
    },
  },
  empty: "no-results",
};

const figure = (key: "reachableCount" | "brokenCount" | "refusedCount" | "internalCount") => ({
  value: (run: Run) => run[key] ?? 0,
});

const check: RecordBinding<Run> = {
  kind: "record",
  source: { operation: getLinkCheck, pick: ({ data }: Answer<"getLinkCheck">) => data },
  title: checks.rowName,
  subtitle: ({ finishedAt, checkedCount, failureReason }, { words, locale }) =>
    metaLine(
      [
        finishedAt ? words("finished", { when: formatDateTime(finishedAt, { locale }) }) : null,
        words("addresses", { count: checkedCount ?? 0 }),
        failureReason,
      ],
      { locale },
    ),
  chips: (run, reading) => {
    const state = runChip(run, reading);
    const count = run.brokenCount ?? 0;
    return [
      ...(state ? [state] : []),
      ...(count > 0
        ? [{ label: reading.words("broken-count", { count }), tone: "danger" as const }]
        : []),
    ];
  },
  blocks: {
    "broken.stats": {
      kind: "stats",
      items: {
        reachable: figure("reachableCount"),
        broken: figure("brokenCount"),
        refused: figure("refusedCount"),
        internal: figure("internalCount"),
      },
    },
    "broken.broken-links": broken,
    "broken.what-was-read": {
      kind: "callout",
      values: ({ coverage }: Run, { words }) => ({ coverage: coverage || words("no-coverage") }),
    },
    "all.table": everyResult,
  },
};

/* ---- Short links -------------------------------------------------------- */

const thisLink: RecordSource<ShortLink> = { operation: getShortLink };

const targetWords = ({ targetUrl, targetEntryId }: ShortLink, { words }: Reading) =>
  targetEntryId ? words("entry", { id: targetEntryId }) : targetUrl;

const shortLinks: ListBinding<ShortLink> = {
  kind: "list",
  operation: listShortLinks,
  savedViews: fixedTabs("short_links", listShortLinks, {
    "in-force": { enabled: "true" },
    paused: { enabled: "false" },
  }),
  searchAs: "search",
  rowId: ({ id }) => id,
  rowName: addressOf,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-short-links" }],
  columns: {
    key: { value: ({ key }) => key, sort: "key" },
    tgt: { value: targetWords },
    s: { value: stateChip },
    c: { value: ({ clickCount }) => clickCount, sort: "clickCount" },
    x: { value: ({ expiresAt }) => expiresAt, sort: "expiresAt" },
    on: { value: ({ enabled }) => enabled, toggle: { on: "resume", off: "pause" } },
  },
  filters: { status: { key: "enabled", options: onOff } },
};

const shortLink: RecordBinding<ShortLink> = {
  kind: "record",
  source: thisLink,
  title: addressOf,
  subtitle: (link, reading) =>
    metaLine(
      [
        targetWords(link, reading),
        reading.words("made-by", { who: makerOf(link, reading) }),
        link.isManual ? reading.words("hand-picked") : null,
      ],
      { locale: reading.locale },
    ),
  chips: (link, reading) => [
    stateChip(link, reading),
    ...(link.expiresAt
      ? [
          {
            label: reading.words("expires", {
              when: formatDate(link.expiresAt, { locale: reading.locale }),
            }),
            tone: "neutral" as const,
          },
        ]
      : []),
  ],
  blocks: {
    "clicks.clicks-per-day-last-30-days": { kind: "custom", Component: Clicks },
    "clicks.campaigns": { kind: "custom", Component: Campaigns },
    "clicks.link": {
      kind: "fields",
      rows: {
        address: { value: addressOf },
        target: { value: targetWords },
        expires: {
          value: ({ expiresAt }: ShortLink, { locale }) =>
            expiresAt && formatDateTime(expiresAt, { locale }),
        },
        note: { value: ({ note: written }: ShortLink) => written },
      },
    },
  },
};

/** An entry is asked for only when the link goes to one, and is then required. */
const entryField: FieldBinding = {
  name: "targetEntryId",
  when: ({ targetType }) => targetType !== "URL",
  choices: {
    operation: listEntries,
    choice: ({ id, title, status }: Entry, _page, _about, { words }) =>
      id
        ? {
            value: id,
            label: status ? `${title ?? id} · ${words(`entry-status.${status}`)}` : (title ?? id),
          }
        : null,
    search: {
      first: {
        operation: listEntries,
        query: () => ({ filters: {}, sort: [{ field: "updatedAt", dir: "desc" }] }),
      },
      chosen: (link: ShortLink | undefined, { words }) =>
        link?.targetEntryId
          ? { value: link.targetEntryId, label: words("entry", { id: link.targetEntryId }) }
          : null,
    },
  },
};
const targetFields = {
  targetType: {
    name: "targetType",
    values: { "an-entry-of-the-site": "ENTRY", "an-address": "URL" },
  },
  targetEntryId: entryField,
  targetUrl: {
    name: "targetUrl",
    rules: { maxLength: 2048 },
    when: ({ targetType }: FormValues) => targetType === "URL",
  },
} satisfies Record<string, FieldBinding>;
const expiresAt: FieldBinding = { name: "expiresAt", errors: ["short_link.expiry_in_past"] };

/** The one the operator chose. The other box may still have something in it. */
const targetOf = (values: FormValues) =>
  values.targetType === "ENTRY"
    ? { targetType: "ENTRY" as const, targetEntryId: text(values.targetEntryId) || null }
    : { targetType: "URL" as const, targetUrl: text(values.targetUrl) || null };

const restOf = (values: FormValues) => ({
  expiresAt: values.expiresAt ? String(values.expiresAt) : null,
  enabled: values.enabled === true,
  note: text(values.note) || null,
});

const shortLinkForm: FormBinding<ShortLink> = {
  kind: "form",
  fields: {
    ...targetFields,
    key: {
      name: "key",
      errors: ["short_link.key_exists"],
      rules: { minLength: 3, maxLength: 64, pattern: "^[a-z0-9-]+$" },
    },
    expiresAt,
    enabled,
    note,
  },
  initial: { targetType: "ENTRY", enabled: true },
  request: (values) => {
    const key = text(values.key);
    return {
      body: {
        ...targetOf(values),
        ...restOf(values),
        // Without one the server makes it, as long as the target needs.
        ...(key ? { key } : {}),
      } satisfies Body<"createShortLink">,
    };
  },
  after: ({ id }: Answer<"createShortLink">, tools) => tools.go("shortLink", { id }),
};

const shortLinkEdit: FormBinding<ShortLink> = {
  kind: "form",
  fields: { key: { name: "key", createOnly: true }, ...targetFields, expiresAt, enabled, note },
  edit: {
    source: thisLink,
    operation: updateShortLink,
    name: addressOf,
    initial: (link) => ({
      key: link.key,
      targetType: link.targetType,
      targetEntryId: link.targetEntryId ?? "",
      targetUrl: link.targetUrl ?? "",
      expiresAt: link.expiresAt ?? null,
      enabled: link.enabled,
      note: link.note ?? "",
    }),
    request: (values, _page, link) => {
      const next = targetOf(values);
      const same =
        next.targetType === link.targetType &&
        (next.targetType === "ENTRY"
          ? next.targetEntryId === (link.targetEntryId ?? null)
          : next.targetUrl === (link.targetUrl ?? null));
      return {
        // A target that is sent is checked again, and one that has since been
        // unpublished would refuse a new note.
        body: { ...(same ? {} : next), ...restOf(values) } satisfies Body<"updateShortLink">,
      };
    },
  },
};

const qr: FormDialogBinding<ShortLink> = {
  kind: "form",
  fields: {
    size: { name: "size", rules: { min: 1, max: 64 } },
    margin: { name: "margin", rules: { min: 0, max: 16 } },
    ecc: { name: "ecc", values: { l: "L", m: "M", q: "Q", h: "H" } },
    includeInactive: {
      name: "includeInactive",
      errors: ["short_link.qr_expired", "short_link.qr_disabled"],
    },
  },
  initial: () => ({ size: 8, margin: 4, ecc: "M", includeInactive: false }),
  request: (values, _page, { id }) => ({
    params: { id },
    query: {
      size: String(values.size ?? 8),
      margin: String(values.margin ?? 4),
      ecc: String(values.ecc ?? "M"),
      includeInactive: String(values.includeInactive === true),
    },
  }),
};

/** Both kinds of rule go the same way; what is lost with each is said by its own dialog. */
const deleteRedirect: ConfirmDialogBinding<Redirect> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
  values: ({ hitCount }) => ({ count: hitCount ?? 0 }),
  after: (_answer, tools) => tools.go("redirects"),
};

const deleteShort: ConfirmDialogBinding<ShortLink> = {
  kind: "confirm",
  typed: ({ key }) => key,
  request: ({ id }) => ({ params: { id } }),
  values: ({ clickCount }) => ({ count: clickCount }),
  after: (_answer, tools) => tools.go("shortLinks"),
};

const startCheck: ConfirmDialogBinding<Run | undefined> = {
  kind: "confirm",
  request: () => ({}),
  after: (_answer, tools) => tools.go("checks"),
};

const isCovered = (rule: Redirect) => coveredHref(rule) !== null;

/** On and off are the same for a rule and for a short link. */
type Switched = Pick<Redirect, "id" | "enabled">;

const byId = ({ id }: { id: string }) => ({ params: { id } });

export const binding: PageBinding = {
  recordName: (record: Redirect | ShortLink | Run) => {
    if ("sourcePath" in record)
      return record.appliesTo?.name ?? record.appliesTo?.key ?? record.sourcePath;
    return "key" in record ? addressOf(record) : (record.id ?? "");
  },
  views: {
    redirects,
    redirect,
    redirectForm,
    redirectEdit,
    notFound,
    checks,
    check,
    shortLinks,
    shortLink,
    shortLinkForm,
    shortLinkEdit,
  },
  actions: {
    "open-the-entry": {
      href: ({ entryId }: Finding) =>
        entryId ? `/content/entries/${encodeURIComponent(entryId)}` : null,
    },
    "open-the-address": { href: ({ url }: Finding) => url ?? null },
    "open-the-type-product": { when: isCovered, href: coveredHref },
    delete: { when: (one: Partial<Redirect>) => one.matchKind !== "address" },
    "delete-the-rule": { when: isAddressRule },
    pause: {
      when: ({ enabled: on }: Switched) => on,
      request: ({ id }: Switched) => ({ params: { id }, body: { enabled: false } }),
    },
    resume: {
      when: ({ enabled: on }: Switched) => !on,
      request: ({ id }: Switched) => ({ params: { id }, body: { enabled: true } }),
    },
    "redirect-to": { when: ({ dismissedAt }: Missed) => !dismissedAt },
    "not-ours": { when: ({ dismissedAt }: Missed) => !dismissedAt, request: byId },
    "put-back-in-the-queue": {
      when: ({ dismissedAt }: Missed) => Boolean(dismissedAt),
      request: byId,
    },
  },
  dialogs: {
    deleteRedirect,
    deleteAddressRule: deleteRedirect,
    nfRedirect,
    nfRuleExists: { kind: "custom", Component: RuleExistsDialog },
    startCheck,
    qr,
    deleteShort,
  },
};
