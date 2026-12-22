"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { cn } from "@/lib/cn";
import { localTourDismissalStore } from "@/lib/help/local-store";
import { shouldRun, type HelpRegistration, type TourDismissalStore } from "@/lib/help/types";

/**
 * The coach marks, which run once for somebody new and then not again.
 *
 * The provider is in every page's shell, and the runner — the scrim, the
 * spotlight, the card and its placement — was in every first load for a tour
 * most loads never show. It arrives when a tour starts.
 */
const TourRunner = dynamic(() => import("./tour-runner"), { ssr: false });

interface HelpContextValue {
  /** Register a screen's guidance. One place per screen, mounted once. */
  register: (registration: HelpRegistration) => void;
  registration: HelpRegistration | null;
  /** Register an anchor by id, so a step can point at it. */
  registerAnchor: (id: string, element: HTMLElement | null) => void;
  unregisterAnchor: (id: string, element: HTMLElement) => void;
  anchor: (id: string) => HTMLElement | null;
  startTour: () => void;
  /** Forget the dismissal and run it again — the help panel's replay. */
  replayTour: () => void;
  hasTour: boolean;
  running: boolean;
}

const HelpContext = React.createContext<HelpContextValue | null>(null);

/** Null outside a provider, so a fork that has not mounted one is not broken. */
export function useHelp(): HelpContextValue | null {
  return React.useContext(HelpContext);
}

/**
 * A screen declaring what its guidance is.
 *
 * The registration is the whole mechanism a page touches. `help-and-onboarding`
 * is explicit about why: wiring a tour per page means every page wires it
 * slightly differently, and the fifth one forgets the dismissal handling.
 */
export function useRegisterHelp(registration: HelpRegistration | null) {
  const help = useHelp();
  const register = help?.register;

  React.useEffect(() => {
    if (registration && register) register(registration);
  }, [registration, register]);
}

export interface TourProviderProps {
  children: React.ReactNode;
  /** Where dismissals live. Per user on this browser until a fork has an endpoint. */
  store?: TourDismissalStore;
  /**
   * Run a screen's tour on arrival when it has not been seen.
   *
   * Off by default. A tour that starts itself is right for a first encounter
   * and wrong for a catalogue of components, and the choice belongs to the app
   * rather than to the mechanism.
   */
  autoStart?: boolean;
}

/**
 * The tour runtime, mounted once at the shell.
 *
 * Everything guidance-shaped goes through here: the anchor registry, the
 * dismissal store, and the coach marks themselves. A screen contributes
 * content and anchors and nothing else.
 */
export function TourProvider({
  children,
  store = localTourDismissalStore,
  autoStart = false,
}: TourProviderProps) {
  const [registration, setRegistration] = React.useState<HelpRegistration | null>(null);
  const [running, setRunning] = React.useState(false);
  /**
   * One id, possibly several elements.
   *
   * The panel renders its navigation twice — a sidebar above `lg` and a bar
   * below it — and both are the same tree, so both carry the same anchor. A
   * single-element map would have kept whichever registered last, which on a
   * phone is the sidebar that is translated off-canvas: the coach mark pointed
   * at something 250px to the side of the screen. Found by running the tour at
   * 375px wide.
   */
  const anchors = React.useRef(new Map<string, Set<HTMLElement>>());

  const register = React.useCallback((next: HelpRegistration) => {
    setRegistration((current) => (current?.screen === next.screen ? current : next));
  }, []);

  const registerAnchor = React.useCallback((id: string, element: HTMLElement | null) => {
    const set = anchors.current.get(id) ?? new Set<HTMLElement>();
    if (element) set.add(element);
    anchors.current.set(id, set);
  }, []);

  const unregisterAnchor = React.useCallback((id: string, element: HTMLElement) => {
    anchors.current.get(id)?.delete(element);
  }, []);

  /**
   * The registered element a reader can actually see.
   *
   * An element with no box, or one sitting entirely outside the viewport, is
   * not something to point at — it is off-canvas, collapsed, or hidden for
   * this operator. Returning it anyway is how a coach mark ends up indicating
   * empty space.
   */
  const anchor = React.useCallback((id: string) => {
    const candidates = anchors.current.get(id);
    if (!candidates) return null;
    for (const element of candidates) {
      const box = measurable(element)?.getBoundingClientRect();
      if (!box || box.width === 0 || box.height === 0) continue;
      if (box.right <= 0 || box.left >= window.innerWidth) continue;
      return element;
    }
    return null;
  }, []);

  const startTour = React.useCallback(() => setRunning(true), []);

  const replayTour = React.useCallback(() => {
    if (registration?.tour) store.reset(registration.tour.id);
    setRunning(true);
  }, [registration, store]);

  // Arrival, not render: the anchors have to exist before a step can point at
  // one, and a screen that has just mounted has not laid them out yet.
  const tour = registration?.tour;
  React.useEffect(() => {
    if (!autoStart || !tour) return;
    if (!shouldRun(tour, store.read())) return;
    const timer = setTimeout(() => setRunning(true), 400);
    return () => clearTimeout(timer);
  }, [autoStart, tour, store]);

  const value = React.useMemo(
    () => ({
      register,
      registration,
      registerAnchor,
      unregisterAnchor,
      anchor,
      startTour,
      replayTour,
      hasTour: !!registration?.tour,
      running,
    }),
    [
      register,
      registration,
      registerAnchor,
      unregisterAnchor,
      anchor,
      startTour,
      replayTour,
      running,
    ],
  );

  return (
    <HelpContext.Provider value={value}>
      {children}
      {running && tour && (
        <TourRunner
          tour={tour}
          anchor={anchor}
          onFinish={(completed) => {
            setRunning(false);
            // Skipping counts as seen. Somebody who skipped does not want it
            // again tomorrow — and the help panel's replay is how they get it
            // back, which is why dismissal is remembered but reversible.
            if (completed || true) store.dismiss(tour.id, tour.version);
          }}
        />
      )}
    </HelpContext.Provider>
  );
}

/**
 * An element a tour step can point at.
 *
 * Wrapping rather than a `ref` prop, so any component can be a target without
 * forwarding one — and so the id is declared next to the thing it names.
 */
export function TourAnchor({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  const help = useHelp();
  const register = help?.registerAnchor;
  const unregister = help?.unregisterAnchor;

  const ref = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      register?.(id, node);
      return () => unregister?.(id, node);
    },
    [id, register, unregister],
  );

  return (
    <div ref={ref} className={cn("contents", className)}>
      {children}
    </div>
  );
}

/**
 * The element a coach mark can actually measure.
 *
 * `TourAnchor` wraps its children in `display: contents`, deliberately, so
 * that marking something for a tour does not add a box to the layout. The
 * consequence is that the wrapper **has no box of its own** —
 * `getBoundingClientRect()` on it returns 0×0 at the origin, and the spotlight
 * landed in the top corner of the screen pointing at nothing while the card
 * sat flush against the viewport edge. Found by measuring the highlight rather
 * than looking at it: a 8×8 rect at (-4, -4) is not something the eye reads as
 * wrong on a dimmed page.
 *
 * So the measurement walks to the first child that has one.
 */
export function measurable(node: HTMLElement | null): HTMLElement | null {
  if (!node) return null;
  if (typeof window === "undefined") return node;
  return getComputedStyle(node).display === "contents"
    ? ((node.firstElementChild as HTMLElement | null) ?? node)
    : node;
}
