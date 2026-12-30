"use client";
import * as React from "react";

export type Visibility = "PUBLIC" | "INTERNAL";

/** A file beside the text: on its way, taken, or refused. */
export interface DraftFile {
  /** Its own here, before the server gives it one. */
  key: string;
  name: string;
  size: number;
  /** The server's id, once it has it. */
  id?: string;
  /** The scan has not cleared it yet; it may be sent all the same. */
  pending?: boolean;
  error?: string;
}

export interface Draft {
  text: string;
  visibility: Visibility;
  files: readonly DraftFile[];
  /** The canned reply the text came from. */
  cannedReplyId?: string;
  /** Why it was held back: somebody wrote meanwhile, or a file cannot be sent. */
  held?: { why: "stale" | "files"; message: string };
}

export const EMPTY_DRAFT: Draft = { text: "", visibility: "PUBLIC", files: [] };

/**
 * What is written and not sent, by conversation: going to another one and coming back
 * finds it again. Kept in memory alone, since it may quote a customer.
 */
const drafts = new Map<string, Draft>();
const listeners = new Set<() => void>();

export const draftOf = (id: string): Draft => drafts.get(id) ?? EMPTY_DRAFT;
export function changeDraft(id: string, change: (now: Draft) => Draft): void {
  const next = change(draftOf(id));
  if (next === EMPTY_DRAFT) drafts.delete(id);
  else drafts.set(id, next);
  for (const tell of listeners) tell();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useDraft = (id: string): Draft =>
  React.useSyncExternalStore(
    subscribe,
    () => draftOf(id),
    () => EMPTY_DRAFT,
  );
/** Whether anything at all is written and not sent. */
export const useAnyDraft = (): boolean =>
  React.useSyncExternalStore(
    subscribe,
    () => [...drafts.values()].some(({ text, files }) => text.trim() !== "" || files.length > 0),
    () => false,
  );
