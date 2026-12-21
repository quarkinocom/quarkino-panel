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
