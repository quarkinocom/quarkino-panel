import {
  createRedirect,
  createShortLink,
  deleteRedirect,
  deleteShortLink,
  dismissNotFoundUrl,
  getLinkCheck,
  getRedirect,
  getShortLink,
  getShortLinkQrCode,
  listEntries,
  listLinkCheckResults,
  listLinkChecks,
  listNotFoundUrls,
  listRedirects,
  listShortLinkClicks,
  listShortLinks,
  redirectNotFoundUrl,
  restoreNotFoundUrl,
  startLinkCheck,
  updateRedirect,
  updateShortLink,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import {
  file,
  ok,
  paged,
  refuse,
  type FixtureAnswer,
  type FixtureRequest,
} from "./screen-answers.ts";

type Redirect = Answer<"getRedirect">;
type Missed = Row<"listNotFoundUrls", "notFoundPaths">;
type Run = NonNullable<Answer<"getLinkCheck">["data"]>;
type Finding = Row<"listLinkCheckResults", "results">;
type ShortLink = Answer<"getShortLink">;
type Entry = Row<"listEntries", "entries">;

const MADE = "2026-06-10T09:00:00.000Z";
const SARA = { id: "usr_2", displayName: "Sara Mohammadi", avatarUrl: null, deleted: false };

const rule = (
  id: string,
  sourcePath: string,
  target: string,
  more: Partial<Redirect> = {},
): Redirect => ({
  id,
  sourcePath,
  target,
  targetKind: "internal",
  statusCode: 301,
  matchKind: "exact",
  sortOrder: 0,
  enabled: true,
  provenance: "MANUAL",
  hitCount: 0,
  note: null,
  actor: SARA,
  createdById: SARA.id,
  createdAt: MADE,
  updatedAt: MADE,
  ...more,
});

const REDIRECTS: Redirect[] = [
  rule("red_1", "/old-page", "/new-page", { hitCount: 42 }),
  rule("red_2", "/blog/*", "/news/*", { matchKind: "pattern", sortOrder: 10, hitCount: 318 }),
  rule("red_3", "/about-us", "/about", {
    provenance: "AUTOMATIC",
    actor: null,
    createdById: null,
    hitCount: 2,
  }),
  rule("red_4", "/winter-sale", "/sale", {
    statusCode: 302,
    enabled: false,
    hitCount: 120,
    note: "Until the season starts",
  }),
  rule("red_5", "/partner", "https://example.com/landing", {
    statusCode: 302,
    targetKind: "external",
    hitCount: 55,
  }),
];

const missed = (id: string, path: string, more: Partial<Missed> = {}): Missed => ({
  id,
  path,
  hitCount: 9,
  referrer: null,
  firstSeenAt: "2026-05-01T09:00:00.000Z",
  lastSeenAt: "2026-07-01T09:00:00.000Z",
  dismissedAt: null,
  dismissedAtHitCount: null,
  ...more,
});

const MISSED: Missed[] = [
  missed("nfp_1", "/products/old-item", {
    hitCount: 482,
    referrer: "https://example.com/post",
  }),
  missed("nfp_2", "/blog/2024/spring", { hitCount: 96, referrer: "/blog" }),
  missed("nfp_3", "/wp-login.php", {
    hitCount: 310,
    dismissedAt: "2026-06-20T09:00:00.000Z",
    dismissedAtHitCount: 300,
  }),
];

const run = (id: string, more: Partial<Run>): Run => ({
  id,
  status: "COMPLETED",
  checkedCount: 0,
  reachableCount: 0,
  brokenCount: 0,
  refusedCount: 0,
  internalCount: 0,
  failureReason: null,
  createdAt: MADE,
  startedAt: null,
  finishedAt: null,
  ...more,
});

const RUNS: Run[] = [
  run("lcr_2", { status: "RUNNING", startedAt: "2026-07-01T10:00:00.000Z" }),
  run("lcr_1", {
    startedAt: "2026-06-20T10:02:00.000Z",
    finishedAt: "2026-06-20T10:31:00.000Z",
    checkedCount: 6,
    reachableCount: 1,
    brokenCount: 3,
    refusedCount: 1,
    internalCount: 1,
  }),
];

const finding = (id: string, url: string, more: Partial<Finding>): Finding => ({
  id,
  url,
  outcome: "BROKEN",
  statusCode: null,
  reason: null,
  entryId: "ent_1",
  checkedAt: "2026-06-20T10:08:00.000Z",
  ...more,
});

const FINDINGS: Finding[] = [
  finding("lcf_1", "https://example.com/gone", { statusCode: 404 }),
  finding("lcf_2", "https://example.org/old", { reason: "outbound.timeout" }),
  finding("lcf_3", "https://example.net/page", { statusCode: 403, entryId: "ent_2" }),
  finding("lcf_4", "https://example.com/a", { outcome: "REACHABLE", statusCode: 200 }),
  finding("lcf_5", "http://10.0.0.5/x", {
    outcome: "REFUSED",
    reason: "outbound.private_address",
  }),
  finding("lcf_6", "/shop", { outcome: "INTERNAL" }),
];

const link = (id: string, key: string, more: Partial<ShortLink> = {}): ShortLink => ({
  id,
  key,
  isManual: true,
  targetType: "URL",
  targetUrl: "https://example.com/landing",
  targetEntryId: null,
  clickCount: 0,
  enabled: true,
  expiresAt: null,
  note: null,
  actor: SARA,
  createdById: SARA.id,
  createdAt: MADE,
  updatedAt: MADE,
  ...more,
});

const LINKS: ShortLink[] = [
  link("shl_1", "spring", {
    targetType: "ENTRY",
    targetUrl: null,
    targetEntryId: "ent_1",
    clickCount: 1204,
    expiresAt: "2099-03-30T20:29:00.000Z",
    note: "Fair poster",
  }),
  link("shl_2", "k7p2mxa", { isManual: false, clickCount: 88 }),
  link("shl_3", "yalda", { clickCount: 421, expiresAt: "2025-12-22T20:29:00.000Z" }),
  link("shl_4", "fair", { clickCount: 56, enabled: false }),
];

const ENTRIES: Entry[] = [
  { id: "ent_1", title: "Spring collection", status: "PUBLISHED", updatedAt: MADE },
  { id: "ent_2", title: "Summer plans", status: "DRAFT", updatedAt: MADE },
];

const missing = () => refuse(404, "NOT_FOUND", "links.not_found", "There is no such record.");
const flag = (value: string | undefined) => (value === undefined ? undefined : value === "true");

export function linkAnswers(): FixtureAnswer[] {
  let rules = structuredClone(REDIRECTS);
  let waiting = structuredClone(MISSED);
  let links = structuredClone(LINKS);
  const runs = structuredClone(RUNS);

  const addRule = (body: Body<"createRedirect">) => {
    if (rules.some(({ sourcePath }) => sourcePath === body.sourcePath)) {
      return refuse(
        409,
        "CONFLICT",
        "redirect.source_exists",
        "There is already a rule for this address.",
      );
    }
    const made = rule(`red_${rules.length + 1}`, body.sourcePath, body.target, {
      ...body,
      targetKind: body.target.startsWith("/") ? "internal" : "external",
    });
    rules.push(made);
    return ok(made, 201);
  };

  const mark =
    (dismissedAt: string | null) =>
    ({ params }: FixtureRequest) => {
      const found = waiting.find(({ id }) => id === params.id);
      if (!found) return missing();
      const changed: Missed = {
        ...found,
        dismissedAt,
        dismissedAtHitCount: dismissedAt ? found.hitCount : null,
      };
      waiting = waiting.map((one) => (one.id === found.id ? changed : one));
      return ok(changed);
    };

  return [
    [listEntries, (request) => paged("entries", ENTRIES, request)],
    [
      listRedirects,
      (request) => {
        const { search = "", provenance, matchKind } = request.query;
        const enabled = flag(request.query.enabled);
        return paged(
          "redirects",
          rules.filter(
            (one) =>
              one.sourcePath.includes(search.toLowerCase()) &&
              (enabled === undefined || one.enabled === enabled) &&
              (!provenance || one.provenance === provenance) &&
              (!matchKind || one.matchKind === matchKind),
          ),
          request,
        );
      },
    ],
    [createRedirect, ({ body }) => addRule(body as Body<"createRedirect">)],
    [
      getRedirect,
      ({ params }) => {
        const found = rules.find(({ id }) => id === params.id);
        return found ? ok(found) : missing();
      },
    ],
    [
      updateRedirect,
      ({ params, body }) => {
        const found = rules.find(({ id }) => id === params.id);
        if (!found) return missing();
        const changed: Redirect = { ...found, ...(body as Body<"updateRedirect">) };
        rules = rules.map((one) => (one.id === found.id ? changed : one));
        return ok(changed);
      },
    ],
    [
      deleteRedirect,
      ({ params }) => {
        if (!rules.some(({ id }) => id === params.id)) return missing();
        rules = rules.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listNotFoundUrls,
      (request) => {
        const { search = "" } = request.query;
        const dismissed = flag(request.query.dismissed) ?? false;
        return paged(
          "notFoundPaths",
          waiting.filter(
            (one) =>
              Boolean(one.dismissedAt) === dismissed && one.path.includes(search.toLowerCase()),
          ),
          request,
        );
      },
    ],
    [dismissNotFoundUrl, mark("2026-07-02T09:00:00.000Z")],
    [restoreNotFoundUrl, mark(null)],
    [
      redirectNotFoundUrl,
      (request) => {
        const found = waiting.find(({ id }) => id === request.params.id);
        if (!found) return missing();
        const answer = addRule({
          ...(request.body as Body<"redirectNotFoundUrl">),
          sourcePath: found.path,
        });
        if (answer.ok) mark("2026-07-02T09:00:00.000Z")(request);
        return answer;
      },
    ],
    [listLinkChecks, (request) => paged("runs", runs, request)],
    [
      startLinkCheck,
      () => {
        const made = run(`lcr_${runs.length + 1}`, { status: "PENDING" });
        runs.unshift(made);
        return ok({ data: made }, 202);
      },
    ],
    [
      getLinkCheck,
      ({ params }) => {
        const found = runs.find(({ id }) => id === params.id);
        return found
          ? ok({ data: { ...found, coverage: "The text of the latest entries." } })
          : missing();
      },
    ],
    [
      listLinkCheckResults,
      (request) => {
        const { outcome } = request.query;
        return paged(
          "results",
          FINDINGS.filter(
            (one) => request.params.id === "lcr_1" && (!outcome || one.outcome === outcome),
          ),
          request,
        );
      },
    ],
    [
      listShortLinks,
      (request) => {
        const { search = "" } = request.query;
        const enabled = flag(request.query.enabled);
        return paged(
          "shortLinks",
          links.filter(
            (one) =>
              one.key.includes(search.toLowerCase()) &&
              (enabled === undefined || one.enabled === enabled),
          ),
          request,
        );
      },
    ],
    [
      createShortLink,
      ({ body }) => {
        const asked = body as Body<"createShortLink">;
        if (links.some(({ key }) => key === asked.key)) {
          return refuse(409, "CONFLICT", "short_link.key_exists", "This key is taken.");
        }
        const made = link(`shl_${links.length + 1}`, asked.key ?? "q4w8e2r", {
          targetType: asked.targetType ?? "URL",
          targetUrl: asked.targetUrl ?? null,
          targetEntryId: asked.targetEntryId ?? null,
          enabled: asked.enabled ?? true,
          expiresAt: asked.expiresAt ?? null,
          note: asked.note ?? null,
          isManual: asked.key !== undefined,
        });
        links.push(made);
        return ok(made, 201);
      },
    ],
    [
      listShortLinkClicks,
      ({ params, query }) => {
        const found = links.find(({ id }) => id === params.id);
        if (!found) return missing();
        // Three days after the first one asked for, so they are always in the window.
        const first = Date.parse(query.from ?? "2026-06-01");
        const series = [12, 0, 30, 9].flatMap((count, index) =>
          count === 0
            ? []
            : [{ day: new Date(first + index * 86_400_000).toISOString().slice(0, 10), count }],
        );
        return ok({
          shortLinkId: found.id,
          key: found.key,
          total: series.reduce((sum, { count }) => sum + count, 0),
          lifetimeTotal: found.clickCount,
          series,
        });
      },
    ],
    [
      getShortLinkQrCode,
      ({ params, query }) => {
        const found = links.find(({ id }) => id === params.id);
        if (!found) return missing();
        if (!found.enabled && query.includeInactive !== "true") {
          return refuse(409, "CONFLICT", "short_link.qr_disabled", "This link is paused.");
        }
        return file(
          `short-link-${found.key}.svg`,
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>',
          "image/svg+xml",
        );
      },
    ],
    [
      getShortLink,
      ({ params }) => {
        const found = links.find(({ id }) => id === params.id);
        return found ? ok(found) : missing();
      },
    ],
    [
      updateShortLink,
      ({ params, body }) => {
        const found = links.find(({ id }) => id === params.id);
        if (!found) return missing();
        const changed: ShortLink = { ...found, ...(body as Body<"updateShortLink">) };
        links = links.map((one) => (one.id === found.id ? changed : one));
        return ok(changed);
      },
    ],
    [
      deleteShortLink,
      ({ params }) => {
        if (!links.some(({ id }) => id === params.id)) return missing();
        links = links.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
