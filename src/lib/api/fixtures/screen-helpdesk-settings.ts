import {
  createHelpdeskWidget,
  getHelpdeskDepartmentSettings,
  getHelpdeskWidget,
  listHelpdeskWidgets,
  putHelpdeskDepartmentSettings,
  putHelpdeskOperatorChatLimit,
  revokeHelpdeskWidget,
  rotateHelpdeskWidgetSecret,
  updateHelpdeskWidget,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Settings = Answer<"getHelpdeskDepartmentSettings">["settings"];
type Widget = Row<"listHelpdeskWidgets", "widgets">;

const STRATEGIES = ["manual", "round_robin", "least_loaded"];

/** What a team has until somebody sets it. */
const unset = (departmentId: string): Settings => ({
  departmentId,
  routingStrategy: "manual",
  officeHours: null,
  maxQueueLength: null,
  maxConcurrentChats: null,
  updatedAt: null,
});

const WHOLE_DAY = [
  [540, 780],
  [840, 1080],
];

const widget = (id: string, name: string, more: Partial<Widget>): Widget => ({
  id,
  name,
  key: `hw_${id.replace("wdg_", "").padEnd(24, "x")}`,
  state: "active",
  isActive: true,
  allowedOrigins: [],
  departmentIds: [],
  identityMode: "anonymous",
  offlineMode: "ticket",
  config: {},
  hasJwtSecret: false,
  jwtSecretRotatedAt: null,
  revokedAt: null,
  createdAt: "2026-12-11T08:00:00.000Z",
  updatedAt: "2026-12-11T08:00:00.000Z",
  ...more,
});

const seedWidgets = (): Widget[] => [
  widget("wdg_main", "Main shop", {
    allowedOrigins: ["https://shop.example", "https://www.shop.example"],
    departmentIds: ["dep_support"],
    identityMode: "jwt",
    hasJwtSecret: true,
    jwtSecretRotatedAt: "2026-12-11T08:10:00.000Z",
    config: {
      appearance: {
        primaryColor: "#4F46E5",
        textColor: "#FFFFFF",
        position: "bottom-left",
        launcherIcon: "chat",
        offsetX: 20,
        offsetY: 20,
      },
      texts: {
        fa: { title: "گفتگو با ما", greeting: "سلام، چه کمکی از ما برمی‌آید؟" },
        en: { title: "Chat with us", greeting: "Hello, how can we help?" },
      },
      preChat: {
        enabled: true,
        fields: [
          { key: "name", type: "text", required: true, label: { fa: "نام", en: "Name" } },
          {
            key: "email",
            type: "email",
            required: "offline_only",
            label: { fa: "ایمیل", en: "Email" },
          },
          {
            key: "about",
            type: "select",
            required: false,
            label: { fa: "دربارهٔ چه", en: "About" },
            options: [
              { value: "order", label: { fa: "سفارش", en: "An order" } },
              { value: "return", label: { fa: "مرجوعی", en: "A return" } },
            ],
          },
        ],
      },
      features: { readReceipts: false },
    },
  }),
  widget("wdg_help", "Help page", { state: "inactive", isActive: false }),
  widget("wdg_yalda", "Last year’s campaign", {
    state: "revoked",
    isActive: false,
    allowedOrigins: ["https://yalda.example"],
    revokedAt: "2026-01-20T08:00:00.000Z",
    createdAt: "2025-12-10T08:00:00.000Z",
  }),
];

const ORIGIN = /^https:\/\/[a-z0-9.-]+(:\d+)?$/i;

export function helpdeskSettingsAnswers(): FixtureAnswer[] {
  let widgets = seedWidgets();
  const settings = new Map<string, Settings>([
    [
      "dep_support",
      {
        departmentId: "dep_support",
        routingStrategy: "least_loaded",
        officeHours: {
          timeZone: "Asia/Tehran",
          weekly: {
            sat: WHOLE_DAY,
            sun: WHOLE_DAY,
            mon: WHOLE_DAY,
            tue: WHOLE_DAY,
            wed: WHOLE_DAY,
            thu: [[540, 780]],
          },
          holidays: [
            { date: "2027-03-20", intervals: [[540, 720]] },
            { date: "2027-03-21", intervals: [] },
          ],
        },
        maxQueueLength: 10,
        maxConcurrentChats: null,
        updatedAt: "2026-12-11T08:00:00.000Z",
      },
    ],
  ]);

  const gone = () =>
    refuse(404, "NOT_FOUND", "helpdesk.widget_not_found", "There is no such widget.");
  const revoked = () =>
    refuse(
      409,
      "CONFLICT",
      "helpdesk.widget_revoked",
      "This widget is revoked and can no longer be changed.",
    );
  const wrong = (body: Partial<Widget>) => {
    const at = body.allowedOrigins?.findIndex((origin) => !ORIGIN.test(origin)) ?? -1;
    return at < 0
      ? null
      : refuse(
          422,
          "VALIDATION_ERROR",
          "helpdesk.widget_config_invalid",
          "Some of this widget's settings need your attention.",
          {
            fields: {
              [`allowedOrigins.${at}`]:
                "Write exactly one site: https://, the host and a port if needed.",
            },
          },
        );
  };
  /** The one asked for, changed, or why it is not. */
  const change = (id: string | undefined, more: Partial<Widget>) => {
    const found = widgets.find((one) => one.id === id);
    if (!found) return { refused: gone() };
    if (found.state === "revoked") return { refused: revoked() };
    const isActive = more.isActive ?? found.isActive;
    const next: Widget = { ...found, state: isActive ? "active" : "inactive", ...more };
    widgets = widgets.map((one) => (one.id === id ? next : one));
    return { next };
  };

  return [
    [
      getHelpdeskDepartmentSettings,
      ({ params }) =>
        ok({ settings: settings.get(params.id!) ?? unset(params.id!), strategies: STRATEGIES }),
    ],
    [
      putHelpdeskDepartmentSettings,
      ({ params, body }) => {
        if (body.routingStrategy && !STRATEGIES.includes(String(body.routingStrategy)))
          return refuse(
            422,
            "VALIDATION_ERROR",
            "helpdesk.routing_strategy_unknown",
            "This instance has no such way to share a queue.",
          );
        const next: Settings = {
          ...(settings.get(params.id!) ?? unset(params.id!)),
          ...(body as Partial<Settings>),
          updatedAt: "2026-12-20T08:00:00.000Z",
        };
        settings.set(params.id!, next);
        return ok({ settings: next, strategies: STRATEGIES });
      },
    ],
    [
      putHelpdeskOperatorChatLimit,
      ({ params, body }) =>
        ok({
          chatLimit: {
            userId: params.userId,
            maxConcurrentChats: body.maxConcurrentChats ?? null,
            updatedAt: "2026-12-20T08:00:00.000Z",
          },
        }),
    ],
    [
      listHelpdeskWidgets,
      (request) =>
        paged(
          "widgets",
          widgets.filter(({ state }) => !request.query.state || state === request.query.state),
          request,
        ),
    ],
    [
      createHelpdeskWidget,
      ({ body }) => {
        const refused = wrong(body as Partial<Widget>);
        if (refused) return refused;
        const made = widget(`wdg_${widgets.length + 1}`, String(body.name), {
          ...(body as Partial<Widget>),
        });
        widgets = [made, ...widgets];
        return ok({ widget: made }, 201);
      },
    ],
    [
      getHelpdeskWidget,
      ({ params }) => {
        const found = widgets.find(({ id }) => id === params.id);
        return found ? ok({ widget: found }) : gone();
      },
    ],
    [
      updateHelpdeskWidget,
      ({ params, body }) => {
        const refused = wrong(body as Partial<Widget>);
        if (refused) return refused;
        const done = change(params.id, body as Partial<Widget>);
        return done.next ? ok({ widget: done.next }) : done.refused;
      },
    ],
    [
      revokeHelpdeskWidget,
      ({ params }) => {
        const found = widgets.find(({ id }) => id === params.id);
        if (found?.state === "revoked") return ok({ widget: found });
        const done = change(params.id, {
          state: "revoked",
          isActive: false,
          revokedAt: "2026-12-20T08:00:00.000Z",
        });
        return done.next ? ok({ widget: done.next }) : done.refused;
      },
    ],
    [
      rotateHelpdeskWidgetSecret,
      ({ params }) => {
        const done = change(params.id, {
          hasJwtSecret: true,
          jwtSecretRotatedAt: "2026-12-20T08:00:00.000Z",
        });
        return done.next
          ? ok({ secret: "sample-signing-secret-shown-only-once", widget: done.next })
          : done.refused;
      },
    ],
  ];
}
