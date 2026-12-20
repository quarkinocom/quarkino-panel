"use client";

import { useSyncExternalStore } from "react";

import { resolveChord, type ResolvedChord } from "@/lib/chords";

/**
 * Which platform this is, answered after mount and never on the server.
 *
 * `navigator` does not exist while rendering on the server, so the HTML has to
 * commit to one answer for everybody and the client corrects it. Guessing in
 * the HTML is a hydration mismatch, and React complains — the one time this
 * repo shipped a badge that rendered one glyph in the HTML and another after
 * hydration, the mismatch stayed wrong for the whole page (the longer
 * version of that story).
 *
 * Not Ctrl because Ctrl is more likely, but because the server cannot know and
 * something has to be in the first paint. The correction is one render.
 */
const subscribe = () => () => {};
const isMacHere = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function useIsMac(): boolean {
  return useSyncExternalStore(subscribe, isMacHere, () => false);
}

/**
 * A chord written once, drawn and announced for the platform it is on.
 *
 * Write `Mod` and let this decide: it is what ProseMirror binds and what a Mac
 * resolves to Cmd. See `src/lib/chords.ts` for why the printed half and the
 * `aria-keyshortcuts` half are computed together rather than declared twice.
 */
export function useChord(chord: string): ResolvedChord {
  return resolveChord(chord, useIsMac());
}
