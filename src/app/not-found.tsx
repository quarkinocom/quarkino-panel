import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import React from "react";

import GridBackdrop from "@/components/common/GridBackdrop";
import { MainContent } from "@/components/common/MainContent";
import { NotFoundArt } from "@/components/common/NotFoundArt";
import { Button } from "@/components/ui/button";
import { loadBranding } from "@/lib/branding/load";

/**
 * What every address that matched nothing gets.
 *
 * **There used to be two of these**, and this was the one nobody fixed. The
 * other was `/error-404` — a *route*, listed in the showcase navigation under
 * Pages, reachable by name, and swept by `e2e/a11y.spec.ts` because it had an
 * address. `ae7e6af` corrected that one: sixteen raw colour utilities off the
 * token tier, `alt="404"` announced twice for one image painted in one theme,
 * three arbitrary pixel caps for a line of prose, and a link wearing the
 * outline-button class string by hand with **no `focus-visible` rule at all**.
 *
 * This file carried every one of them, and it is the file a fork's users
 * actually hit. The route was a specimen; this is the page.
 *
 * The copy is gone rather than shared. Sharing it would have left a public
 * `/error-404` URL in both forks whose only remaining job was to give the
 * accessibility sweep an address to visit — and measured rather than assumed,
 * the sweep does not need one: Playwright requesting `/this-matches-nothing`
 * gets a 404, stays on that pathname, and renders this file. So `AppRoute`
 * carries a probe address for a route that has none of its own, the exclusion
 * that used to excuse this file is gone, and a fork stops shipping a demo of
 * its own error page.
 *
 * The excuse is worth keeping as a lesson: it read *"its component tree is
 * `error-404/page.tsx`'s — the two differ only in a `generateMetadata` export"*,
 * which was true when it was written and stopped being true the moment one of
 * the two was fixed. **A suppression carries a written reason and nothing
 * checks that the reason is still true.**
 */
/**
 * The tab says what happened. It read the bare default — the brand and
 * nothing else — so a tab left open on a dead link looked like the dashboard
 * (WCAG 2.4.2). The root layout's template appends the brand.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("not-found") };
}

export default async function NotFound() {
  const { brand } = await loadBranding();
  const t = await getTranslations("not-found");

  return (
    <MainContent className="z-raised relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-6">
      <GridBackdrop className="text-foreground" />
      <div className="mx-auto w-full max-w-prose text-center">
        <h1 className="text-title-md xl:text-title-2xl text-foreground mb-8 font-bold">
          {t("error")}
        </h1>

        {/* Decoration beside its own caption: the fact is already in the
            heading above and the sentence below, so it announces nothing.
            `text-primary` colours a drawing through currentColor, not words,
            so the bar is 1.4.11's 3:1 rather than 1.4.3's 4.5:1.
            design-system-escape: a graphic drawn in currentColor, not text */}
        <NotFoundArt className="text-primary dark:text-primary-strong mx-auto block h-auto max-w-full" />

        <p className="text-foreground-muted mt-10 mb-6 text-base sm:text-lg">
          {t("we-can-t-seem-to-find")}
        </p>

        <Button asChild variant="outline">
          <Link href="/">{t("back-to-home-page")}</Link>
        </Button>
      </div>
      <p className="text-foreground-subtle absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-sm">
        &copy; {new Date().getFullYear()} - {brand.copyrightHolder}
      </p>
    </MainContent>
  );
}
