"use client";

import * as React from "react";

import { layoutOf, type DashboardWidget } from "@/lib/dashboard/types";
import type { DashboardLayoutStore } from "@/lib/dashboard/store";

/**
 * Arranging, applied at once and put back when the save fails.
 *
 * The design in one sentence: **an optimistic update with no rollback is a
 * lie with better latency.** Moving a tile has to feel immediate — an operator
 * pressing "later" four times cannot wait for four round trips — but the tile
 * that moved and did not save is a tile that will be somewhere else after the
 * next reload, and nothing on screen said so. So the arrangement before the
 * change is kept, and a rejected save restores it.
 *
 * Restores **the arrangement before this change**, not the last one the server
 * confirmed. Two presses in flight and a failure on the first would otherwise
 * discard the second press as well, which the operator did not ask for and did
 * not see fail.
 *
 * ## What it announces, and why it is a key rather than a sentence
 *
 * Every action is announced, because the arrange controls move a card that a
 * screen-reader user is not looking at: "move later" that says nothing is a
 * button whose entire effect is invisible. The hook returns `{ key, values }`
 * and never a string, the rule `SchemaForm`'s validation already follows — a
 * sentence built here would be an English one, and every word a person reads
 * comes from `messages/*.json`.
 */
export interface Announcement {
  key: string;
  values?: Record<string, string | number>;
  /** Bumped on every announcement so an identical message announces twice. */
  nonce: number;
}

export interface Arrangement {
  widgets: readonly DashboardWidget[];
  /** Apply an arrangement produced by `moveWidget`, `resizeWidget`, `overrideWidget`, … */
  apply: (next: DashboardWidget[], announce: Omit<Announcement, "nonce">) => void;
  saving: boolean;
  announcement: Announcement | null;
}

export function useArrangement(
  initial: readonly DashboardWidget[],
  store: DashboardLayoutStore | undefined,
): Arrangement {
  const [widgets, setWidgets] = React.useState<readonly DashboardWidget[]>(initial);
  const [saving, setSaving] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState<Announcement | null>(null);
  // A counter and not a timestamp: two presses inside one millisecond are two
  // announcements, and `Date.now()` would collapse them into one that never
  // re-announces.
  const nonce = React.useRef(0);

  // The server is the source of truth. When a fresh dashboard arrives — a hard
  // refresh, a range change — it replaces what is here rather than losing to a
  // stale optimistic copy.
  //
  // React's own "adjusting state when props change", a guarded setState in the
  // render body, and it is the *only* legal spelling in this repo: the effect
  // version is `react-hooks/set-state-in-effect` and the ref version is
  // `react-hooks/refs` twice over. It is also the correct one here rather than
  // merely the permitted one — an effect would render one frame of the old
  // arrangement after the new dashboard had already arrived.
  const [seen, setSeen] = React.useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setWidgets(initial);
  }

  const say = React.useCallback((next: Omit<Announcement, "nonce">) => {
    nonce.current += 1;
    setAnnouncement({ ...next, nonce: nonce.current });
  }, []);

  const apply = React.useCallback(
    (next: DashboardWidget[], announce: Omit<Announcement, "nonce">) => {
      const before = widgets;
      setWidgets(next);
      say(announce);

      if (!store) return;
      setSaving(true);
      store
        .save(layoutOf(next))
        .catch(() => {
          setWidgets(before);
          // A different announcement, and an assertive one: the first was a
          // confirmation the operator asked for, this one contradicts it and
          // they are no longer expecting to be told anything.
          say({ key: "arrange-failed" });
        })
        .finally(() => setSaving(false));
    },
    [say, store, widgets],
  );

  return { widgets, apply, saving, announcement };
}
