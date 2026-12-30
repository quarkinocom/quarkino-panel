/**
 * The figures a list answers beside its page (`?counts=`), and the filters they
 * are counted by, for the sample answers. In one place, because every list
 * counts the same way: a figure is the list's own total under its filter.
 */
import type { Operation } from "../operations.ts";
import type { RawResponse } from "../transport.ts";
import type { FixtureRequest } from "./screen-answers.ts";

type SampleRow = Record<string, unknown>;

interface Figure {
  key: string;
  value: string;
  /** Whether a row is one of them, where its own field of that name does not say. */
  holds?: (row: SampleRow) => boolean;
}

const NOW = Date.parse("2026-06-20T09:00:00.000Z");
const at = (value: unknown) => (typeof value === "string" ? Date.parse(value) : null);

const by = (key: string, names: Record<string, string>): Record<string, Figure> =>
  Object.fromEntries(Object.entries(names).map(([name, value]) => [name, { key, value }]));

const switched = (key: string, on = "on", off = "off") => by(key, { [on]: "true", [off]: "false" });

/** What runs between two dates, and may be switched off. */
const running = (from: string, to: string): Record<string, Figure> => {
  const state = (row: SampleRow) => {
    if (row.isActive === false) return "off";
    if ((at(row[from]) ?? 0) > NOW) return "scheduled";
    return (at(row[to]) ?? Infinity) < NOW ? "ended" : "running";
  };
  return Object.fromEntries(
    ["running", "scheduled", "ended", "off"].map((value) => [
      value,
      { key: "state", value, holds: (row: SampleRow) => state(row) === value },
    ]),
  );
};

const FIGURES: Readonly<Record<string, Readonly<Record<string, Figure>>>> = {
  listBroadcasts: by("status", {
    drafts: "DRAFT",
    queued: "QUEUED",
    sending: "SENDING",
    sent: "SENT",
    failed: "FAILED",
  }),
  listCampaigns: running("startsAt", "endsAt"),
  listPriceLists: running("validFrom", "validTo"),
  listCases: {
    waiting: {
      key: "waiting",
      value: "true",
      holds: ({ status }) => status === "SUBMITTED" || status === "IN_REVIEW",
    },
  },
  listClaims: {
    open: { key: "status", value: "open", holds: ({ resolvedAt }) => !resolvedAt },
    closed: { key: "status", value: "closed", holds: ({ resolvedAt }) => Boolean(resolvedAt) },
  },
  listContentTypes: switched("isActive", "active", "inactive"),
  listCoupons: switched("isActive"),
  listCurrencies: switched("isActive", "active", "inactive"),
  listEntries: {
    ...by("status", { drafts: "DRAFT", published: "PUBLISHED" }),
    toPublish: {
      key: "schedule",
      value: "publish",
      holds: ({ scheduledPublishAt }) => Boolean(scheduledPublishAt),
    },
    toUnpublish: {
      key: "schedule",
      value: "unpublish",
      holds: ({ scheduledUnpublishAt }) => Boolean(scheduledUnpublishAt),
    },
  },
  listForms: by("status", { drafts: "DRAFT", published: "PUBLISHED", disabled: "DISABLED" }),
  listOrders: {
    needsWork: {
      key: "needsWork",
      value: "true",
      holds: ({ status }) => status === "paid" || status === "processing",
    },
    drafts: { key: "status", value: "draft" },
  },
  listPaymentTransactions: {
    flagged: { key: "attention", value: "flagged", holds: ({ opsFlag }) => Boolean(opsFlag) },
    ...by("status", { claimed: "CLAIMED", pending: "PENDING" }),
  },
  listProfileFields: switched("isActive", "active", "inactive"),
  listReportSchedules: {
    on: { key: "enabled", value: "true", holds: ({ isEnabled }) => isEnabled === true },
    off: { key: "enabled", value: "false", holds: ({ isEnabled }) => isEnabled !== true },
  },
  listRoles: switched("isSystem", "system", "custom"),
  listServiceClients: {
    withLiveKeys: {
      key: "keys",
      value: "live",
      holds: ({ liveKeys }) => Number(liveKeys) > 0,
    },
    withoutLiveKeys: {
      key: "keys",
      value: "none",
      holds: ({ liveKeys }) => Number(liveKeys) === 0,
    },
  },
  listUsers: {
    ...by("role", { customers: "CUSTOMER", operators: "ADMIN" }),
    disabled: { key: "status", value: "DISABLED" },
  },
  listWalletTopUpProducts: switched("enabled"),
  listWebhookSubscriptions: {
    ...switched("enabled"),
    failing: {
      key: "state",
      value: "failing",
      holds: ({ failingSince }) => Boolean(failingSince),
    },
  },
};

const EVERY = { page: "1", pageSize: "1000", includeInactive: "true" };

/** One list's answer, narrowed by its figures' filters and with the figures asked for. */
export function withFigures(
  operation: Operation,
  request: FixtureRequest,
  answer: (request: FixtureRequest) => RawResponse,
): RawResponse {
  const figures = FIGURES[operation.id];
  const itemsKey = operation.list?.itemsKey;
  const { counts: names, ...query } = request.query;
  if (!figures || !itemsKey) return answer(request);

  const rowsOf = (response: RawResponse) =>
    (response.body as Record<string, SampleRow[]>)[itemsKey] ?? [];
  const isOne = ({ key, value, holds }: Figure, row: SampleRow) =>
    holds ? holds(row) : String(row[key]) === value;

  const asked = Object.values(figures).filter(({ key, value }) => query[key] === value);
  let response = answer({ ...request, query });
  if (asked.length > 0) {
    const rest = Object.fromEntries(
      Object.entries(query).filter(([key]) => !asked.some((figure) => figure.key === key)),
    );
    response = answer({ ...request, query: { ...rest, ...EVERY } });
    const found = rowsOf(response).filter((row) => asked.every((figure) => isOne(figure, row)));
    const page = Math.max(1, Number(query.page ?? 1));
    const pageSize = Number(query.pageSize ?? 20);
    const body = {
      ...(response.body as object),
      [itemsKey]: found.slice((page - 1) * pageSize, page * pageSize),
      total: found.length,
      page,
      pageSize,
    };
    response = { ...response, body };
  }
  if (!names) return response;
  const every = rowsOf(answer({ ...request, query: EVERY }));
  const counts = Object.fromEntries(
    names
      .split(",")
      .map((name) => [name, every.filter((row) => isOne(figures[name]!, row)).length]),
  );
  return { ...response, body: { ...(response.body as object), counts } };
}
