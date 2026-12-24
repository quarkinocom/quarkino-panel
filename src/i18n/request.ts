import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { LOCALE_COOKIE, defaultTimeZone, panelLocale } from "./config";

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
  const locale = panelLocale(
    (await cookies()).get(LOCALE_COOKIE)?.value,
    (await headers()).get("accept-language"),
  );
  return { locale, timeZone: defaultTimeZone, messages: await load(locale) };
});

async function load(locale: string) {
  return (await import(`../../messages/${locale}.json`)).default;
}
