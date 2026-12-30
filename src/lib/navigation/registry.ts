/**
 * Navigation as data, from either of two sources that do not agree.
 *
 * Measured, because it decides the shape:
 *
 * - **Quarkino** serves `GET /admin/navigation/` — *"the admin's
 *   capability-filtered sidebar with live badges"* — returning
 *   `{ groups: [{ key, label, icon, items: [{ key, label, icon, path,
 *   creatable, badge? }] }], quickCreate }`, and takes preferences at
 *   `PUT /admin/navigation/preferences` as `{ pinned, hidden, order }`.
 *
 * So one registry has to satisfy a server that has already done the filtering
 * and a manifest that has done none of it — and the two differ in a way that
 * is easy to get wrong: **the server sends `label`, which is text it has
 * already localised, and a manifest carries `labelKey`, which is a key into
 * `messages/*.json`.** Translating a server label would look up a sentence as
 * if it were a key and render nothing; not translating a manifest key would
 * put `nav.dashboard` in the sidebar.
 *
 * Both are held here, and the renderer picks. Everything else — capability,
 * preferences, badges — is the same tree either way.
 */

import type { ReactNode } from "react";

/** What a manifest or a response resolves to. */
export interface NavEntry {
  /** Stable, and what preferences are keyed on. */
  key: string;
  /** A key into `messages/*.json`. Mutually exclusive with `label` in practice. */
  labelKey?: string;
  /** Server text, already localised per request. Never translated again. */
  label?: string;
  /**
   * A response can only name an icon; a manifest can carry the component.
   *
   * The renderers read `icon` and nothing else, so a name is turned into a
   * node once — by `resolveNavigation`, from a `NavigationIcons` the fork
   * hands to `NavigationProvider`. A manifest's own `icon` wins over a name,
   * because a fork that put a component in the tree meant that component.
   *
   * The map has to be the fork's: `lucide-react` alone is about 1,500 icons,
   * and a base that shipped a lookup for every name a backend might send
   * would put the whole library in the bundle to resolve one string. Absent
   * by default, on the same terms as `onUploadImage` and
   * `BRANDING_CONFIG_URL` — and an unresolved name draws **nothing** rather
   * than a placeholder that implies breakage.
   *
   * This block said the renderer took whichever half it was given, and until
   * Before this no renderer took this one: `iconName` was written by
   * `fromServerNavigation` and read by nothing, so a fork on Quarkino's
   * `GET /admin/navigation/` got a sidebar and a bottom bar with no icons at
   * all, silently.
   */
  iconName?: string;
  icon?: ReactNode;
  path?: string;
  /**
   * What a session must have to see this.
   *
   * Only a manifest sets it: the server's own response has already been
   * filtered and carries no capability field to filter on. **Client RBAC is
   * UX** — this hides a door, and the server still refuses to open it.
   */
  capability?: string;
  /** A live count. Quarkino sends it *inside* the navigation response. */
  badge?: number;
  /** The session may create one of these, by the server's own answer. */
  creatable?: boolean;
  /**
   * Every organisation shares what the screen shows, and it is changed from the
   * instance's own: the screen is read here and offers no change. By the
   * server's own answer, so no list of such screens is kept.
   */
  readOnly?: boolean;
  /** One level. Groups contain items, and the spec nests no deeper. */
  items?: NavEntry[];
}

export interface NavSection {
  key: string;
  titleKey?: string;
  title?: string;
  /** What stands for the whole section where only one glyph fits: the rail. */
  iconName?: string;
  icon?: ReactNode;
  /**
   * The operator's own shortlist rather than a part of the product. Always
   * open, and each of its entries keeps its own place on the rail.
   */
  pinned?: boolean;
  items: NavEntry[];
}

/**
 * The word to draw, from whichever source supplied it.
 *
 * This is the crux of holding two sources in one tree, and the mistake it
 * exists to prevent is silent in both directions: translating a server
 * `label` looks up a sentence as if it were a key and renders nothing, and
 * failing to translate a manifest `labelKey` puts `nav.dashboard` in the
 * sidebar. Falling back to the key is deliberate — an entry that lost its
 * label should be reachable and obviously wrong, not invisible.
 */
export function navLabel(entry: NavEntry, t: (key: string) => string): string {
  if (entry.label) return entry.label;
  return entry.labelKey ? t(entry.labelKey) : entry.key;
}

/** Same rule for a section heading. */
export function navSectionTitle(section: NavSection, t: (key: string) => string): string {
  if (section.title) return section.title;
  return section.titleKey ? t(section.titleKey) : section.key;
}

export interface NavigationPreferences {
  pinned?: string[];
  hidden?: string[];
  /** Section key → the order of its item keys. Exactly the shape the endpoint takes. */
  order?: Record<string, string[]>;
}

/**
 * How often the tree is re-read.
 *
 * Sixty seconds, and the number matters less than the fact that it is **one
 * request**. `badge` arrives inside the navigation response — *"live count;
 * present only when it resolved"* — so refreshing every badge in the sidebar
 * is one call for the whole tree rather than one per item. The request storm
 * AC 4 guards against is a design the server has already ruled out; this is
 * the same 60s the cache uses everywhere else, so a sidebar is never staler
 * than the screen beside it.
 */
export const NAVIGATION_REFRESH_MS = 60_000;

interface ServerNavigationItem {
  key: string;
  label: string;
  icon?: string;
  path: string;
  badge?: number;
  creatable?: boolean;
  readOnly?: boolean;
}

/** Quarkino's `GET /admin/navigation/` response, as much of it as this reads. */
export interface ServerNavigation {
  groups: { key: string; label: string; icon?: string; items: ServerNavigationItem[] }[];
  /** What the session may create, wherever the operator's preferences put it. */
  quickCreate?: ServerNavigationItem[];
}

/** The key the server gives the group it hoists pinned entries into. */
const PINNED_GROUP = "pinned";

function fromServerItems(items: unknown): NavEntry[] {
  if (!Array.isArray(items)) return [];
  return (items as ServerNavigationItem[])
    .filter((item) => item && typeof item.key === "string")
    .map((item) => ({
      key: item.key,
      label: item.label,
      iconName: item.icon,
      path: item.path,
      badge: typeof item.badge === "number" ? item.badge : undefined,
      creatable: item.creatable === true ? true : undefined,
      readOnly: item.readOnly === true ? true : undefined,
    }));
}

/** What a *Create* menu offers. Nothing at all where the response lost it. */
export function quickCreateFrom(response: unknown): NavEntry[] {
  return fromServerItems((response as ServerNavigation | undefined)?.quickCreate);
}

/**
 * A server response into the tree.
 *
 * Nothing is translated and nothing is capability-filtered, because the server
 * did both. Parsed defensively all the same: a navigation response that lost
 * its `groups` should leave the panel without a sidebar, not without a page.
 */
export function fromServerNavigation(response: unknown): NavSection[] {
  const groups = (response as ServerNavigation | undefined)?.groups;
  if (!Array.isArray(groups)) return [];
  return groups
    .filter((group) => group && typeof group.key === "string" && Array.isArray(group.items))
    .map((group) => ({
      key: group.key,
      title: group.label,
      iconName: group.icon,
      pinned: group.key === PINNED_GROUP ? true : undefined,
      items: fromServerItems(group.items),
    }));
}

/**
 * Every destination in the tree, in the order it is drawn.
 *
 * A *destination* is an entry with a path: a group that only holds children is
 * a disclosure, and tapping it in a bottom bar would expand something rather
 * than go somewhere. One level down, which is all the nesting there is.
 *
 * Written once because two things needed it and one of them had already
 * written it inline — the phone's menu sheet — and that file's own doc block
 * is the argument: *two hardcoded arrays drift within a week, and the one that
 * drifts is always the one fewer people look at.*
 *
 * **A leaf with no icon inherits its group's**, which is the one thing here
 * that is not a plain flatten. Icons are declared at the top level — the
 * manifest hangs `<GridIcon />` on *Dashboard* and its only child is the path
 * `/` — so a flatten that took leaves as they are hands a bottom bar a list of
 * words. `primaryNavItems` carried this clause and losing it cost the
 * two tabs whose destinations are children: only the browser said so, which is
 * what `definition-of-done` asks the browser step for.
 */
export function navLeaves(sections: NavSection[]): NavEntry[] {
  return sections.flatMap((section) =>
    section.items.flatMap((item) =>
      item.path
        ? [item]
        : (item.items ?? []).map((leaf) => ({ ...leaf, icon: leaf.icon ?? item.icon })),
    ),
  );
}

/**
 * The handful of destinations a bottom bar holds, from whichever source has them.
 *
 * `responsive` caps this at four: a bar with seven items is a menu
 * somebody moved to the bottom.
 *
 * **Declared first, then filled from the tree.** The panel declares the slots
 * that are its own decision — home — with short labels, because a fifth of a
 * 375px bar is not a sidebar row. The rest are the first destinations of the
 * tree, and that order is already the operator's: the server hoists what they
 * pinned to the top. Which is why a `primary` flag was refused: it would be a
 * third spelling of a choice two sources already express.
 *
 * An empty result is impossible for a tree with anything in it, which is the
 * point — the failure being fixed is silent, and a narrower bar looks exactly
 * like a fork that wanted a narrower bar.
 */
export function primaryDestinations(
  sections: NavSection[],
  declared: readonly string[],
  limit = 4,
): NavEntry[] {
  const leaves = navLeaves(sections);
  const reachable = new Map(leaves.filter((leaf) => leaf.path).map((leaf) => [leaf.path!, leaf]));

  // In the order the fork declared, not the order the tree happens to hold
  // them: the bar's order is a decision about thumbs, and the tree's is a
  // decision about hierarchy.
  const chosen = declared
    .map((path) => reachable.get(path))
    .filter((entry): entry is NavEntry => entry !== undefined);

  const rest = leaves.filter((leaf) => leaf.path && !chosen.includes(leaf));
  return [...chosen, ...rest].slice(0, limit);
}

/**
 * Entries this session may see.
 *
 * A section left with nothing in it disappears with its heading: a titled
 * empty region tells an operator something is missing rather than that it was
 * never theirs. Recurses one level, which is all the nesting there is.
 */
export function filterByCapability(
  sections: NavSection[],
  can: (capability: string) => boolean,
): NavSection[] {
  const keep = (entry: NavEntry): NavEntry | null => {
    if (entry.capability && !can(entry.capability)) return null;
    if (!entry.items) return entry;
    const items = entry.items.map(keep).filter((item): item is NavEntry => item !== null);
    // A group whose children are all forbidden is a group with nothing behind
    // it, even if the group itself carried no capability.
    if (items.length === 0 && !entry.path) return null;
    return { ...entry, items };
  };

  return sections
    .map((section) => ({
      ...section,
      items: section.items.map(keep).filter((item): item is NavEntry => item !== null),
    }))
    .filter((section) => section.items.length > 0);
}

/**
 * The operator's own arrangement, applied.
 *
 * Hidden wins over pinned and over order — a hidden entry an order still names
 * must not reappear. Pinned entries rise to the top of their section in the
 * order they were pinned, which is the only ordering a person can predict.
 * An entry the preferences never mention keeps its declared position, so a
 * navigation item added in the next release appears rather than vanishing
 * into a gap in a stored order — the same rule the column preferences follow.
 */
export function applyNavigationPreferences(
  sections: NavSection[],
  preferences: NavigationPreferences,
): NavSection[] {
  const hidden = new Set(preferences.hidden ?? []);
  const pinned = preferences.pinned ?? [];

  return sections
    .map((section) => {
      const visible = section.items.filter((item) => !hidden.has(item.key));

      const stored = (preferences.order?.[section.key] ?? []).filter((key) =>
        visible.some((item) => item.key === key),
      );
      const ordered = [
        ...stored.map((key) => visible.find((item) => item.key === key)!),
        ...visible.filter((item) => !stored.includes(item.key)),
      ];

      const isPinned = (item: NavEntry) => pinned.includes(item.key);
      return {
        ...section,
        items: [
          ...pinned
            .map((key) => ordered.find((item) => item.key === key))
            .filter((item): item is NavEntry => item !== undefined),
          ...ordered.filter((item) => !isPinned(item)),
        ],
      };
    })
    .filter((section) => section.items.length > 0);
}

/**
 * Everything, in the order it has to happen.
 *
 * Capability first, then preferences: an operator cannot pin or reorder
 * something they may not see, and applying an order that names a forbidden
 * entry would put a hole in the list.
 */
export function resolveNavigation(
  sections: NavSection[],
  {
    can,
    preferences,
    icons,
  }: {
    can?: (capability: string) => boolean;
    preferences?: NavigationPreferences;
    icons?: NavigationIcons;
  } = {},
): NavSection[] {
  const permitted = can ? filterByCapability(sections, can) : sections;
  const arranged = preferences ? applyNavigationPreferences(permitted, preferences) : permitted;
  return icons ? applyNavigationIcons(arranged, icons) : arranged;
}

/**
 * A fork's map from the name a backend sends to something to draw.
 *
 * Returning `null` or `undefined` is a legitimate answer and the only one for
 * a name the fork does not know — see `unnamedIcons` for what happens to it.
 */
export type NavigationIcons = (name: string) => ReactNode;

/**
 * Names into nodes, one level down as everywhere else in this file.
 *
 * `entry.icon` wins: a manifest that carried a component meant that component,
 * and a resolver is for the source that can only send a string.
 */
export function applyNavigationIcons(sections: NavSection[], icons: NavigationIcons): NavSection[] {
  const draw = (entry: NavEntry): NavEntry => {
    const icon = entry.icon ?? (entry.iconName ? (icons(entry.iconName) ?? undefined) : undefined);
    const items = entry.items?.map(draw);
    return items ? { ...entry, icon, items } : { ...entry, icon };
  };

  return sections.map((section) => {
    const items = section.items.map(draw);
    const icon = section.icon ?? (section.iconName ? icons(section.iconName) : undefined);
    return icon ? { ...section, icon, items } : { ...section, items };
  });
}

/**
 * Icon names in the resolved tree that ended up drawing nothing.
 *
 * Separate from the resolving so the report can be a `useEffect` rather than a
 * `console` call inside a render — `tour.tsx` reports a missing anchor the same
 * way, and for the same reason: a row that is quietly 20px narrower is
 * invisible until somebody reports it.
 *
 * Both silences land here, and they are one list because the fix for either is
 * the same conversation: a tree carrying names with no resolver mounted at all,
 * and a resolver that did not know a name it was given.
 */
export function unnamedIcons(sections: NavSection[]): string[] {
  const names = new Set<string>();
  const walk = (entry: NavEntry) => {
    if (entry.iconName && !entry.icon) names.add(entry.iconName);
    entry.items?.forEach(walk);
  };
  sections.forEach((section) => {
    if (section.iconName && !section.icon) names.add(section.iconName);
    section.items.forEach(walk);
  });
  return [...names];
}
