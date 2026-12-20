import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { LOCALE_COOKIE, defaultLocale, defaultTimeZone, isLocale, locales } from "./config";

/**
 * Resolves the active locale per request.
 *
 * There is deliberately no locale segment in the URL. This is an authenticated
 * back office, not an indexable site: a `/fa/` prefix on every route would be
 * churn on all 19 routes and every future one, for a benefit — shareable
 * per-language URLs — that nobody here needs. The locale is a user preference,
 * so it lives in a cookie, falling back to the browser's Accept-Language.
 */
export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookieLocale)) {
    return {
      locale: cookieLocale,
      timeZone: defaultTimeZone,
      messages: await load(cookieLocale),
    };
  }

  const accepted = (await headers()).get("accept-language") ?? "";
  const preferred = accepted
    .split(",")
    .map((part) => part.split(";")[0]?.trim().split("-")[0])
    .find((tag) => locales.includes(tag as never));

  const locale = isLocale(preferred) ? preferred : defaultLocale;
  return { locale, timeZone: defaultTimeZone, messages: await load(locale) };
});

async function load(locale: string) {
  return (await import(`../../messages/${locale}.json`)).default;
}
