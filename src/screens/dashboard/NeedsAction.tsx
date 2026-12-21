"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { NumberValue } from "@/components/ui/number-value";
import { Skeleton } from "@/components/ui/skeleton";
import { navSections } from "@/config/navigation";
import { useNavigation, useNavigationState } from "@/lib/navigation/NavigationProvider";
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
  const { status } = useNavigationState();

  if (status === "loading") return <Skeleton className="h-24 w-full" />;

  // A pinned page is in the menu twice, and here once.
  const waiting = new Map<string, NavEntry & { path: string; badge: number }>();
  for (const { path, badge, ...entry } of sections.flatMap(({ items }) => items)) {
    if (path && badge) waiting.set(path, { ...entry, path, badge });
  }
  if (waiting.size === 0) return null;

  return (
    <section aria-label={t("needs-action")} className="flex flex-col gap-3">
      <Heading className="text-theme-sm text-foreground font-medium">{t("needs-action")}</Heading>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...waiting.values()].map((entry) => (
          <li key={entry.path}>
            <Item variant="outline" interactive asChild>
              <Link href={entry.path}>
                {entry.icon && <ItemMedia variant="icon">{entry.icon}</ItemMedia>}
                <ItemContent>
                  <ItemTitle>{navLabel(entry, tNav)}</ItemTitle>
                </ItemContent>
                <NumberValue
                  value={entry.badge}
                  className="text-foreground text-lg font-semibold tabular-nums"
                />
              </Link>
            </Item>
          </li>
        ))}
      </ul>
    </section>
  );
}
