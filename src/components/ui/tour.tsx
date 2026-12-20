"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { createPortal } from "react-dom";

import { usePortalContainer } from "@/components/ui/portal-container";
import { Button } from "@/components/ui/button";
import { spotlightFrame } from "@/components/ui/tour-spotlight";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useDirection } from "@radix-ui/react-direction";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { localTourDismissalStore } from "@/lib/help/local-store";
import {
  flipSide,
  physicalSide,
  resolveSteps,
  shouldRun,
  type HelpRegistration,
  type Tour,
  type TourDismissalStore,
  type TourStep,
} from "@/lib/help/types";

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

const GAP = 12;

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
function measurable(node: HTMLElement | null): HTMLElement | null {
  if (!node) return null;
  if (typeof window === "undefined") return node;
  return getComputedStyle(node).display === "contents"
    ? ((node.firstElementChild as HTMLElement | null) ?? node)
    : node;
}

function TourRunner({
  tour,
  anchor,
  onFinish,
}: {
  tour: Tour;
  anchor: (id: string) => HTMLElement | null;
  onFinish: (completed: boolean) => void;
}) {
  const t = useTranslations("help");
  const locale = useLocale();
  // The provider the locale feeds, rather than the locale's table.
  const direction = useDirection();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const portalContainer = usePortalContainer();

  const [index, setIndex] = React.useState(0);
  const [box, setBox] = React.useState<DOMRect | null>(null);
  /**
   * The corner of the thing being pointed at, so the spotlight is concentric
   * with it rather than with a guess.
   *
   * It was `rounded-control` — 6px, whatever the target was. A tour points at
   * whatever a screen registered: a button (6), a card (12), a bar (8). A
   * 6px ring across a 12px corner is that defect exactly, and no scanner
   * can see it because `rounded-control` is a legal role.
   *
   * The arithmetic is in `tour-spotlight.ts`, where a test can hold it.
   */
  const [radius, setRadius] = React.useState(0);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);

  const { steps, missing } = React.useMemo(
    () => resolveSteps(tour.steps, (id) => !!anchor(id)),
    [tour.steps, anchor],
  );

  // A required anchor that is not there is a defect in the tour, not in the
  // screen. Reported once, loudly, in development only — a coach mark pointing
  // at nothing is otherwise invisible until somebody reports it.
  React.useEffect(() => {
    if (missing.length > 0 && process.env.NODE_ENV !== "production") {
      console.error(
        `Tour "${tour.id}" targets anchors that do not exist: ${missing.join(", ")}. ` +
          `Mark the step optional if it may legitimately be absent for some operators.`,
      );
    }
  }, [missing, tour.id]);

  const step: TourStep | undefined = steps[index];
  const target = step ? measurable(anchor(step.target)) : null;

  // Remembered on the way in and restored on the way out. A tour that leaves
  // focus wherever the last button was has moved the keyboard user somewhere
  // they did not ask to be.
  React.useEffect(() => {
    returnTo.current = document.activeElement as HTMLElement | null;
    return () => {
      const opener = returnTo.current;
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  // The target's geometry, re-read on scroll and resize because the page under
  // a coach mark keeps moving.
  React.useEffect(() => {
    if (!target) return;
    const measure = () => {
      setBox(target.getBoundingClientRect());
      // Read rather than mapped: the target is somebody else's element and
      // the roles are a *class* decision, so the only honest source is what
      // the browser resolved. A re-brand moves this, and a re-brand is a page
      // load.
      setRadius(Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0);
    };
    measure();
    target.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [target, reducedMotion]);

  /**
   * Focus the step, so the announcement lands and the buttons are one Tab away.
   *
   * On a macrotask rather than synchronously, because of what launches a tour:
   * the help panel is a Radix Sheet, and closing one restores focus to its own
   * trigger as part of the close. Focusing in the effect body put the card
   * first and the Sheet second, and the operator ended up back on the Help
   * button with a coach mark they could not reach. Found by replaying a tour
   * from the panel and reading `document.activeElement`.
   */
  React.useEffect(() => {
    const timer = setTimeout(() => cardRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [index]);

  if (!step || steps.length === 0) return null;

  const last = index === steps.length - 1;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onFinish(false);
    }
  };

  // Direction decides the side; fit decides whether it survives.
  const preferred = physicalSide(step.placement ?? "block-end", direction);
  const side = box ? sideThatFits(preferred, box) : preferred;
  const position = box ? cardPosition(side, box) : { top: "50%", insetInlineStart: "50%" };

  const content = (
    <>
      {/* Not a modal: it dims and it points, and it never intercepts a click.
          A tour that must be finished before work can start is a modal wearing
          a costume. */}
      <div className="z-overlay bg-overlay pointer-events-none fixed inset-0" aria-hidden="true" />

      {box && (
        <div
          aria-hidden="true"
          className="z-overlay ring-primary pointer-events-none fixed ring-2 ring-offset-2"
          style={{
            ...spotlightFrame(box, radius),
            // Cutting the scrim out of the highlight is what makes it a
            // spotlight rather than a border on a dimmed page.
            boxShadow: "0 0 0 9999px var(--color-overlay)",
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={`tour-title-${index}`}
        aria-describedby={`tour-body-${index}`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        style={position}
        className={cn(
          "z-palette border-border bg-surface shadow-theme-lg fits-viewport rounded-surface fixed w-80 border p-4",
          "focus-visible:outline-ring focus-visible:outline-2",
          !reducedMotion && "transition-position duration-200",
        )}
      >
        {/* The position is announced, not only drawn: "2 of 5" is part of what
            a screen reader hears when the step appears. */}
        <p className="text-theme-xs text-foreground-subtle">
          {t("step-of", { step: index + 1, total: steps.length })}
        </p>
        <h2 id={`tour-title-${index}`} className="text-theme-sm text-foreground mt-1 font-semibold">
          {t(step.titleKey)}
        </h2>
        <p id={`tour-body-${index}`} className="text-theme-sm text-foreground-muted mt-1">
          {t(step.bodyKey)}
        </p>

        {/* The highlighted thing is described, because a spotlight means
            nothing to a screen reader. */}
        <p className="sr-only">{t("highlighting", { target: t(step.titleKey) })}</p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => onFinish(false)}>
            {t("skip")}
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={index === 0}
              onClick={() => setIndex((current) => Math.max(0, current - 1))}
            >
              {t("back")}
            </Button>
            <Button
              size="sm"
              onClick={() => (last ? onFinish(true) : setIndex((current) => current + 1))}
            >
              {last ? t("done") : t("next")}
            </Button>
          </div>
        </div>

        <span className="sr-only" aria-live="polite">
          {t("step-of", { step: index + 1, total: steps.length })} — {t(step.titleKey)}
        </span>
        <span className="sr-only">{formatNumber(steps.length, { locale })}</span>
      </div>
    </>
  );

  // Into the layer root, so no ancestor stacking context can trap the scrim.
  return portalContainer ? createPortal(content, portalContainer) : content;
}

function sideThatFits(side: "top" | "bottom" | "left" | "right", box: DOMRect) {
  const room = {
    top: box.top,
    bottom: window.innerHeight - box.bottom,
    left: box.left,
    right: window.innerWidth - box.right,
  };
  // 200px is the card's own height plus the gap — below that it would be
  // half off screen, and flipping is better than clamping into the target.
  return room[side] < 200 && room[flipSide(side)] >= 200 ? flipSide(side) : side;
}

function cardPosition(
  side: "top" | "bottom" | "left" | "right",
  box: DOMRect,
): React.CSSProperties {
  switch (side) {
    case "top":
      return { top: Math.max(GAP, box.top - GAP), left: box.left, transform: "translateY(-100%)" };
    case "bottom":
      return { top: box.bottom + GAP, left: box.left };
    case "left":
      return { top: box.top, left: Math.max(GAP, box.left - GAP), transform: "translateX(-100%)" };
    case "right":
      return { top: box.top, left: box.right + GAP };
  }
}
