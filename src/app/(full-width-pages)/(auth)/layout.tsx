import GridBackdrop from "@/components/common/GridBackdrop";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";

import { ThemeProvider } from "@/context/ThemeProvider";
import BrandLogo from "@/components/common/BrandLogo";
import { MainContent } from "@/components/common/MainContent";
import { loadBranding } from "@/lib/branding/load";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import React from "react";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { remote } = await loadBranding();
  const t = await getTranslations("auth");
  // The installation's own line where it has one; otherwise the panel's, in
  // the operator's language rather than the bundled English fallback.
  const tagline = remote.tagline ?? t("brand-tagline");
  return (
    <div className="bg-surface z-raised relative p-6 sm:p-0">
      <ThemeProvider>
        <div className="relative flex h-screen w-full flex-col justify-center sm:p-0 lg:flex-row">
          {/* The form is the page's one `<main>`; the brand half beside
              it and the theme toggle are an `<aside>`, so nothing on these two
              routes sits outside a landmark. */}
          <MainContent className="flex w-full flex-1 flex-col lg:w-1/2">{children}</MainContent>
          <aside className="lg:h-full lg:w-1/2">
            <div className="bg-primary-strong dark:bg-surface-raised relative isolate hidden h-full w-full items-center lg:grid">
              {/* The grid in the brand panel's own ink. `isolate` above
                  makes the panel a stacking context, or `z-below` would put
                  the grid under the panel's own background. */}
              <GridBackdrop className="text-on-primary dark:text-foreground" />
              <div className="z-raised relative flex items-center justify-center">
                <div className="flex max-w-xs flex-col items-center">
                  {/* Its ring is the panel's ink on the brand, not the
                      panel's ring colour: `--color-ring` is the brand, and a
                      brand ring on a brand panel is the one that disappears
                     . */}
                  <Link
                    href="/"
                    className="rounded-control focus-visible:outline-on-primary dark:focus-visible:outline-ring mb-4 block focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    {/* Not preloaded: this half is `hidden` below `lg`, and a
                        phone should not download a mark it never draws. */}
                    <BrandLogo size={56} priority={false} wordmarkClassName="text-2xl text-white" />
                  </Link>
                  <p className="dark:text-foreground-subtle text-center text-white/80">{tagline}</p>
                </div>
              </div>
            </div>
            {/*
            The panel's one theme toggle, not a second one.

            `ThemeTogglerTwo` was a 56px primary-filled circle holding two
            hand-copied sun/moon paths and **no accessible name at all** — axe
            reported `button-name`, critical, on every combination of `/signin`. `ThemeToggleButton` is the same control, already named
            from `messages/*.json` and already drawing lucide's `Sun` and
            `Moon`, so the fix and the de-duplication are the same edit.

            It also retires a `bg-primary` filled with white text: axe measured
            that pair at 2.87:1 in dark elsewhere on this branch, and a button
            whose only content is an icon is a contrast failure no rule reports.
          */}
            <div className="z-chrome fixed end-6 bottom-6 hidden sm:block">
              <ThemeToggleButton />
            </div>
          </aside>
        </div>
      </ThemeProvider>
    </div>
  );
}
