"use client";

import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SearchInput } from "@/components/ui/search-input";
import { navSections } from "@/config/navigation";
import { cn } from "@/lib/cn";
import { useNavigation, useNavPlace } from "@/lib/navigation/NavigationProvider";
import { sectionBadge, type NavPlace } from "@/lib/navigation/place";
import {
  navLabel,
  navLeaves,
  navSectionTitle,
  type NavEntry,
  type NavSection,
} from "@/lib/navigation/registry";

import { NavCount, NavGlyph, NavRow, NavStatus } from "./nav-parts";

/** A destination as a tile, for the few a thumb should find without reading. */
export function NavTile({ entry, onFollow }: { entry: NavEntry; onFollow: () => void }) {
  const t = useTranslations("nav");
  return (
    <Link
      href={entry.path!}
      onClick={onFollow}
      className="bg-surface-raised text-foreground text-theme-sm rounded-panel focus-visible:outline-ring flex h-full flex-col items-center gap-2 px-2 py-3 text-center font-medium focus-visible:outline-2 focus-visible:-outline-offset-2"
    >
      <span className="bg-primary-subtle text-primary-strong rounded-control relative flex size-10 items-center justify-center">
        <NavGlyph>{entry.icon}</NavGlyph>
        <NavCount count={entry.badge} appearance="alert" />
      </span>
      <span className="line-clamp-2">{navLabel(entry, t)}</span>
    </Link>
  );
}

/**
 * The whole tree on a phone: what is pinned as tiles, then each section folded,
 * under a box that finds a row by its name.
 */
export function MenuSheet({ onFollow }: { onFollow: () => void }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const sections = useNavigation(navSections);
  const place = useNavPlace(sections);
  const [term, setTerm] = React.useState("");

  const wanted = term.trim().toLocaleLowerCase(locale);
  const found = wanted
    ? navLeaves(sections).filter((entry) =>
        navLabel(entry, t).toLocaleLowerCase(locale).includes(wanted),
      )
    : [];

  return (
    <div className="flex flex-col gap-3">
      <SearchInput value={term} onValueChange={setTerm} aria-label={t("search")} />
      <NavStatus />
      {wanted ? (
        found.length > 0 ? (
          <Rows entries={found} place={place} onFollow={onFollow} />
        ) : (
          <p role="status" className="text-theme-sm text-foreground-muted py-6 text-center">
            {t("search-empty", { term: term.trim() })}
          </p>
        )
      ) : (
        sections.map((section) =>
          section.pinned ? (
            <section key={section.key}>
              <h3 className="text-foreground-subtle py-2 text-xs font-semibold">
                {navSectionTitle(section, t)}
              </h3>
              <ul className="grid grid-cols-3 gap-2.5">
                {navLeaves([section]).map((entry) => (
                  <li key={entry.key}>
                    <NavTile entry={entry} onFollow={onFollow} />
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <FoldedSection key={section.key} section={section} place={place} onFollow={onFollow} />
          ),
        )
      )}
    </div>
  );
}

function FoldedSection({
  section,
  place,
  onFollow,
}: {
  section: NavSection;
  place: NavPlace | null;
  onFollow: () => void;
}) {
  const t = useTranslations("nav");
  const leaves = navLeaves([section]);
  const [open, setOpen] = React.useState(place?.section.key === section.key);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-border rounded-panel border">
      <h3>
        <CollapsibleTrigger className="flex w-full items-center gap-3 p-3 text-start">
          <NavGlyph className="bg-surface-raised text-foreground-muted rounded-control size-9 items-center justify-center">
            {section.icon ?? leaves[0]?.icon}
          </NavGlyph>
          <span className="min-w-0 flex-1">
            <span className="text-theme-sm text-foreground block truncate font-semibold">
              {navSectionTitle(section, t)}
            </span>
            <span className="text-foreground-subtle block text-xs">
              {t("sections", { count: leaves.length })}
            </span>
          </span>
          <NavCount count={sectionBadge(section)} />
          {/* Turned by this section's own state: `DisclosureMarker` reads the
              nearest open thing above it, and here that is the sheet. */}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "text-foreground-subtle size-4 shrink-0 transition-transform",
              open && "rotate-180",
            )}
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent>
        <div className="border-border border-t p-2">
          <Rows entries={leaves} place={place} onFollow={onFollow} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Rows({
  entries,
  place,
  onFollow,
}: {
  entries: NavEntry[];
  place: NavPlace | null;
  onFollow: () => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => (
        <li key={entry.key}>
          <NavRow entry={entry} place={place} onFollow={onFollow} />
        </li>
      ))}
    </ul>
  );
}
