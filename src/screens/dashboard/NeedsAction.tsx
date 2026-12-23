"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { ICON_HALO } from "@/components/ui/icon-halo";
import { Item } from "@/components/ui/item";
import { NumberValue } from "@/components/ui/number-value";
import { navSections } from "@/config/navigation";
import { cn } from "@/lib/cn";
import { useNavigation } from "@/lib/navigation/NavigationProvider";
import { navLabel, type NavEntry } from "@/lib/navigation/registry";

/**
 * The pages with something waiting, from the counts the menu already carries.
 *
 * The same numbers as the menu's and from the same answer, so the two cannot
 * disagree.
 */
export function NeedsAction() {
  const t = useTranslations("screens.dashboard");
  const tNav = useTranslations("nav");
  const sections = useNavigation(navSections);

  // A pinned page is in the menu twice, and here once.
  const waiting = new Map<string, NavEntry & { path: string; badge: number }>();
  for (const { path, badge, ...entry } of sections.flatMap(({ items }) => items)) {
    if (path && badge) waiting.set(path, { ...entry, path, badge });
  }
  if (waiting.size === 0) return null;

  return (
    <section aria-label={t("needs-action")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Heading className="text-theme-sm text-foreground font-semibold">
          {t("needs-action")}
        </Heading>
        <p className="text-theme-xs text-foreground-subtle">{t("needs-action-source")}</p>
      </div>
      {/* On a phone the tiles are one row that scrolls sideways inside
          itself, so the page never does; from `sm` up they are a grid. */}
      <ul className="-m-1 flex snap-x gap-3 overflow-x-auto p-1 sm:m-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:p-0 lg:grid-cols-6">
        {[...waiting.values()].map((entry) => (
          <li key={entry.path} className="w-36 shrink-0 snap-start sm:w-auto">
            <Item
              variant="outline"
              interactive
              asChild
              className="rounded-surface h-full flex-col items-stretch gap-2 p-3"
            >
              <Link href={entry.path}>
                {/* The glyph at the start and the count at the end, as on the
                    board: the number is what the eye looks for. */}
                <span className="flex items-start justify-between gap-2">
                  {entry.icon && (
                    <span
                      aria-hidden="true"
                      className={cn(ICON_HALO, "bg-primary-subtle text-primary-strong size-8")}
                    >
                      {entry.icon}
                    </span>
                  )}
                  <NumberValue
                    value={entry.badge}
                    className="text-foreground ms-auto text-xl font-semibold tabular-nums"
                  />
                </span>
                <span className="text-theme-xs text-foreground-muted">{navLabel(entry, tNav)}</span>
              </Link>
            </Item>
          </li>
        ))}
      </ul>
    </section>
  );
}
