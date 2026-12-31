import {
  getDashboard,
  getDashboardWidget,
  listDashboardWidgets,
  saveDashboardLayout,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Tile = Answer<"getDashboard">["widgets"][number];
type Entry = Answer<"listDashboardWidgets">["widgets"][number];
type Stored = Body<"saveDashboardLayout">["widgets"][number];

const NOW = "2026-12-21T09:58:00.000Z";
const EARLIER = "2026-12-21T09:40:00.000Z";

const entry = (
  key: string,
  title: string,
  kind: string,
  category: string,
  sizes: Entry["sizes"],
  icon: string,
  more: Partial<Entry> = {},
): Entry => ({
  key,
  title,
  titleKey: `dashboard.widget.${key}`,
  kind,
  category,
  sizes,
  icon,
  defaultSize: sizes[0]!,
  capability: null,
  configurable: false,
  ...more,
});

const ENTRIES: Entry[] = [
  entry("sales.revenue", "Revenue", "stat", "sales", ["M", "L"], "coins"),
  entry("sales.timeseries", "Revenue trend", "timeseries", "sales", ["M", "L", "XL"], "chart", {
    defaultSize: "L",
  }),
  entry("orders.by_status", "Orders by status", "list", "sales", ["S", "M"], "receipt"),
  entry("orders.recent", "Recent orders", "list", "sales", ["M", "L"], "receipt"),
  entry("users.signups", "New signups", "stat", "users", ["M", "L"], "users"),
  entry("users.count", "User count", "stat", "users", ["S", "M"], "users", {
    configurable: true,
    configSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        role: {
          type: "string",
          label: "Accounts",
          labelKey: "dashboard.config.role",
          options: [
            { value: "ADMIN", label: "Admins", labelKey: "dashboard.config.role.admin" },
            { value: "CUSTOMER", label: "Customers", labelKey: "dashboard.config.role.customer" },
            { value: "all", label: "Everyone", labelKey: "dashboard.config.role.all" },
          ],
          enum: ["ADMIN", "CUSTOMER", "all"],
          default: "all",
          description: "Which accounts to count.",
        },
      },
    },
    defaultConfig: { role: "all" },
  }),
  entry("leads.unread", "Unread leads", "stat", "leads", ["S", "M"], "inbox"),
  entry("i18n.coverage", "Translation coverage", "list", "content", ["S", "M"], "languages"),
  entry("system.readiness", "System readiness", "status", "system", ["S", "M"], "server"),
  entry("activity.audit_feed", "Recent activity", "feed", "activity", ["M", "L"], "activity"),
];

/** The days up to the fixtures' own today, oldest first. */
const daysBack = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    new Date(Date.parse("2026-12-20T00:00:00.000Z") - (count - 1 - index) * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );

/** What a figure is measured against: as many days, just before these. */
const against = (range: number) => ({
  deltaLabel: `vs the previous ${range} days`,
  deltaLabelKey: "dashboard_widget.delta.previous_period",
  deltaLabelParams: { days: String(range) },
});

const dataOf = (key: string, range: number, config: Record<string, unknown>) => {
  const scale = range / 30;
  switch (key) {
    case "sales.revenue":
      return {
        kind: "stat",
        value: Math.round(1_284_500 * scale),
        unit: "minor_units",
        currency: "EUR",
        delta: Math.round(142_300 * scale),
        ...against(range),
      };
    case "sales.timeseries":
      return {
        kind: "timeseries",
        groupBy: "day",
        unit: "minor_units",
        currency: "EUR",
        series: daysBack(range).map((t, index) => ({
          t,
          v: 30_000 + index * 900 + ((index * 7) % 11) * 1_500,
        })),
      };
    case "orders.by_status":
      return {
        kind: "list",
        items: [
          { status: "paid", count: 18 },
          { status: "shipped", count: 46 },
          { status: "awaiting_pickup", count: 4 },
        ],
      };
    case "orders.recent":
      return {
        kind: "list",
        items: [
          {
            orderNumber: "QK-10482",
            status: "paid",
            totalCents: 18_400,
            currency: "EUR",
            email: "negar@example.com",
            createdAt: "2026-12-21T09:30:00.000Z",
          },
          {
            orderNumber: "QK-10481",
            status: "shipped",
            totalCents: 620_000,
            currency: "IRT",
            email: "amir@example.com",
            createdAt: "2026-12-21T08:10:00.000Z",
          },
        ],
      };
    case "users.signups":
      return {
        kind: "stat",
        value: Math.round(342 * scale),
        delta: 26,
        ...against(range),
        spark: daysBack(range).map((_, index) => 8 + ((index * 5) % 9)),
      };
    case "users.count":
      return { kind: "stat", value: config.role === "ADMIN" ? 6 : 4_812 };
    case "leads.unread":
      return {
        kind: "stat",
        value: 5,
        delta: 2,
        deltaLabel: "new",
        deltaLabelKey: "engagement_widget.leads_unread.delta",
      };
    case "i18n.coverage":
      return {
        kind: "list",
        items: [
          { locale: "fa", percent: 100, translated: 389, total: 389 },
          { locale: "en", percent: 82, translated: 319, total: 389 },
        ],
      };
    case "system.readiness":
      return {
        kind: "status",
        state: "ok",
        checks: [
          {
            name: "Database",
            label: "Database",
            labelKey: "dashboard_widget.check.database",
            state: "ok",
          },
          { name: "Redis", label: "Cache", labelKey: "dashboard_widget.check.redis", state: "ok" },
        ],
      };
    default:
      return {
        kind: "feed",
        // As the server sends them: an account id or `system`, an action key
        // and `type:id`. Nothing here is for reading as it is.
        events: [
          {
            at: "2026-12-21T09:46:00.000Z",
            actor: "usr_negar",
            action: "entry.publish",
            target: "entry:ent_winter_guide",
          },
          {
            at: "2026-12-21T09:20:00.000Z",
            actor: "system",
            action: "recipe.applied",
            target: "recipe_application:cmxzxwpdm04i90bqrgcfpzvy0",
          },
          { at: "2026-12-21T08:58:00.000Z", actor: "usr_gone", action: "coupon.create" },
          {
            at: "2026-12-21T08:30:00.000Z",
            actor: "system",
            action: "ledger.squared_off",
            target: "ledger_book:lb_1",
          },
        ],
      };
  }
};

const START: Stored[] = [
  { widgetKey: "sales.revenue", size: "M" },
  { widgetKey: "leads.unread", size: "S", title: "Waiting for a reply" },
  { widgetKey: "system.readiness", size: "S" },
  { widgetKey: "sales.timeseries", size: "L" },
  { widgetKey: "orders.by_status", size: "S" },
  { widgetKey: "orders.recent", size: "M" },
  { widgetKey: "activity.audit_feed", size: "M" },
  { widgetKey: "i18n.coverage", size: "S" },
];

const find = (key: string) => ENTRIES.find((one) => one.key === key);
/** The headings the picker sorts the widgets under. */
const categories = () =>
  [...new Set(ENTRIES.map(({ category }) => category))].map((key) => ({
    key,
    label: key[0]!.toUpperCase() + key.slice(1),
    labelKey: `dashboard.category.${key}`,
  }));
const clamp = (range?: string) => (["7", "30", "90"].includes(range ?? "") ? Number(range) : 30);

function tileOf(stored: Stored, range: number, hard: boolean): Tile {
  const { key, title, kind, category, icon, defaultConfig } = find(stored.widgetKey)!;
  const config = { ...defaultConfig, ...stored.config };
  return {
    key,
    kind,
    category,
    icon,
    title: stored.title ?? title,
    titleKey: stored.title ? null : `dashboard.widget.${key}`,
    color: stored.color ?? null,
    size: stored.size,
    config,
    data: dataOf(key, range, config),
    error: false,
    cachedAt: hard ? NOW : EARLIER,
    stale: !hard,
  };
}

export const dashboardAnswers = (): FixtureAnswer[] => {
  let layout = START;
  return [
    [
      getDashboard,
      ({ query }) => {
        const range = clamp(query.range);
        const hard = query.refresh === "hard";
        return ok({
          range,
          refresh: hard ? "hard" : "soft",
          widgets: layout.map((stored) => tileOf(stored, range, hard)),
          unavailable: [],
        } satisfies Answer<"getDashboard">);
      },
    ],
    [
      listDashboardWidgets,
      () =>
        ok({ widgets: ENTRIES, categories: categories() } satisfies Answer<"listDashboardWidgets">),
    ],
    [
      getDashboardWidget,
      ({ params, query }) => {
        const known = find(params.key!);
        if (!known) {
          return refuse(404, "NOT_FOUND", "dashboard.widget_not_found", "Widget not found.");
        }
        const config = JSON.parse(query.config ?? "{}") as Record<string, unknown>;
        const stored = { widgetKey: known.key, size: known.defaultSize, config };
        return ok(
          tileOf(
            stored,
            clamp(query.range),
            query.refresh === "hard",
          ) satisfies Answer<"getDashboardWidget">,
        );
      },
    ],
    [
      saveDashboardLayout,
      ({ body }) => {
        const { widgets } = body as unknown as Body<"saveDashboardLayout">;
        if (widgets.some(({ widgetKey }) => !find(widgetKey))) {
          return refuse(422, "UNPROCESSABLE", "dashboard.unknown_widget", "Unknown widget.");
        }
        if (widgets.some(({ widgetKey, size }) => !find(widgetKey)!.sizes.includes(size))) {
          return refuse(400, "BAD_REQUEST", "dashboard.invalid_size", "That size is not offered.");
        }
        // An empty layout is the role's starting set, as the backend has it.
        layout = widgets.length > 0 ? widgets : START;
        return ok({
          widgets: widgets.map(({ widgetKey, size, title, color, config }) => ({
            key: widgetKey,
            size,
            title: title ?? null,
            color: color ?? null,
            config: config ?? {},
          })),
        } satisfies Answer<"saveDashboardLayout">);
      },
    ],
  ];
};
