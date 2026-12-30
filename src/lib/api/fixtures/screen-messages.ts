import {
  deleteMessageOverride,
  getMessage,
  listMessages,
  replaceMessageOverride,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Message = Row<"listMessages", "items">;
type Override = NonNullable<Message["override"]>;

interface Kept {
  key: string;
  unit: string | null;
  english: string | null;
  base: Readonly<Record<string, string>>;
  /** By language. `outdated` is what the core tells from the base it was written against. */
  overrides: Record<string, Override & { outdated?: boolean }>;
}

const by = (id: string, displayName: string, message: string, updatedAt: string): Override => ({
  message,
  updatedAt,
  updatedById: id,
  updatedBy: { id, displayName, avatarUrl: null, deleted: false },
});
const SARA = ["usr_sara", "Sara Mohammadi"] as const;
const AMIR = ["usr_amir", "Amir Kazemi"] as const;

const kept = (
  unit: string | null,
  key: string,
  english: string | null,
  persian: string | null,
  overrides: Kept["overrides"] = {},
): Kept => ({ key, unit, english, base: persian ? { fa: persian } : {}, overrides });

const catalogue = (): Kept[] => [
  kept(
    "commerce",
    "cart.piece_already_in_cart",
    "This piece is already in your cart.",
    "این کالا در سبد شما هست.",
    {
      fa: {
        ...by(...SARA, "این کالا را قبلاً به سبدتان افزوده‌اید.", "2026-12-08T09:00:00.000Z"),
        outdated: true,
      },
      en: by(...SARA, "You already have this piece in your cart.", "2026-12-08T09:10:00.000Z"),
    },
  ),
  kept(
    "kernel",
    "common.changed_since_read",
    "This changed since you read it.",
    "این مورد پس از باز شدن صفحه تغییر کرده است.",
  ),
  kept("helpdesk", "helpdesk.over_capacity", "Finish a chat before you take another.", null),
  kept("kernel", "media.media_not_found", "Media not found.", "رسانه پیدا نشد.", {
    fa: by(...SARA, "این فایل باز نمی‌شود.", "2026-11-20T09:00:00.000Z"),
  }),
  kept(
    "commerce",
    "order_desk.query_too_short",
    "Type at least {min} characters.",
    "دست‌کم {min} حرف بنویسید.",
    {
      fa: by(...AMIR, "برای جستجو چند حرف دیگر بنویسید.", "2026-10-02T09:00:00.000Z"),
      en: by(...AMIR, "Type a few more characters to search.", "2026-10-02T09:00:00.000Z"),
    },
  ),
  kept(null, "retired.key", null, null, {
    en: by(...AMIR, "Nobody reads this.", "2026-09-23T09:00:00.000Z"),
  }),
];

const placeholdersOf = (text: string) => [
  ...new Set([...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name!)),
];
const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((name) => b.includes(name));

function seen(one: Kept, locale: string): Message {
  const base = locale === "en" ? one.english : (one.base[locale] ?? null);
  const { outdated = false, ...override } = one.overrides[locale] ?? {};
  const written = "message" in override ? (override as Override) : null;
  const placeholders = placeholdersOf(one.english ?? "");
  const state = !written
    ? "base"
    : one.english === null
      ? "orphaned"
      : !same(placeholdersOf(written.message), placeholders)
        ? "invalid"
        : outdated
          ? "outdated"
          : "overridden";
  const answers = written && (state === "overridden" || state === "outdated");
  return {
    key: one.key,
    unit: one.unit,
    locale,
    english: one.english,
    base,
    override: written,
    effective: answers ? written.message : (base ?? one.english ?? one.key),
    placeholders,
    state,
  };
}

export function messageAnswers(): FixtureAnswer[] {
  const all = catalogue();
  const summary = (): Answer<"listMessages">["summary"] => {
    const states = all.flatMap((one) =>
      Object.keys(one.overrides).map((locale) => seen(one, locale).state),
    );
    const count = (state: string) => states.filter((own) => own === state).length;
    return {
      overrides: states.length,
      outdated: count("outdated"),
      orphaned: count("orphaned"),
      invalid: count("invalid"),
    };
  };
  const missing = () =>
    refuse(404, "NOT_FOUND", "message_override.unknown_key", "There is no such system message.");
  const find = ({ key }: Readonly<Record<string, string>>) => all.find((one) => one.key === key);
  return [
    [
      listMessages,
      (request) => {
        const { locale = "en", unit, state } = request.query;
        const rows = all
          .map((one) => seen(one, locale))
          .filter(
            (one) =>
              // A key that is gone is listed only in the language that still words it.
              (one.english !== null || one.override !== null) &&
              (!unit || one.unit === unit) &&
              (!state || one.state === state),
          );
        const page = paged("items", rows, request);
        return ok({ ...(page.body as object), locale, summary: summary() });
      },
    ],
    [
      getMessage,
      ({ params }) => {
        const one = find(params);
        return one ? ok(seen(one, params.locale!)) : missing();
      },
    ],
    [
      replaceMessageOverride,
      ({ params, body }) => {
        const one = find(params);
        const text = (body as Body<"replaceMessageOverride">).message.trim();
        if (!one || one.english === null) return missing();
        const expected = placeholdersOf(one.english);
        const given = placeholdersOf(text);
        if (!same(expected, given)) {
          return refuse(
            422,
            "VALIDATION_ERROR",
            "message_override.placeholders",
            `The message must carry exactly these placeholders, each in braces: ${expected.join(", ") || "—"}. It has: ${given.join(", ") || "—"}.`,
          );
        }
        one.overrides[params.locale!] = by(...SARA, text, new Date().toISOString());
        return ok(seen(one, params.locale!));
      },
    ],
    [
      deleteMessageOverride,
      ({ params }) => {
        const one = find(params);
        if (!one?.overrides[params.locale!]) return missing();
        delete one.overrides[params.locale!];
        return ok(seen(one, params.locale!));
      },
    ],
  ];
}
