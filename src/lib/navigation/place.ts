import type { NavEntry, NavSection } from "./registry";

/** Where an address is in the tree. */
export interface NavPlace {
  section: NavSection;
  entry: NavEntry;
  /** The address is the entry itself, rather than a page under it. */
  exact: boolean;
}

/**
 * The entry an address belongs to: the most specific one that covers it.
 *
 * Not the first match, because the tree nests addresses it does not nest as
 * entries. `/engagement/cases/documents` is a destination and so is
 * `/engagement/cases` above it, and a menu that lit the shorter one would mark
 * two rows for one page. An entry's own query has to be in the address too —
 * `/reviews?reported=true` is a different destination from `/reviews` — and
 * whatever else the address carries (a page, a filter, the workspace) says
 * nothing about which row it is.
 *
 * `/` covers only itself. Everything is under it, which is not information.
 */
export function findPlace(
  sections: readonly NavSection[],
  pathname: string,
  query: Pick<URLSearchParams, "get">,
): NavPlace | null {
  let best: NavPlace | null = null;
  let bestScore = -1;

  for (const section of sections) {
    for (const entry of section.items.flatMap((item) => item.items ?? [item])) {
      if (!entry.path) continue;
      const [base = "", wanted = ""] = entry.path.split("?");
      const exact = pathname === base;
      if (!exact && (base === "/" || !pathname.startsWith(`${base}/`))) continue;

      const params = [...new URLSearchParams(wanted)];
      if (!params.every(([name, value]) => query.get(name) === value)) continue;

      // Length first: a longer address is always more specific than a query.
      const score = base.length * 100 + params.length;
      if (score > bestScore) {
        best = { section, entry, exact };
        bestScore = score;
      }
    }
  }

  return best;
}

/** Everything waiting in a section, or nothing where none of it counts. */
export function sectionBadge(section: NavSection): number {
  return section.items
    .flatMap((item) => item.items ?? [item])
    .reduce((sum, item) => sum + (item.badge ?? 0), 0);
}
