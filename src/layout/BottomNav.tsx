"use client";

import { Menu, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { NotificationCentre, type NotificationSource } from "@/components/ui/notification-centre";
import { Sheet, SheetBody, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { TourAnchor } from "@/components/ui/tour";
import { navSections, primaryNav, primaryNavPaths } from "@/config/navigation";
import { SHELL_ANCHORS } from "@/content/help/shell";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { cn } from "@/lib/cn";
import {
  useNavigation,
  useNavigationState,
  useNavPlace,
} from "@/lib/navigation/NavigationProvider";
import { navLabel, primaryDestinations, type NavEntry } from "@/lib/navigation/registry";

import { MenuSheet, NavTile } from "./MenuSheet";
import { NavCount, NavGlyph, currentFor } from "./nav-parts";

const tabClass =
  "group rounded-control flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2";

/**
 * The phone's navigation. Below `lg` only.
 *
 * Two destinations, what can be created, the inbox, and the whole menu: five
 * slots, because a bar with seven is a menu somebody moved to the bottom. The
 * destinations come from the tree the sidebar draws, so what the operator
 * pinned is what their thumb reaches.
 *
 * **Only on the menu's own pages.** A page under one of them has a way back at
 * its head and its own actions at its foot, and this bar would sit on them.
 *
 * It keeps its row above the home indicator with the safe-area inset, and its
 * order follows the reading direction on its own.
 */
export default function BottomNav({ notifications }: { notifications?: NotificationSource }) {
  const place = useNavPlace(useNavigation(navSections));
  if (place && !place.exact) return null;
  return <Bar notifications={notifications} />;
}

function Bar({ notifications }: { notifications?: NotificationSource }) {
  const t = useTranslations("nav");
  const tAlerts = useTranslations("notifications");
  const sections = useNavigation(navSections);
  const place = useNavPlace(sections);
  const destinations = primaryDestinations(sections, primaryNavPaths, 2);
  // The page's `scroll-padding-bottom` reads this, so a focused control is
  // never left behind the bar. Zero at `lg`, where the bar is hidden.
  const publishHeight = usePublishedHeight("--bottom-nav-height");

  /** The bar's own short word where the panel declared one. */
  const barLabel = (entry: NavEntry) => {
    const declared = primaryNav.find((slot) => slot.path === entry.path);
    return declared ? t(declared.labelKey) : navLabel(entry, t);
  };

  return (
    <nav
      ref={publishHeight}
      data-bottom-nav=""
      aria-label={t("sidebar")}
      className="z-chrome border-border bg-surface fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      {/* The same anchor the sidebar carries: below `lg` this is the
          navigation, and the tour points at whichever is on screen. */}
      <TourAnchor id={SHELL_ANCHORS.navigation}>
        <ul className="flex items-center gap-2 px-2 py-1">
          {destinations.map((entry) => {
            const current = currentFor(place, entry);
            return (
              <li key={entry.key} className="min-w-0 flex-1">
                <Link
                  href={entry.path!}
                  aria-current={current}
                  className={cn(
                    tabClass,
                    current ? "text-primary-strong" : "text-foreground-subtle",
                  )}
                >
                  <span
                    className={cn("rounded-chip flex px-4 py-1", current && "bg-primary-subtle")}
                  >
                    <span className="relative flex">
                      <NavGlyph>{entry.icon}</NavGlyph>
                      <NavCount count={entry.badge} appearance="alert" />
                    </span>
                  </span>
                  <span className="line-clamp-1">{barLabel(entry)}</span>
                </Link>
              </li>
            );
          })}
          <CreateTab />
          {notifications && (
            <li className="min-w-0 flex-1">
              <NotificationCentre
                source={notifications}
                caption={tAlerts("title")}
                className={cn(tabClass, "text-foreground-subtle h-auto")}
              />
            </li>
          )}
          <li className="min-w-0 flex-1">
            <MenuTab />
          </li>
        </ul>
      </TourAnchor>
    </nav>
  );
}

/** What this operator may create, as a sheet of tiles. Nothing, and no button. */
function CreateTab() {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common.actions");
  const { quickCreate } = useNavigationState();
  const [open, setOpen] = React.useState(false);
  if (quickCreate.length === 0) return null;

  return (
    <li className="shrink-0">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label={t("create")}
          className="bg-primary text-on-primary hover:bg-primary-hover rounded-surface focus-visible:outline-ring shadow-theme-md flex size-14 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Plus aria-hidden="true" className="size-6" />
        </SheetTrigger>
        <SheetContent side="bottom" title={t("create")} closeLabel={tCommon("close")}>
          <SheetBody scroll className="px-4 pt-3 pb-6">
            <ul className="grid grid-cols-3 gap-2.5">
              {quickCreate.map((entry) => (
                <li key={entry.key}>
                  <NavTile entry={entry} onFollow={() => setOpen(false)} />
                </li>
              ))}
            </ul>
            <p className="text-foreground-subtle pt-4 text-center text-xs">{t("create-hint")}</p>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </li>
  );
}

function MenuTab() {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common.actions");
  const [open, setOpen] = React.useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger data-shell-menu="" className={cn(tabClass, "text-foreground-subtle")}>
        <NavGlyph className="px-4 py-1">
          <Menu />
        </NavGlyph>
        <span>{t("menu")}</span>
      </SheetTrigger>
      <SheetContent side="bottom" title={t("menu")} closeLabel={tCommon("close")}>
        <SheetBody scroll className="px-4 pt-3 pb-6">
          <MenuSheet onFollow={() => setOpen(false)} />
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
