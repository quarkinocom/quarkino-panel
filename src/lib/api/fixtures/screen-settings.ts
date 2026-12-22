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

/** How a stored secret looks: never the secret, and nothing a page may show. */
const SEALED = "v1:Zml4dHVyZQ:dGFn:c2VhbGVk";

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
  ["commerce_low_stock_threshold", "Low stock from", "commerce", "NUMBER", 5],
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
  ["security_captcha_secret", "Captcha secret", "security", "TEXT", SEALED],
  ["content_preview_secret", "Preview secret", "security", "TEXT", SEALED],
  ["loyalty_season", "Season", "loyalty", "TEXT", "winter"],
];

const seed = (): Setting[] =>
  ROWS.map(([key, label, group, type, value, more], sortOrder) => ({
    key,
    label,
    group,
    type,
    value,
    sortOrder,
    config: null,
    isPublic: false,
    overridable: false,
    overridden: false,
    version: "2026-12-01T09:00:00.000Z",
    ...more,
    publishable: more?.isPublic === true,
  }));

export function settingAnswers(): FixtureAnswer[] {
  let settings = seed();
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
        return paged(
          "settings",
          settings.filter((one) => group === undefined || one.group === group),
          request,
        );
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
        const next: Setting = { ...setting, ...(body as Partial<Setting>) };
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
