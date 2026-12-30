import {
  getLocaleDefaultImpact,
  listLocales,
  replaceLocales,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Languages = Answer<"listLocales">;
type Language = Languages["locales"][number];

const UNITS = { kernel: 1900, content: 500, commerce: 1200, helpdesk: 400 };
const KEYS = Object.values(UNITS).reduce((sum, keys) => sum + keys, 0);

/** `translated` in the order of `UNITS`; left out, all of it is. */
const language = (
  code: string,
  name: string,
  nativeName: string,
  source: string,
  translated: readonly number[] = Object.values(UNITS),
): Omit<Language, "enabled" | "default"> => ({
  code,
  name,
  nativeName,
  source,
  direction: code === "fa" || code === "ar" ? "rtl" : "ltr",
  catalogueCoverage: {
    keys: KEYS,
    translated: translated.reduce((sum, count) => sum + count, 0),
    units: Object.entries(UNITS).map(([unit, keys], index) => ({
      unit,
      keys,
      translated: translated[index]!,
    })),
  },
});

const KNOWN = [
  language("fa", "Persian", "فارسی", "kernel"),
  language("en", "English", "English", "kernel"),
  language("de", "German", "Deutsch", "directory", [1862, 460, 958, 0]),
  language("ar", "Arabic", "العربية", "bookings", [1300, 200, 300, 0]),
];

export function languageAnswers(): FixtureAnswer[] {
  let enabled = ["fa", "en"];
  let standard = "fa";
  const now = (): Languages => ({
    enabled,
    default: standard,
    fallback: "en",
    locales: KNOWN.map((one) => ({
      ...one,
      enabled: enabled.includes(one.code),
      default: one.code === standard,
    })),
  });
  return [
    [listLocales, () => ok(now())],
    [
      replaceLocales,
      ({ body }) => {
        const next = body as Body<"replaceLocales">;
        if (!next.enabled.includes(next.default)) {
          return refuse(
            422,
            "VALIDATION_ERROR",
            "locale.default_not_enabled",
            "The default language must be one of the active ones.",
          );
        }
        enabled = next.enabled;
        standard = next.default;
        return ok(now());
      },
    ],
    [
      getLocaleDefaultImpact,
      ({ query }) => {
        const locale = String(query.default);
        return ok({
          locale,
          isDefault: locale === standard,
          enabled: enabled.includes(locale),
          types: [
            { entityType: "entry", groups: 342, withoutLocale: 118 },
            { entityType: "document", groups: null, withoutLocale: null },
          ],
        });
      },
    ],
  ];
}
