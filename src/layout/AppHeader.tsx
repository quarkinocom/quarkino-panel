"use client";

import { ArrowLeft, ChevronRight, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import Link from "next/link";

import LocaleSwitcher from "@/components/common/LocaleSwitcher";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import UserDropdown, { type Presence } from "@/components/header/UserDropdown";
import { Button } from "@/components/ui/button";
import { useCommandPalette } from "@/components/ui/command-palette";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HelpPanel } from "@/components/ui/help-panel";
import { Kbd } from "@/components/ui/kbd";
import { NotificationCentre, type NotificationSource } from "@/components/ui/notification-centre";
import { TourAnchor } from "@/components/ui/tour";
import { navSections } from "@/config/navigation";
import { SHELL_ANCHORS } from "@/content/help/shell";
import { useChord } from "@/hooks/useChord";
import { useFocusClearance } from "@/hooks/useFocusClearance";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { useShellTitle } from "@/hooks/useShellTitle";
import {
  useNavigation,
  useNavigationState,
  useNavPlace,
} from "@/lib/navigation/NavigationProvider";
import type { NavPlace } from "@/lib/navigation/place";
import { navLabel, navSectionTitle } from "@/lib/navigation/registry";

import { NavGlyph, NavLink } from "./nav-parts";
import { ShellIdentity } from "./ShellIdentity";

/**
 * The bar over the page.
 *
 * From `lg` up: where the page is, the search, and what an operator reaches for
 * from anywhere. Below it: whose panel this is — or, on a page under one of the
 * menu's own, the way back — with the search and the account at the end. The
 * rest of the phone's chrome is `BottomNav`.
 *
 * `notifications` is a prop rather than something built here, because whether a
 * bell exists at all is a property of the backend.
 */
export default function AppHeader({
  notifications,
  presence,
}: {
  notifications?: NotificationSource;
  /** Whether colleagues find this operator here, and the header's own switch for it. */
  presence?: Presence & { control: React.ReactNode };
}) {
  const place = useNavPlace(useNavigation(navSections));
  // Everything that must stay clear of this bar reads its height.
  const publishHeight = usePublishedHeight("--header-height");
  // And a control focused under it — or under the bottom bar — is moved clear.
  useFocusClearance();

  return (
    // `z-chrome`, where `window-manager`'s table puts it: under every window.
    <header
      ref={publishHeight}
      data-app-header=""
      className="z-chrome border-border bg-surface max-lg:bg-background sticky top-0 flex h-16 items-center gap-1 px-4 lg:gap-4 lg:border-b lg:px-6 print:hidden"
    >
      <div className="flex min-w-0 flex-1 items-center lg:hidden">
        {place && !place.exact ? <BackLink place={place} /> : <ShellIdentity className="-ms-2" />}
      </div>
      <div className="min-w-0 max-xl:max-w-48 max-xl:shrink-0 max-lg:hidden xl:flex-1">
        {place && <Location place={place} />}
      </div>

      <PaletteTrigger />

      <div className="flex shrink-0 items-center justify-end gap-1 xl:flex-1">
        <CreateMenu />
        <div className="contents max-lg:hidden">
          <LocaleSwitcher />
          <ThemeToggleButton />
        </div>
        <HelpPanel />
        <NotificationCentre source={notifications} className="max-lg:hidden" />
        {presence && <div className="contents max-lg:hidden">{presence.control}</div>}
        <UserDropdown presence={presence} />
      </div>
    </header>
  );
}

/**
 * Where the page is in the menu. Not the page's own trail, which knows the
 * record it is showing: this one stops at the menu's entry, and on a page under
 * that entry it is the way back up to it.
 */
function Location({ place }: { place: NavPlace }) {
  const t = useTranslations("nav");
  const label = navLabel(place.entry, t);
  return (
    <nav aria-label={t("location")}>
      <ol className="text-theme-sm flex min-w-0 items-center gap-2">
        {/* Dropped first: between `lg` and `xl` the row has room for one word. */}
        <li className="text-foreground-subtle max-w-40 shrink-0 truncate max-xl:sr-only">
          {navSectionTitle(place.section, t)}
        </li>
        <li className="text-foreground flex min-w-0 items-center gap-2 font-semibold">
          <ChevronRight
            aria-hidden="true"
            className="text-foreground-subtle size-4 shrink-0 max-xl:hidden rtl:rotate-180"
          />
          {place.exact ? (
            <span className="truncate">{label}</span>
          ) : (
            <Link
              href={place.entry.path!}
              className="focus-visible:outline-ring rounded-mark truncate hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {label}
            </Link>
          )}
        </li>
      </ol>
    </nav>
  );
}

/** The phone's way up from a page the menu does not list. */
function BackLink({ place }: { place: NavPlace }) {
  const t = useTranslations("nav");
  const page = navLabel(place.entry, t);
  // The page's own title, when it lends one: the arrow alone is the way back,
  // and the bar names the page it is on, as the design draws it.
  const title = useShellTitle();
  // While the bar carries the title, the page's own heading may step back
  // from the eye on a phone (`max-lg:[[data-shell-title]_&]:sr-only`).
  React.useEffect(() => {
    if (!title) return;
    document.documentElement.dataset.shellTitle = "";
    return () => {
      delete document.documentElement.dataset.shellTitle;
    };
  }, [title]);
  if (title) {
    return (
      <div className="-ms-2 flex min-w-0 items-center gap-1">
        <Link
          href={place.entry.path!}
          aria-label={t("back", { entry: page })}
          className="text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-control flex size-11 shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
          <ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
        </Link>
        {/* The page's `h1` is the heading; this is the same words, for the eye. */}
        <span aria-hidden="true" className="text-foreground truncate font-semibold">
          {title}
        </span>
      </div>
    );
  }
  return (
    <Link
      href={place.entry.path!}
      aria-label={t("back", { entry: page })}
      className="text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-control -ms-2 flex min-h-11 min-w-0 items-center gap-2 px-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
    >
      <ArrowLeft aria-hidden="true" className="size-5 shrink-0 rtl:rotate-180" />
      <span className="truncate">{page}</span>
    </Link>
  );
}

/**
 * The palette's trigger, not a search box: a button says what it does and is
 * the way in on a device with no keyboard.
 *
 * One of the two is drawn at any width, and the tour points at whichever it is.
 */
function PaletteTrigger() {
  const t = useTranslations("appheader");
  const tPalette = useTranslations("palette");
  // Null where nothing mounted the provider: the buttons still draw.
  const palette = useCommandPalette();
  /** The chord, drawn for the platform it is on. */
  const shortcut = useChord("Mod+K");

  return (
    <>
      <TourAnchor id={SHELL_ANCHORS.palette}>
        <button
          type="button"
          onClick={() => palette?.open()}
          // Both, and not `shortcut.keyshortcuts`: the palette answers to
          // either on every platform. The printed one is the one to reach for.
          aria-keyshortcuts="Control+K Meta+K"
          className="border-border bg-surface-raised text-foreground-muted hover:border-border-strong focus-visible:outline-ring rounded-control text-theme-sm flex h-10 w-full max-w-110 min-w-0 shrink items-center gap-3 border px-4 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 max-lg:hidden"
        >
          <Search aria-hidden="true" className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t("search-or-type-command")}</span>
          {/* Hidden because the button already announces it, and drawn only
              where the row has room for it. */}
          <Kbd aria-hidden="true" size="sm" className="shrink-0 max-xl:hidden">
            {shortcut.printed}
          </Kbd>
        </button>
      </TourAnchor>
      <TourAnchor id={SHELL_ANCHORS.palette}>
        <button
          type="button"
          onClick={() => palette?.open()}
          aria-label={tPalette("open")}
          className="text-foreground-muted hover:bg-surface-raised focus-visible:outline-ring rounded-control flex size-11 shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
        >
          <Search aria-hidden="true" className="size-5" />
        </button>
      </TourAnchor>
    </>
  );
}

/** What the server says this operator may create. Nothing, and no button. */
function CreateMenu() {
  const t = useTranslations("nav");
  const { quickCreate } = useNavigationState();
  if (quickCreate.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" className="me-1 h-10 max-lg:hidden">
          <Plus aria-hidden="true" className="size-4" />
          {t("create")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        {quickCreate.map((entry) => (
          <DropdownMenuItem key={entry.key} asChild>
            <NavLink href={entry.path!}>
              <NavGlyph>{entry.icon}</NavGlyph>
              {navLabel(entry, t)}
            </NavLink>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
