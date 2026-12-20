import * as React from "react";

import { cn } from "@/lib/cn";

/** The id the skip link points at. One page, one `<main>`, one target. */
export const MAIN_CONTENT_ID = "main-content";

/**
 * The page's main landmark, and the skip link's target.
 *
 * Every layout renders exactly one: the admin shell around the screen, the
 * sign-in pages around the form, and the not-found page around itself. It is
 * a component rather than a `<main>` written three times so the id and the
 * `tabIndex` cannot drift apart — `tabIndex={-1}` is what lets the skip link
 * move *focus* here rather than only scroll, so the next Tab lands on the
 * page's first control and not back in the sidebar.
 *
 * Inside it, a screen's own `<header>` — `ListShell`'s, `DetailShell`'s,
 * `DashboardGrid`'s — is a header and stops being a second page banner, which
 * is what each of them was while the shell had no `<main>` at all.
 *
 * No `"use client"`: the sign-in layout and the not-found page are server
 * components, and a constant exported from a client module reaches a server
 * one as a reference rather than as the string.
 */
export function MainContent({ className, ...props }: React.ComponentPropsWithoutRef<"main">) {
  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      // Programmatic focus, not a control: the landmark gets no ring of its
      // own. What the operator sees move is the page scrolling to it.
      className={cn("outline-none", className)}
      {...props}
    />
  );
}
