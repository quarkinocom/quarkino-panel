"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { catalogMeta } from "@/catalog/meta";
import type { CatalogMeta } from "@/catalog/types";

/**
 * The inventory, searchable and grouped.
 *
 * Search matches the name **and the keywords**, because the person most likely
 * to rebuild something that already exists is the one who does not know what it
 * is called. `component-catalog` puts it plainly: someone looking for "a way to
 * pick one of several options" should find Select, Combobox and RadioGroup.
 */
export function CatalogIndex() {
  const t = useTranslations("catalog");
  const [query, setQuery] = React.useState("");

  // Token matching, not substring. The skill's own example is someone typing
  // "a way to pick one of several options" and expecting Select, Combobox and
  // RadioGroup — a substring match on that whole sentence finds nothing, which
  // is the exact failure the search exists to avoid. Words of three letters or
  // more are scored; the more that hit, the higher the entry ranks.
  const tokens = query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter((token) => token.length >= 3);

  const matches = tokens.length
    ? catalogMeta
        .map((entry) => {
          const haystack = [entry.name, entry.summary, entry.whenNotToUse, ...entry.keywords]
            .join(" ")
            .toLocaleLowerCase();
          return { entry, score: tokens.filter((token) => haystack.includes(token)).length };
        })
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ entry }) => entry)
    : catalogMeta;

  // Grouped by kind, not alphabetically — the skill is explicit, and an
  // alphabetical list of sixty components is a list nobody reads twice.
  const groups: [string, CatalogMeta[]][] = (["primitive", "composed", "layout"] as const)
    .map(
      (kind) => [kind, matches.filter((entry) => entry.kind === kind)] as [string, CatalogMeta[]],
    )
    .filter(([, entries]) => entries.length > 0);

  return (
    <div className="space-y-6">
      <div className="max-w-md">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search-placeholder")}
          aria-label={t("search")}
        />
      </div>

      <p aria-live="polite" className="text-theme-xs text-foreground-subtle">
        {t("result-count", { count: matches.length, total: catalogMeta.length })}
      </p>

      {groups.length === 0 && (
        <p className="text-theme-sm text-foreground-subtle py-10 text-center">
          {t("no-results", { query: query.trim() })}
        </p>
      )}

      {groups.map(([kind, entries]) => (
        <section key={kind} className="space-y-3">
          <h2 className="text-theme-xs text-foreground-subtle eyebrow font-semibold">
            {t(`kind-${kind}`)}
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => (
              <li key={entry.name}>
                <Link
                  href={`/catalog/${entry.name}`}
                  className="border-border bg-surface hover:border-border-strong focus-visible:outline-ring rounded-surface flex h-full flex-col gap-1 border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span className="text-theme-sm text-foreground font-medium">{entry.name}</span>
                  <span className="text-theme-xs text-foreground-muted">{entry.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
