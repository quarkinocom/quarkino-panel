"use server";

import { cookies } from "next/headers";

import { LOCALE_COOKIE, type Locale, isLocale } from "./config";

/**
 * Persists the chosen locale.
 *
 * A server action rather than a client cookie write, so the very next render is
 * already in the new locale — no flash of the previous language, and no second
 * source of truth for what the locale is.
 */
export async function setLocale(locale: Locale) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
