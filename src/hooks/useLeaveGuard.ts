"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { useUnsavedWork } from "@/lib/api/react/unsaved-work";

/**
 * Whether a click on a link would take the operator somewhere else in this
 * panel — the one kind of leaving the guard can ask about in its own words.
 *
 * Pure, so it is held by a test rather than by a browser: a new tab, a
 * download, a modified click, another origin and a jump within the page all
 * leave this page's input where it is, and asking about them would be a
 * dialog in front of something that loses nothing.
 *
 * **So does another query on the same path.** The App Router re-renders the
 * page it is on rather than mounting a new one, so a record selected through
 * `?r=` or a tab kept in the URL keeps every draft on the page. Counting it as
 * leaving put the dialog in front of every row of the inbox the moment
 * one reply was half written.
 */
export function leavingHref(
  event: Pick<
    MouseEvent,
    "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented"
  >,
  anchor: Pick<HTMLAnchorElement, "href" | "target" | "hasAttribute">,
  here: string,
): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return null;
  const to = new URL(anchor.href, here);
  const from = new URL(here);
  if (to.origin !== from.origin) return null;
  if (to.pathname === from.pathname) return null;
  return `${to.pathname}${to.search}${to.hash}`;
}

/**
 * Asks before a page holding unsaved input is left.
 *
 * Three ways out, three answers:
 *
 * - **A link inside the panel** is caught in the capture phase and handed to
 *   `onAttempt` with a `proceed` that goes where it was going. The caller asks
 *   in the panel's own dialog, in the operator's language — the App Router has
 *   no way to block a navigation, so the click is what can be held.
 * - **A reload, a closed tab, a typed address** get the browser's own prompt
 *   through `beforeunload`. Its words are the browser's and cannot be changed;
 *   it is the only thing that can run there.
 * - **The session ending** is `useUnsavedWork`'s, which this also holds, so
 *   the refresh coordinator asks before a sign-in reload discards the input.
 *
 * Nothing is held while `dirty` is false, so a clean page costs nothing.
 */
export function useLeaveGuard(dirty: boolean, onAttempt: (proceed: () => void) => void): void {
  const router = useRouter();
  const latest = React.useRef(onAttempt);
  React.useEffect(() => {
    latest.current = onAttempt;
  });
  useUnsavedWork(dirty);

  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Still required by some engines for the prompt to appear at all.
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = leavingHref(event, anchor, window.location.href);
      if (href === null) return;
      event.preventDefault();
      event.stopPropagation();
      latest.current(() => router.push(href));
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, router]);
}
