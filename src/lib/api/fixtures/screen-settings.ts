import {
  createSetting,
  deleteSetting,
  deleteSettingOverride,
  getSetting,
  listSettings,
  updateSetting,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Setting = Row<"listSettings", "settings">;

/** A credential that is stored: the answer says so, and never holds it. */
const STORED = { isSecret: true, isSet: true, clearable: true } as const;

type Seed = [
  key: string,
  label: string,
  group: string,
  type: Setting["type"],
  value: unknown,
  more?: Partial<Setting>,
];

const ROWS: Seed[] = [
  [
    "site_name",
    "Site name",
    "general",
    "TEXT",
    "Fixture shop",
    { isPublic: true, overridable: true, overridden: true, instanceValue: "Quarkino" },
  ],
  ["site_tagline", "Tagline", "general", "TEXTAREA", null, { isPublic: true, overridable: true }],
  ["maintenance_mode", "Maintenance mode", "general", "BOOLEAN", false, { isPublic: true }],
  ["logo", "Logo", "branding", "IMAGE", "ast_logo", { isPublic: true, overridable: true }],
  ["contact_email", "Contact email", "contact", "EMAIL", "hello@example.test", { isPublic: true }],
  ["contact_phone", "Contact phone", "contact", "PHONE", "+982112345678", { isPublic: true }],
  [
    "order_number_prefix",
    "What stands before an order’s number, while numbers are a sequence",
    "commerce",
    "TEXT",
    "ORD-",
  ],
  [
    "order_number_format",
    "How new orders are numbered",
    "commerce",
    "SELECT",
    "digits",
    {
      config: {
        options: [
          { value: "digits", label: "Eight random digits, easy to read out and to type" },
          { value: "sequence", label: "In sequence, with a prefix and the year" },
        ],
      },
    },
  ],
  ["commerce_low_stock_threshold", "Low stock from", "commerce", "NUMBER", 5],
  [
    "best_selling_window_days",
    "Days the best-selling sort counts",
    "commerce",
    "NUMBER",
    90,
    { config: { min: 1, max: 365, integer: true } },
  ],
  ["auth_otp_resend_after_seconds", "Wait before another code (seconds)", "security", "NUMBER", 60],
  [
    "helpdesk_push_preview",
    "Show the first words of a chat message in a push",
    "helpdesk",
    "BOOLEAN",
    true,
    { overridable: true, overridden: true, instanceValue: false },
  ],
  [
    "commerce_stock_display",
    "Stock on the product page",
    "commerce",
    "SELECT",
    "hidden",
    {
      isPublic: true,
      config: {
        options: [
          { value: "hidden", label: "Hidden" },
          { value: "low", label: "Only when low" },
          { value: "always", label: "Always" },
        ],
      },
    },
  ],
  ["security_captcha_secret", "Captcha secret", "security", "TEXT", undefined, STORED],
  [
    "content_preview_secret",
    "Preview secret",
    "security",
    "TEXT",
    undefined,
    // The instance made this one for itself.
    { ...STORED, clearable: false },
  ],
  ["loyalty_season", "Season", "loyalty", "TEXT", "winter"],
  [
    "checkout_terms_document",
    "Document a checkout agrees to (key; empty for none)",
    "legal",
    "TEXT",
    "terms",
  ],
  [
    "address_division_depth",
    "Address depth",
    "general",
    "SELECT",
    "CITY",
    {
      isPublic: true,
      config: {
        options: [
          { value: "PROVINCE", label: "Province" },
          { value: "CITY", label: "City" },
          { value: "NEIGHBOURHOOD", label: "Neighbourhood" },
        ],
      },
    },
  ],
  ["address_division_required", "Place required", "general", "BOOLEAN", false, { isPublic: true }],
];

const seed = (): Setting[] =>
  ROWS.map(([key, label, group, type, value, more], sortOrder) => ({
    key,
    label,
    group,
    type,
    ...(value !== undefined && { value }),
    sortOrder,
    config: null,
    isPublic: false,
    overridable: false,
    overridden: false,
    isSecret: false,
    version: "2026-12-01T09:00:00.000Z",
    ...more,
    publishable: more?.isPublic === true,
  }));

export function settingAnswers(): FixtureAnswer[] {
  let settings = seed();
  /** The core's own groups have words; one a project added is its key. */
  const groups = () =>
    [...new Set(settings.map(({ group }) => group))].map((key) => ({
      key,
      label: key === "loyalty" ? key : key[0]!.toUpperCase() + key.slice(1),
      labelKey: key === "loyalty" ? null : `settings.group.${key}`,
    }));
  let saves = 0;
  const find = (key: unknown) => settings.find((one) => one.key === key);
  const missing = () => refuse(404, "NOT_FOUND", "settings.not_found", "There is no such setting.");
  const bad = (key: string, message: string) => refuse(422, "UNPROCESSABLE", key, message);

  /** What the server says to a value of this setting, where it does not take it. */
  const refusal = (setting: Setting, value: unknown) =>
    setting.type === "NUMBER" && typeof value === "number" && (value < 0 || value > 100)
      ? bad("settings.value_out_of_bounds", "This is between 0 and 100.")
      : null;

  return [
    [
      listSettings,
      (request) => {
        const { group } = request.query;
        const answer = paged(
          "settings",
          settings.filter((one) => group === undefined || one.group === group),
          request,
        );
        return { ...answer, body: { ...(answer.body as object), groups: groups() } };
      },
    ],
    [
      getSetting,
      ({ params }) => {
        const setting = find(params.key);
        return setting ? ok({ setting }) : missing();
      },
    ],
    [
      createSetting,
      ({ body }) => {
        if (find(body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "settings.a_setting_with_that_key_already",
            "A setting with that key already exists.",
          );
        }
        const setting: Setting = {
          config: null,
          isPublic: false,
          sortOrder: 0,
          value: null,
          overridable: false,
          overridden: false,
          publishable: true,
          isSecret: false,
          version: new Date().toISOString(),
          ...(body as Pick<Setting, "key" | "label" | "group" | "type">),
        };
        const refused = refusal(setting, setting.value);
        if (refused) return refused;
        settings = [...settings, setting];
        return ok({ setting }, 201);
      },
    ],
    [
      deleteSettingOverride,
      ({ params }) => {
        const setting = find(params.key);
        if (!setting?.overridden) return missing();
        const { instanceValue, ...rest } = setting;
        const next: Setting = { ...rest, value: instanceValue, overridden: false };
        settings = settings.map((one) => (one.key === next.key ? next : one));
        return ok({ setting: next });
      },
    ],
    [
      updateSetting,
      ({ params, body }) => {
        const setting = find(params.key);
        if (!setting) return missing();
        const refused = refusal(setting, body.value);
        if (refused) return refused;
        if (body.version !== undefined && body.version !== setting.version) {
          return refuse(
            409,
            "CONFLICT",
            "common.changed_since_read",
            "Somebody saved this after you opened it. Read it again.",
          );
        }
        saves += 1;
        const next: Setting = {
          ...setting,
          ...(body as Partial<Setting>),
          version: new Date(Date.parse(setting.version) + saves * 1000).toISOString(),
        };
        if (next.isSecret) {
          delete next.value;
          if ("value" in body) next.isSet = Boolean(body.value);
        }
        settings = settings.map((one) => (one.key === next.key ? next : one));
        return ok({ setting: next });
      },
    ],
    [
      deleteSetting,
      ({ params }) => {
        if (!find(params.key)) return missing();
        settings = settings.filter((one) => one.key !== params.key);
        return ok(null, 204);
      },
    ],
  ];
}
