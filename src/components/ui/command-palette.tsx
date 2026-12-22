"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import type { Session } from "@/lib/api/session/capabilities";
import { localPaletteUsageStore } from "@/lib/palette/local-store";
import type { PaletteItem, PaletteUsageStore } from "@/lib/palette/types";

/**
 * The palette itself, which no page needs before somebody presses the chord.
 *
 * The provider is in every page's shell, so the dialog, the ranking and the
 * rows rode in every first load to be drawn by nobody until then. Behind this
 * boundary they arrive on the first opening, and the chord is still caught
 * from the first paint because the listener is the provider's.
 */
const CommandPalette = dynamic(() => import("./command-palette-dialog"), { ssr: false });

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

  // Fetched once the page is idle, so the first chord does not wait on the
  // network and what is typed straight after it lands in the palette. Still
  // outside the first load: nothing in the page's HTML names it.
  React.useEffect(() => {
    const load = () => void import("./command-palette-dialog");
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(load);
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(load, 2000);
    return () => clearTimeout(timer);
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
