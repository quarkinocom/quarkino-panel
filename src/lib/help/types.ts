/**
 * Guidance, as data.
 *
 * `help-and-onboarding` opens with the reason this file exists: without a
 * mechanism, guidance becomes hardcoded English sprinkled through components —
 * untranslatable, unmaintainable, and impossible to turn off. So no
 * explanatory copy lives in a component; it is authored here in keys and
 * rendered by a runtime that knows nothing about what it is explaining.
 *
 * **Quarkino does not serve this.** Guidance is authored locally. The shape below stays serialisable, so an
 * endpoint is possible later; nothing here is built for one.
 */

/** Where a coach mark sits, in logical terms. The runtime flips it if it must. */
export type StepPlacement = "block-start" | "block-end" | "inline-start" | "inline-end";

export interface TourStep {
  /**
   * A **registered anchor id**, never a CSS selector.
   *
   * A selector means a refactor that renames a class silently breaks a tour
   * and the coach mark points at nothing. An anchor is registered by the
   * component it marks, so a missing one is detectable rather than invisible.
   */
  target: string;
  titleKey: string;
  bodyKey: string;
  placement?: StepPlacement;
  /**
   * Skip silently when the anchor is absent.
   *
   * This exists because of capability filtering: not every operator sees every
   * control, and a step aimed at a button the session cannot see must skip,
   * not stall. Without it a tour is a demo rather than something that survives
   * contact with RBAC.
   */
  optional?: boolean;
}

export interface Tour {
  id: string;
  /**
   * Raise it and the tour becomes eligible again for people who saw the old
   * one. Without a version a screen can be redesigned and nobody is ever told.
   */
  version: number;
  titleKey: string;
  steps: TourStep[];
}

/** A reference entry in the help panel. Facts an operator returns for. */
export interface HelpTopic {
  id: string;
  titleKey: string;
  bodyKey: string;
}

/** Everything one screen's guidance consists of, in one place. */
export interface HelpRegistration {
  /** The screen's own id. A route, or whatever a fork keys screens by. */
  screen: string;
  tour?: Tour;
  topics?: HelpTopic[];
}

/** What has been seen, and at which version. */
export interface TourDismissal {
  tourId: string;
  version: number;
}

/**
 * Where dismissals live.
 *
 * A seam, and the limitation is worth stating rather than implying: with no
 * endpoint anywhere, "per user" means *per user on this browser* today. A fork
 * with somewhere to put it replaces one object — the same shape the saved-view
 * and palette stores took.
 */
export interface TourDismissalStore {
  read: () => TourDismissal[];
  dismiss: (tourId: string, version: number) => void;
  /** Forget one, so the help panel's "replay" actually replays. */
  reset: (tourId: string) => void;
}

/**
 * Should this tour run?
 *
 * Not seen at all, or seen at a lower version. The second is the whole point
 * of versioning: a tour rewritten for a redesigned screen reaches the people
 * who already saw the old one.
 */
export function shouldRun(tour: Tour, dismissals: readonly TourDismissal[]): boolean {
  const seen = dismissals.find((entry) => entry.tourId === tour.id);
  return !seen || seen.version < tour.version;
}

/**
 * The steps that can actually run, given which anchors exist.
 *
 * An optional step whose anchor is absent is dropped silently. A **required**
 * step whose anchor is absent is a defect, so it is dropped *and reported* —
 * a tour that quietly skips a step it was told to show is a tour nobody knows
 * is broken.
 */
export function resolveSteps(
  steps: readonly TourStep[],
  hasAnchor: (id: string) => boolean,
): { steps: TourStep[]; missing: string[] } {
  const resolved: TourStep[] = [];
  const missing: string[] = [];

  for (const step of steps) {
    if (hasAnchor(step.target)) {
      resolved.push(step);
      continue;
    }
    if (!step.optional) missing.push(step.target);
  }

  return { steps: resolved, missing };
}

/**
 * The physical side a logical placement lands on.
 *
 * `inline-end` is the right in a left-to-right panel and the left in a
 * right-to-left one — and the pointer follows the box. Kept here rather than
 * in the component because it is the piece most likely to be got wrong and the
 * easiest to test without rendering anything.
 */
export function physicalSide(
  placement: StepPlacement,
  direction: "ltr" | "rtl",
): "top" | "bottom" | "left" | "right" {
  switch (placement) {
    case "block-start":
      return "top";
    case "block-end":
      return "bottom";
    case "inline-start":
      return direction === "rtl" ? "right" : "left";
    case "inline-end":
      return direction === "rtl" ? "left" : "right";
  }
}

/** The opposite side, for when the preferred one does not fit on screen. */
export function flipSide(side: "top" | "bottom" | "left" | "right") {
  return ({ top: "bottom", bottom: "top", left: "right", right: "left" } as const)[side];
}
