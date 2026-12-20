"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { InlineRefresh } from "@/components/ui/inline-refresh";
import { Kbd } from "@/components/ui/kbd";
import { useIsMac } from "@/hooks/useChord";
import { can, type Session } from "@/lib/api/session/capabilities";
import { resolveChord } from "@/lib/chords";
import { cn } from "@/lib/cn";
import { localPaletteUsageStore } from "@/lib/palette/local-store";
import {
  EMPTY_USAGE,
  groupItems,
  rankItems,
  type PaletteItem,
  type PaletteUsage,
  type PaletteUsageStore,
} from "@/lib/palette/types";

/**
 * Results a server found, in the shape Quarkino's `GET /admin/search/` returns.
 *
 * The grouping and the group's name are the **server's**, already localised per
 * request — the panel does not invent a taxonomy for records it has never seen.
 * `adminPath` is likewise the server's own deep link, and the palette navigates
 * to it rather than building a URL out of a type and an id.
 */
export interface PaletteSearchGroup {
  label: string;
  hits: readonly { id: string; title: string; subtitle?: string; adminPath: string }[];
}

/**
 * Searching a backend for records.
 *
 * Optional, and that is the point: **not every backend has a search endpoint**. A fork without one gets a palette whose resource section
 * simply is not there. Not an empty group, not a "no results" row for a search
 * that never happened.
 *
 * `signal` because a superseded keystroke must not land on a fresher one, and
 * `limit` because the cap belongs to the request: Quarkino's `limit` is
 * documented `max: 20`, so a larger number is a 400 rather than more rows.
 */
export type PaletteSearch = (
  query: string,
  options: { signal: AbortSignal; limit: number },
) => Promise<readonly PaletteSearchGroup[]>;

/** The spec's ceiling, not a preference. Asking for more is a documented 400. */
export const SEARCH_LIMIT = 20;

/** Long enough that typing a word is one request, short enough to feel live. */
const DEBOUNCE_MS = 250;

interface PaletteContextValue {
  open: () => void;
  close: () => void;
  isOpen: boolean;
}

const PaletteContext = React.createContext<PaletteContextValue | null>(null);

/**
 * Opening the palette from anywhere.
 *
 * Returns `null` outside a provider rather than throwing, so a fork that has
 * not mounted one gets a header button that is absent instead of a screen that
 * crashed.
 */
export function useCommandPalette(): PaletteContextValue | null {
  return React.useContext(PaletteContext);
}

export interface CommandPaletteProviderProps {
  children: React.ReactNode;
  /** Everything reachable locally: destinations from the navigation tree, and actions. */
  items: readonly PaletteItem[];
  /** Records from a backend that has an endpoint for them. Omitted where none does. */
  search?: PaletteSearch;
  /** Filters local rows. **UX, never an access decision** — the server still refuses. */
  session?: Session | null;
  /** Where recents live. Neither backend stores them, so this is the browser by default. */
  usageStore?: PaletteUsageStore;
}

/**
 * The command palette: one keystroke to everything an operator does.
 *
 * `operator-experience` describes the palette as the fastest path for someone
 * who lives in the panel, and the reason it beats a menu is that it offers
 * **actions as well as destinations**. A palette that only navigates is a menu
 * with a text box in it.
 *
 * Three decisions worth naming:
 *
 * - **Local first, server second.** Navigation and actions are matched in the
 *   browser and appear instantly; records arrive when the server answers. An
 *   operator reaching for a screen they open forty times a day should never
 *   wait on a network round trip to see it.
 * - **Predictable, not fuzzy.** Exact beats prefix beats substring, and use
 *   only breaks ties. Fuzzy matching wins demos and then puts an unrelated row
 *   first because it shared three letters.
 * - **Persian matches whichever way either side was spelled** — ی/ي, ک/ك and
 *   the ZWNJ, through `normaliseForSearch`. A search box that fails on the
 *   language it is pointed at reads as broken, not as a spelling difference.
 */
export function CommandPaletteProvider({
  children,
  items,
  search,
  session,
  usageStore = localPaletteUsageStore,
}: CommandPaletteProviderProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const open = React.useCallback(() => setIsOpen(true), []);
  const close = React.useCallback(() => setIsOpen(false), []);

  // Capture-phase, so it fires even while focus is inside a dialog or a
  // floating window — AC 1 is "from anywhere", and a listener that a focus trap
  // can swallow is not that.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // `event.key` rather than `code`: on a Persian layout the K key sends
      // "ن", and an operator who switched layouts should not lose the shortcut.
      const isK = event.key === "k" || event.key === "K" || event.code === "KeyK";
      if (isK && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setIsOpen((current) => !current);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const value = React.useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);

  return (
    <PaletteContext.Provider value={value}>
      {children}
      {/* Mounted only while open. Every piece of palette state — the term, the
          highlight, the results — is per-opening, and a component that exists
          only for that opening cannot carry any of it into the next one. The
          alternative is an effect that resets six things on close and is one
          `useState` away from missing the seventh. */}
      {isOpen && (
        <CommandPalette
          onClose={close}
          items={items}
          search={search}
          session={session}
          usageStore={usageStore}
        />
      )}
    </PaletteContext.Provider>
  );
}

interface CommandPaletteProps {
  onClose: () => void;
  items: readonly PaletteItem[];
  search?: PaletteSearch;
  session?: Session | null;
  usageStore: PaletteUsageStore;
}

function CommandPalette({ onClose, items, search, session, usageStore }: CommandPaletteProps) {
  const t = useTranslations("palette");
  const mac = useIsMac();
  const router = useRouter();
  const portalContainer = usePortalContainer();

  const [term, setTerm] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [remote, setRemote] = React.useState<readonly PaletteSearchGroup[]>([]);
  const [searching, setSearching] = React.useState(false);

  // Read once, when this opening mounts. The palette is the only thing writing
  // the key, so re-reading it mid-opening cannot learn anything new — and a
  // list that reorders itself under the operator's cursor as they choose is
  // worse than one that is a moment stale.
  const [usage] = React.useState<PaletteUsage>(() =>
    typeof window === "undefined" ? EMPTY_USAGE : usageStore.read(),
  );

  const listId = React.useId();
  const listRef = React.useRef<HTMLDivElement>(null);

  /**
   * Rows this session can use.
   *
   * **Client RBAC is UX, server RBAC is security.** This hides a door; the
   * backend still refuses to open it. Server results are not filtered here at
   * all — Quarkino's endpoint is documented "capability-scoped", so they
   * arrive already filtered by the only thing entitled to do it.
   */
  const allowed = React.useMemo(
    () => items.filter((item) => !item.capability || can(session ?? null, item.capability)),
    [items, session],
  );

  const local = React.useMemo(() => rankItems(allowed, term, usage), [allowed, term, usage]);

  // Debounced against the term, not the keystroke: a fast typist should cost
  // one request, and the request that a later keystroke supersedes is aborted
  // rather than left to land on top of a fresher one.
  React.useEffect(() => {
    const query = term.trim();
    // No search seam, or nothing typed: there is no request to make and
    // therefore no in-flight state. What is displayed is derived below rather
    // than cleared here.
    if (!search || !query) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      search(query, { signal: controller.signal, limit: SEARCH_LIMIT })
        .then((groups) => {
          if (!controller.signal.aborted) setRemote(groups);
        })
        .catch(() => {
          // A failed search is an empty section, not a broken palette: the
          // local rows above it are still exactly what the operator needs.
          if (!controller.signal.aborted) setRemote([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, search]);

  /** Local groups, then whatever the server grouped, under the server's own labels. */
  const groups = React.useMemo(() => {
    const localGroups = groupItems(local);
    const remoteGroups = (term.trim() ? remote : [])
      .filter((group) => group.hits.length > 0)
      .map((group) => ({
        group: group.label,
        items: group.hits.map((hit): PaletteItem => ({
          id: `remote:${hit.adminPath}`,
          kind: "destination",
          label: hit.title,
          description: hit.subtitle,
          group: group.label,
          href: hit.adminPath,
        })),
      }));
    return [...localGroups, ...remoteGroups];
  }, [local, remote, term]);

  const flat = React.useMemo(() => groups.flatMap((group) => group.items), [groups]);

  // The highlight follows the list rather than the other way round: a term that
  // shortens the list must not leave the highlight pointing past its end.
  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);
  const activeItem = activeIndex >= 0 ? flat[activeIndex] : undefined;

  const choose = React.useCallback(
    (item: PaletteItem) => {
      usageStore.record(item.id);
      onClose();
      if (item.run) item.run();
      else if (item.href) router.push(item.href);
    },
    [onClose, router, usageStore],
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (flat.length === 0 ? 0 : (current + 1) % flat.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (flat.length === 0 ? 0 : (current - 1 + flat.length) % flat.length));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(0, flat.length - 1));
    } else if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      choose(activeItem);
    }
  };

  // Keep the highlighted row on screen while arrowing. `nearest` rather than
  // `center`, so a list that fits does not jump on every keypress.
  React.useEffect(() => {
    if (activeIndex < 0) return;
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  let cursor = -1;

  return (
    // Always `open`: this component exists only while the palette is open.
    <DialogPrimitive.Root open onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal container={portalContainer}>
        <DialogPrimitive.Overlay className="z-palette bg-overlay backdrop-blur-scrim fixed inset-0" />
        {/* Above modal, overlay and toast on the one scale in globals.css. A
            palette opened from inside a dialog has to paint over it, and a
            palette that opens behind what it was opened from is worse than one
            that does not open. */}
        <div className="z-palette palette-offset fixed inset-0 flex items-start justify-center p-4">
          <DialogPrimitive.Content
            aria-label={t("title")}
            className="bg-surface border-border shadow-theme-lg palette-max-height rounded-surface flex w-full max-w-2xl flex-col overflow-hidden border"
          >
            <DialogPrimitive.Title className="sr-only">{t("title")}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              {t("hint")}
            </DialogPrimitive.Description>

            <div className="border-border flex items-center gap-3 border-b px-4">
              <input
                // The ARIA 1.2 combobox pattern: focus never leaves the input,
                // and the highlighted row is named through `aria-activedescendant`.
                // Moving focus into the list would take the typing with it.
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeItem ? `${listId}-${activeIndex}` : undefined}
                autoComplete="off"
                autoFocus
                value={term}
                onChange={(event) => {
                  setTerm(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={t("placeholder")}
                aria-label={t("title")}
                className="text-theme-sm text-foreground placeholder:text-foreground-subtle h-14 w-full bg-transparent outline-none"
              />
              {search && (
                <InlineRefresh refreshing={searching}>
                  <span className="sr-only">{t("searching")}</span>
                </InlineRefresh>
              )}
            </div>

            <div ref={listRef} id={listId} role="listbox" className="overflow-y-auto p-2">
              {flat.length === 0 ? (
                <p className="text-theme-sm text-foreground-subtle px-3 py-8 text-center">
                  {/* A suggestion, not a dead end: the term is what did not
                      match, and saying so is what makes it fixable. */}
                  {t("no-results", { term })}
                </p>
              ) : (
                groups.map((group, groupIndex) => (
                  /**
                   * `group`, and the `<ul>`/`<li>` presentational.
                   *
                   * A `listbox` may contain `option` and `group` and nothing
                   * else, and an `option` must be owned by one of the two. This
                   * was a bare `<div>` holding a `<ul>` of `<li>`s, so the
                   * listbox had a child it is not allowed and every row had no
                   * required parent — `aria-required-children` and
                   * `aria-required-parent`, twice per row.
                   *
                   * Invisible until recently, because the palette is a surface and
                   * every sweep before it measured the closed trigger. The list
                   * markup stays: `role="none"` removes the implicit list
                   * semantics without removing the element the styling hangs on,
                   * which is what makes the buttons the group's own children.
                   */
                  <div
                    key={group.group}
                    role="group"
                    aria-labelledby={`${listId}-group-${groupIndex}`}
                    className="mb-2 last:mb-0"
                  >
                    <p
                      id={`${listId}-group-${groupIndex}`}
                      className="text-theme-xs text-foreground-subtle eyebrow px-3 py-2 font-semibold"
                    >
                      {group.group}
                    </p>
                    <ul role="none">
                      {group.items.map((item) => {
                        cursor += 1;
                        const index = cursor;
                        const highlighted = index === activeIndex;
                        const chord = item.shortcut ? resolveChord(item.shortcut, mac) : null;
                        return (
                          <li role="none" key={item.id}>
                            <button
                              type="button"
                              id={`${listId}-${index}`}
                              data-index={index}
                              role="option"
                              aria-selected={highlighted}
                              // The row's own chord, announced in the spelling
                              // a machine reads; the printed one is hidden so
                              // it is not read twice.
                              aria-keyshortcuts={chord?.keyshortcuts}
                              // `data-highlighted`, the same attribute the menus
                              // and the Select use, and never `hover:` — the
                              // keyboard is the primary input here, and a row
                              // that only lights up under a pointer looks inert
                              // to someone arrowing through it.
                              data-highlighted={highlighted ? "" : undefined}
                              onPointerMove={() => setActive(index)}
                              onClick={() => choose(item)}
                              className={cn(
                                /* `min-h-11` **unconditionally**, deliberately
                                  . This is not `Button`'s coarse floor:
                                   a result row carries a label over a
                                   description, and the height is what makes a
                                   list of twenty of them scannable rather than
                                   a wall. It is typography that happens to
                                   clear the target rule, so it does not move
                                   when the pointer does — and the palette is
                                   opened by a chord, which is to say on a
                                   desktop, which is exactly where a
                                   `pointer-coarse:` version of this would stop
                                   applying. */
                                "group rounded-control flex min-h-11 w-full items-center gap-3 px-3 py-2 text-start",
                                "data-[highlighted]:bg-primary-subtle data-[highlighted]:text-primary-strong",
                                "text-foreground-muted text-theme-sm",
                              )}
                            >
                              {item.icon && (
                                /* Sized here, like the sidebar's icon span:
                                   the panel's glyphs carry intrinsic sizes in
                                   ten different numbers, and a row is not the
                                   place to find out which. */
                                <span
                                  aria-hidden="true"
                                  className="text-foreground-subtle group-data-[highlighted]:text-primary-strong flex size-5 shrink-0 items-center justify-center [&_svg]:size-5"
                                >
                                  {item.icon}
                                </span>
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{item.label}</span>
                                {item.description && (
                                  <span className="text-foreground-subtle group-data-[highlighted]:text-primary-strong block truncate">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                              {/* An action and a destination do different
                                  things, and the operator should know which
                                  before pressing Enter.

                                  It follows the row into `primary-strong` when
                                  the row is highlighted:
                                  `--color-foreground-subtle` on
                                  `--color-primary-subtle` is **4.46:1** in
                                  light, four hundredths under the bar, and the
                                  highlighted row is the one an operator is
                                  reading. The hierarchy is carried by size and
                                  weight rather than by the tint, which is what
                                  `a11y-rtl` asks for anyway. */}
                              <span className="text-theme-xs text-foreground-subtle group-data-[highlighted]:text-primary-strong shrink-0">
                                {item.kind === "action" ? t("kind-action") : t("kind-destination")}
                              </span>
                              {/* The key that does it: the row's own chord
                                  where it has one, and on the highlighted row
                                  otherwise the Enter the footer names — so the
                                  row an operator is on says how to take it.
                                  Both hidden from a reader: the chord is in
                                  `aria-keyshortcuts` and Enter is what an
                                  option always takes. */}
                              {chord ? (
                                <Kbd size="sm" aria-hidden="true" className="shrink-0">
                                  {chord.printed}
                                </Kbd>
                              ) : highlighted ? (
                                <Kbd size="sm" aria-hidden="true" className="shrink-0">
                                  ↵
                                </Kbd>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {/* Each key glyph is isolated, and `Kbd` is what isolates it.
                `↑ ↓ Enter Esc` are bidi-neutral, so in a right-to-left
                paragraph the algorithm reorders them against the words they
                belong to — the arrows ended up at the far end of the line,
                next to the wrong verb. Writing the arrows into the translated
                string is not the fix.

                This is where that was learned, and for a while it was written
                here and drawn here, which made it this component's private
                knowledge: `Kbd` carries both now, and the header's trigger
                draws its chord through the same component rather than through
                a third spelling of it. */}
            <p className="border-border text-theme-xs text-foreground-subtle flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2">
              <span className="flex items-center gap-1">
                <Kbd size="sm">↑ ↓</Kbd>
                {t("hint-move")}
              </span>
              <span className="flex items-center gap-1">
                <Kbd size="sm">Enter</Kbd>
                {t("hint-choose")}
              </span>
              <span className="flex items-center gap-1">
                <Kbd size="sm">Esc</Kbd>
                {t("hint-close")}
              </span>
            </p>
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
