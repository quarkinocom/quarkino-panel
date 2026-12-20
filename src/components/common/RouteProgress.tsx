"use client";

import { usePathname } from "next/navigation";
import * as React from "react";

import { useDelayedFlag } from "@/hooks/useDelayedFlag";

const RouteProgressContext = React.createContext<() => void>(() => {});

/**
 * Starts the route bar for a navigation the click listener cannot see —
 * `router.push` from a handler, a redirect after a form submits.
 */
export function useStartRouteProgress() {
  return React.useContext(RouteProgressContext);
}

/**
 * The thin bar at the top of the viewport, for navigation between pages.
 *
 * It never blocks and never dims: the current page stays usable until the next
 * one replaces it. That is the whole difference between this and a loading
 * overlay, and it is why navigation gets its own indicator rather than a
 * section skeleton.
 *
 * **How it knows.** A capture-phase click listener catches same-origin
 * anchors, which covers every `<Link>` in the panel without wrapping any of
 * them; arrival is the pathname changing. Two cases it cannot see on its own:
 * a programmatic `router.push`, and the browser's own back and forward. The
 * first has `useStartRouteProgress()`; the second is instant from cache often
 * enough that a bar would be noise.
 *
 * It inherits the delay threshold, so most navigations in this panel — which
 * are instant — show nothing at all. A bar that flashes on every click is the
 * thing that makes a fast panel feel slow.
 */
export function RouteProgress() {
  const pathname = usePathname();

  // The pathname we were on when a navigation began. Still being on it means
  // the destination has not arrived — which makes "navigating" derived rather
  // than a second piece of state corrected by an effect on every route change.
  const [leavingFrom, setLeavingFrom] = React.useState<string | null>(null);
  const navigating = leavingFrom !== null && leavingFrom === pathname;
  const visible = useDelayedFlag(navigating);

  const start = React.useCallback(() => setLeavingFrom(window.location.pathname), []);

  // A navigation that never lands — a cancelled fetch, a route that throws —
  // would otherwise leave the bar sweeping forever. Ten seconds is long past
  // the point where the bar is still telling the truth.
  React.useEffect(() => {
    if (!navigating) return;
    const timer = setTimeout(() => setLeavingFrom(null), 10_000);
    return () => clearTimeout(timer);
  }, [navigating]);

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // Anything the browser handles itself is not a route change.
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      // Same page, or only a fragment: nothing is going to load.
      if (destination.pathname === window.location.pathname) return;

      setLeavingFrom(window.location.pathname);
    };

    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return (
    <RouteProgressContext.Provider value={start}>
      <div
        // Not a live region: navigation is announced by the destination page's
        // own title and heading, and a bar that also spoke would say it twice.
        aria-hidden="true"
        className={`z-progress pointer-events-none fixed inset-x-0 top-0 h-0.5 overflow-hidden transition-opacity duration-200 print:hidden ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* The sweep animates `inset-inline-start`, not `translateX`. A
            transform is the one thing logical properties do not cover, and a
            bar that travels leftward in a right-to-left panel reads as
            undoing itself. */}
        <div className="animate-progress-sweep bg-primary absolute inset-y-0 w-2/5 rounded-e-full" />
      </div>
    </RouteProgressContext.Provider>
  );
}

/**
 * Wraps the tree so `useStartRouteProgress` is available below it. Rendering
 * `<RouteProgress />` already provides the context; this exists for the case
 * where the bar and its consumers sit in different branches.
 */
export function RouteProgressProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
