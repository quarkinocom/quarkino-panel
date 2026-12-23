"use client";

import { PanelLeft, Pin, PinOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DisclosureMarker } from "@/components/ui/disclosure-parts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { physicalSide } from "@/components/ui/logical-side";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TourAnchor } from "@/components/ui/tour";
import { navSections } from "@/config/navigation";
import { SHELL_ANCHORS } from "@/content/help/shell";
import { SIDEBAR_ID, useSidebar } from "@/context/SidebarProvider";
import { localeDirection, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import {
  useNavigation,
  useNavigationState,
  useNavPlace,
} from "@/lib/navigation/NavigationProvider";
import { sectionBadge, type NavPlace } from "@/lib/navigation/place";
import {
  navLabel,
  navLeaves,
  navSectionTitle,
  type NavEntry,
  type NavSection,
} from "@/lib/navigation/registry";

import { NavCount, NavGlyph, NavRow, NavStatus, currentFor, NavLink } from "./nav-parts";
import { ShellIdentity } from "./ShellIdentity";

/**
 * The navigation from `lg` up: the whole tree, or a rail of its sections.
 *
 * It stays put and scrolls on its own, so a long menu never makes the page
 * taller. Below `lg` it is not drawn at all — the bottom bar is the navigation
 * there, over the same tree.
 */
export default function AppSidebar() {
  const t = useTranslations("nav");
  const { isExpanded, toggleSidebar } = useSidebar();
  const sections = useNavigation(navSections);
  const place = useNavPlace(sections);

  return (
    <aside
      id={SIDEBAR_ID}
      className={cn(
        "z-chrome border-border bg-sidebar text-foreground fixed inset-y-0 start-0 flex flex-col border-e transition-all duration-200 max-lg:hidden print:hidden",
        isExpanded ? "w-(--sidebar-width)" : "w-(--sidebar-width-collapsed)",
      )}
    >
      <div className="flex h-16 shrink-0 flex-col justify-center px-2.5">
        <ShellIdentity compact={!isExpanded} />
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        <TourAnchor id={SHELL_ANCHORS.navigation}>
          <nav aria-label={t("sidebar")}>
            <NavStatus compact={!isExpanded} />
            {isExpanded ? (
              <Tree sections={sections} place={place} />
            ) : (
              <Rail sections={sections} place={place} />
            )}
          </nav>
        </TourAnchor>
      </div>

      <div className="border-border shrink-0 border-t p-2.5">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={isExpanded}
          aria-controls={SIDEBAR_ID}
          className={cn("menu-item menu-item-inactive group", !isExpanded && "justify-center")}
        >
          {/* The glyph is a panel on the left, which is where the sidebar is
              only when the page reads that way. */}
          <NavGlyph className="menu-item-icon-inactive rtl:-scale-x-100">
            <PanelLeft />
          </NavGlyph>
          <span className={isExpanded ? undefined : "sr-only"}>
            {t(isExpanded ? "collapse" : "expand")}
          </span>
        </button>
      </div>
    </aside>
  );
}

/** Every section under its own heading, each one folded or not. */
function Tree({ sections, place }: { sections: NavSection[]; place: NavPlace | null }) {
  const t = useTranslations("nav");
  // What the operator folded or opened themselves. Everything else follows the
  // page: the section it is in is open.
  const [chosen, setChosen] = React.useState<Record<string, boolean>>({});

  return sections.map((section) => {
    const title = navSectionTitle(section, t);
    const rows = (
      <ul className="flex flex-col gap-0.5">
        {navLeaves([section]).map((entry) => (
          <li key={entry.key} className="group/row relative">
            <NavRow entry={entry} place={place} />
            <PinToggle entry={entry} />
          </li>
        ))}
      </ul>
    );

    if (section.pinned) {
      return (
        <div key={section.key} className="mb-2">
          <h2 className="text-foreground-subtle flex items-center gap-1.5 px-3 py-2 text-xs font-semibold">
            <Pin aria-hidden="true" className="size-3" />
            {title}
          </h2>
          {rows}
        </div>
      );
    }

    const open = chosen[section.key] ?? place?.section.key === section.key;
    return (
      <Collapsible
        key={section.key}
        open={open}
        onOpenChange={(next) => setChosen((before) => ({ ...before, [section.key]: next }))}
      >
        <h2>
          <CollapsibleTrigger className="text-foreground-subtle hover:text-foreground rounded-item flex w-full items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-colors">
            <span className="min-w-0 truncate">{title}</span>
            {/* Folded, the section still says how much is waiting inside it.
                Open, each row says its own. */}
            {!open && <NavCount count={sectionBadge(section)} />}
            <DisclosureMarker
              axis="inline"
              className={cn("size-3.5", (open || !sectionBadge(section)) && "ms-auto")}
            />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent>{rows}</CollapsibleContent>
      </Collapsible>
    );
  });
}

/**
 * Pins an entry to the top of the tree, or takes it off.
 *
 * Shown when the row is pointed at or focused, and always on a touch screen,
 * where there is no pointing. A sibling of the link, never inside it: a button
 * in a link is two controls a screen reader announces as one.
 */
function PinToggle({ entry }: { entry: NavEntry }) {
  const t = useTranslations("nav");
  const { pin } = useNavigationState();
  if (!pin || !entry.path) return null;
  const pinned = pin.isPinned(entry.key);
  const name = navLabel(entry, t);
  return (
    <button
      type="button"
      disabled={pin.busy}
      aria-pressed={pinned}
      aria-label={t(pinned ? "unpin" : "pin", { entry: name })}
      onClick={() => pin.toggle(entry.key)}
      className="text-foreground-subtle hover:text-foreground bg-sidebar hover:bg-surface-raised focus-visible:outline-ring rounded-item absolute inset-y-0 end-1 my-auto flex size-7 items-center justify-center opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 disabled:opacity-50 pointer-coarse:opacity-100"
    >
      {pinned ? (
        <PinOff aria-hidden="true" className="size-3.5" />
      ) : (
        <Pin aria-hidden="true" className="size-3.5" />
      )}
    </button>
  );
}

/**
 * The sections as icons. A pinned entry keeps its own; a section opens beside
 * the rail; and a section of one goes straight there, because a list of one is
 * a step for nothing.
 */
function Rail({ sections, place }: { sections: NavSection[]; place: NavPlace | null }) {
  const pinned = sections.filter((section) => section.pinned);
  const rest = sections.filter((section) => !section.pinned);

  return (
    <div className="flex flex-col gap-1 pt-1">
      {pinned.length > 0 && (
        <ul className="border-border mb-1 flex flex-col gap-1 border-b pb-2">
          {navLeaves(pinned).map((entry) => (
            <li key={entry.key}>
              <RailLink entry={entry} place={place} />
            </li>
          ))}
        </ul>
      )}
      <ul className="flex flex-col gap-1">
        {rest.map((section) => {
          const leaves = navLeaves([section]);
          const only = leaves.length === 1 ? leaves[0] : undefined;
          return (
            <li key={section.key}>
              {only ? (
                <RailLink entry={only} place={place} />
              ) : (
                <RailSection section={section} leaves={leaves} place={place} />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const railItem = (active: boolean) =>
  cn("menu-item group justify-center py-3", active ? "menu-item-active" : "menu-item-inactive");

function RailLink({ entry, place }: { entry: NavEntry; place: NavPlace | null }) {
  const t = useTranslations("nav");
  const current = currentFor(place, entry);
  const label = navLabel(entry, t);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <NavLink href={entry.path!} aria-current={current} className={railItem(Boolean(current))}>
          <NavGlyph>{entry.icon}</NavGlyph>
          <span className="sr-only">{label}</span>
          <NavCount count={entry.badge} appearance="dot" />
        </NavLink>
      </TooltipTrigger>
      <TooltipContent side="inline-end">{label}</TooltipContent>
    </Tooltip>
  );
}

function RailSection({
  section,
  leaves,
  place,
}: {
  section: NavSection;
  leaves: NavEntry[];
  place: NavPlace | null;
}) {
  const t = useTranslations("nav");
  const rtl = localeDirection[useLocale() as Locale] === "rtl";
  const title = navSectionTitle(section, t);
  const here = place?.section.key === section.key;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button type="button" className={railItem(here)}>
              <NavGlyph>{section.icon ?? leaves[0]?.icon}</NavGlyph>
              <span className="sr-only">{title}</span>
              <NavCount count={sectionBadge(section)} appearance="dot" />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="inline-end">{title}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent side={physicalSide("inline-end", rtl)} align="start" className="w-72">
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        {leaves.map((entry) => {
          const current = currentFor(place, entry);
          return (
            <DropdownMenuItem key={entry.key} asChild>
              <NavLink
                href={entry.path!}
                aria-current={current}
                className={current && "bg-primary-subtle text-primary-strong"}
              >
                <NavGlyph>{entry.icon}</NavGlyph>
                <span className="min-w-0 truncate">{navLabel(entry, t)}</span>
                <NavCount count={entry.badge} />
              </NavLink>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
