/**
 * Locale configuration for the panel.
 *
 * The base is locale-agnostic (`i18n` skill): it ships the machinery and two
 * complete locales, and a fork decides which are active and which is default.
 */
export const locales = ["en", "fa"] as const;
export type Locale = (typeof locales)[number];

/** Quarkino's operators read Persian: what a visitor whose browser asks for neither gets. */
export const defaultLocale: Locale = "fa";

/** Writing direction per locale. Drives `<html dir>` and Radix's DirectionProvider. */
export const localeDirection: Record<Locale, "ltr" | "rtl"> = {
  en: "ltr",
  fa: "rtl",
};

/** What the locale switcher shows. Each name is written in its own language. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  fa: "فارسی",
};

/** The short form the header's switch shows, written in its own language. */
export const localeShortNames: Record<Locale, string> = {
  en: "EN",
  fa: "فا",
};

/**
 * A single-locale fork should not ship a switcher. Set this false there rather
 * than deleting the component.
 */
export const showLocaleSwitcher = true;

/**
 * The calendar each locale implies, and the timezone dates are formatted in.
 *
 * A calendar day is a label, so it has to be resolved somewhere fixed: format
 * the same instant in the server's zone and it renders as two different days
 * depending on who asks. next-intl warns about exactly this, and the warning
 * was live in this repo for a while.
 *
 * A fork changes `defaultTimeZone` to wherever its operators are, or wires it
 * to a per-user preference once accounts carry one.
 */
export const defaultTimeZone = "UTC";

/** Where the chosen locale is persisted. Read on the server, written by the switcher. */
export const LOCALE_COOKIE = "locale";

export function isLocale(value: string | undefined): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

/**
 * The language the panel is drawn in: the operator's choice, else the first of
 * the browser's languages the panel has, else the default. The data route asks
 * the server in the same one, so a menu the server words matches the page.
 */
export function panelLocale(chosen: string | undefined, accepted: string | null): Locale {
  if (isLocale(chosen)) return chosen;
  const preferred = (accepted ?? "")
    .split(",")
    .map((part) => part.split(";")[0]?.trim().split("-")[0]?.toLowerCase())
    .find((tag) => isLocale(tag));
  return isLocale(preferred) ? preferred : defaultLocale;
}

/**
 * Top-level message namespaces that reach the browser only on the routes that
 * read them.
 *
 * Every other namespace is handed to the client once, by the root layout, and
 * rides in every HTML and RSC response. `screens` is three quarters of the
 * catalogue (107 of 145 KB gzipped in English) and each route reads one or two
 * of its sixty entries, so a page passes its own through `<RouteMessages>` and
 * `scripts/check-route-messages.mjs` holds each page to the ones it uses.
 */
export const routeScopedNamespaces = ["screens"] as const;
