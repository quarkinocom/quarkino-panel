"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { Sheet, SheetBody, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { navSections, primaryNav, primaryNavPaths } from "@/config/navigation";
import {
  navLabel,
  navLeaves,
  navSectionTitle,
  primaryDestinations,
  type NavEntry,
} from "@/lib/navigation/registry";
import { useNavigation } from "@/lib/navigation/NavigationProvider";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/cn";
import { TourAnchor } from "@/components/ui/tour";
import { SHELL_ANCHORS } from "@/content/help/shell";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";

/**
 * The mobile shell's navigation. Below `lg` only.
 *
 * A bar rather than a drawer, because the destinations an operator reaches for
 * constantly should be one thumb-reach away rather than behind a hamburger.
 * Four of them, plus More — `responsive` is explicit that seven items is a
 * menu somebody moved to the bottom.
 *
 * Both this and the desktop sidebar read `src/config/navigation`. That is the
 * point of the registry: a fork adds a destination once.
 *
 * Two things that do not happen by accident and are therefore deliberate here:
 *
 * - **Safe area.** `pb-[env(safe-area-inset-bottom)]` keeps the row above the
 *   home indicator on a notched phone. Without it the last few pixels of every
 *   target sit under hardware, and the bar is exactly where a thumb goes.
 * - **Target size.** Each item is at least 44×44 with 8px between, which is
 *   the floor `responsive` sets and the reason the labels are small rather
 *   than the targets.
 *
 * Order follows reading direction on its own — a flex row in an RTL document
 * lays out right to left, so More lands under the thumb in both directions.
 */
export default function BottomNav() {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common.actions");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);
  // The same tree the sidebar draws. Two hardcoded arrays drift within a week,
  // and the one that drifts is always the one fewer people look at.
  const sections = useNavigation(navSections);

  /**
   * The four fixed slots, resolved against the tree that is actually being
   * drawn.
   *
   * It used to be `primaryNavItems`, resolved against the *manifest* at import
   * time and then filtered by the drawn tree. Right for membership — a
   * destination the session may not reach, or one the operator has hidden, was
   * otherwise still sitting in the bar, found by hiding one and watching it
   * stay — and wrong for everything else: for a fork whose navigation comes
   * from `GET /admin/navigation/` the two sets share nothing, the filter
   * emptied the bar, and what was left was the More button alone.
   *
   * `primaryDestinations` takes the declaration and falls back to the first
   * four destinations of the tree, which the operator's own pins have already
   * reordered. The icon comes from the tree with it, which is what lets a
   * server-driven fork draw one at all now that the base has a
   * name-to-component seam.
   */
  const reachable = React.useMemo(() => primaryDestinations(sections, primaryNavPaths), [sections]);

  /**
   * The bar's own word for a destination, where the fork declared one.
   *
   * `bar.profile` is "Profile" where the sidebar says "User profile", and that
   * is the argument `config/navigation.tsx` makes: a fifth of a 375px bar is
   * not a sidebar row. A destination that arrived from the fallback has no
   * short word and takes `navLabel` — the same function the sheet below uses,
   * which is what this file was *not* doing before: it read `item.labelKey`
   * directly, so a server `label`, which is a localised sentence, would have
   * been looked up as a message key and rendered nothing.
   */
  const barLabel = (entry: NavEntry) => {
    const declared = primaryNav.find((slot) => slot.path === entry.path);
    return declared ? t(declared.labelKey) : navLabel(entry, t);
  };

  const isActive = (path: string) => pathname === path;
  // The page's `scroll-padding-bottom` reads this, so a focused control is
  // never left behind the bar. Zero at `lg`, where the bar is hidden.
  const publishHeight = usePublishedHeight("--bottom-nav-height");

  return (
    <nav
      ref={publishHeight}
      data-bottom-nav=""
      aria-label={t("menu")}
      className={cn(
        "z-chrome border-border bg-surface fixed inset-x-0 bottom-0 border-t lg:hidden print:hidden",
        "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      {/* The same anchor the sidebar carries: below `lg` this *is* the
          navigation tree, and the tour points at whichever of the two is on
          screen. */}
      <TourAnchor id={SHELL_ANCHORS.navigation}>
        <ul className="flex items-stretch justify-around gap-2 px-2">
          {reachable.map((item) => (
            <li key={item.key} className="flex-1">
              <Link
                href={item.path!}
                aria-current={isActive(item.path!) ? "page" : undefined}
                className={cn(
                  "rounded-control flex min-h-11 flex-col items-center justify-center gap-1 px-1 py-2",
                  "text-theme-xs font-medium transition-colors",
                  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                  isActive(item.path!) ? "text-primary-strong" : "text-foreground-subtle",
                )}
              >
                <span aria-hidden="true" className="[&_svg]:h-5 [&_svg]:w-5">
                  {item.icon}
                </span>
                <span className="line-clamp-1">{barLabel(item)}</span>
              </Link>
            </li>
          ))}

          <li className="flex-1">
            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
              <SheetTrigger
                className={cn(
                  "rounded-control flex min-h-11 w-full flex-col items-center justify-center gap-1 px-1 py-2",
                  "text-theme-xs text-foreground-subtle font-medium transition-colors",
                  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                )}
              >
                <span aria-hidden="true" className="[&_svg]:h-5 [&_svg]:w-5">
                  <Ellipsis />
                </span>
                <span className="line-clamp-1">{t("more")}</span>
              </SheetTrigger>

              <SheetContent
                side="bottom"
                title={t("more")}
                closeLabel={tCommon("close")}
                className="pb-[env(safe-area-inset-bottom)]"
              >
                <SheetBody scroll className="px-2 pt-3 pb-4">
                  {sections.map((section) => (
                    <div key={section.key} className="mb-2">
                      <h3 className="text-theme-xs text-foreground-subtle eyebrow px-3 py-2 font-semibold">
                        {navSectionTitle(section, t)}
                      </h3>
                      <ul>
                        {navLeaves([section])
                          .filter((leaf) => leaf.path)
                          .map((leaf) => (
                            <li key={leaf.key}>
                              <Link
                                href={leaf.path!}
                                onClick={() => setMoreOpen(false)}
                                aria-current={isActive(leaf.path!) ? "page" : undefined}
                                className={cn(
                                  // 44px minimum, and the gap between rows is the
                                  // 8px `responsive` asks for between targets.
                                  "text-theme-sm rounded-control flex min-h-11 items-center px-3 py-2.5",
                                  "focus-visible:outline-ring transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                                  isActive(leaf.path!)
                                    ? "bg-primary-subtle text-primary-strong font-medium"
                                    : "text-foreground-muted hover:bg-surface-raised",
                                )}
                              >
                                {navLabel(leaf, t)}
                              </Link>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </SheetBody>
              </SheetContent>
            </Sheet>
          </li>
        </ul>
      </TourAnchor>
    </nav>
  );
}
