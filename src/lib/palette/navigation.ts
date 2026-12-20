/**
 * The navigation tree, as palette rows.
 *
 * One tree, three consumers: the sidebar, the bottom bar and now the palette.
 * Deriving these rather than declaring a second list is the whole point of the
 * registry — two arrays drift within a week, and the one that drifts is always
 * the one fewer people look at.
 */
import type { NavEntry, NavSection } from "../navigation/registry.ts";
import type { PaletteItem } from "./types.ts";

/**
 * Every reachable leaf, with its section as the group.
 *
 * A parent with children is not itself a destination — the sidebar renders it
 * as a disclosure — so only leaves become rows. `label` resolution is the
 * registry's: server text where a server sent it, a translation key otherwise.
 */
export function navigationItems(
  sections: readonly NavSection[],
  label: (entry: NavEntry) => string,
  sectionLabel: (section: NavSection) => string,
): PaletteItem[] {
  const items: PaletteItem[] = [];

  for (const section of sections) {
    const group = sectionLabel(section);
    const walk = (entries: readonly NavEntry[], parent?: NavEntry) => {
      for (const entry of entries) {
        if (entry.items?.length) {
          walk(entry.items, entry);
          continue;
        }
        if (!entry.path) continue;
        items.push({
          id: `nav:${entry.key}`,
          kind: "destination",
          label: label(entry),
          // The parent, so two leaves that share a name are told apart by the
          // section they live in rather than by the operator guessing.
          description: parent ? label(parent) : undefined,
          group,
          href: entry.path,
          capability: entry.capability,
          // A leaf under a group usually has no glyph of its own; the group's
          // is what the sidebar showed beside it.
          icon: entry.icon ?? parent?.icon,
        });
      }
    };
    walk(section.items);
  }

  return items;
}
