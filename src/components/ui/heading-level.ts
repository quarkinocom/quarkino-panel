import * as React from "react";

/**
 * Which heading level a component's title takes: **the level where it sits**
 *.
 *
 * A titled component used to decide in one of two wrong ways. `Alert` wrote an
 * `<h4>` and `DashboardGrid` an `<h2>` whatever they were placed under, so each
 * broke the outline everywhere but one depth — `Alert` skipped a level in every
 * catalogue cell. `EmptyState` and `ErrorState` drew their title as a styled
 * `<p>`, so heading navigation never found "No records yet" at all. Neither
 * component can know the right level, because the same box lands under a
 * list's `<h1>`, inside a card, and inside a popover.
 *
 * So the level is context. **A component that draws a heading provides one
 * level deeper to what is inside it; a titled component reads the level it is
 * given, and a `level` prop overrides it.** With no provider the answer is 2:
 * directly under the page's `<h1>`, which is where `PageBreadcrumb`, `ListShell`
 * and `DetailShell` put one.
 *
 * A surface that portals — a dialog, a sheet, a popover's panel — starts again
 * at 3 under its own `<h2>`, whatever its trigger sat under. React context
 * flows through a portal from the trigger's position, but the surface is
 * appended to the end of the document, and its outline is its own.
 */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

const TAGS: Record<HeadingLevel, HeadingTag> = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
  5: "h5",
  6: "h6",
};

/** Any number to a level HTML has: below 1 is 1, and past 6 is 6. */
export function clampHeadingLevel(level: number): HeadingLevel {
  const whole = Math.round(level);
  if (!(whole >= 2)) return 1;
  if (whole === 2) return 2;
  if (whole === 3) return 3;
  if (whole === 4) return 4;
  if (whole === 5) return 5;
  return 6;
}

export function headingTag(level: number): HeadingTag {
  return TAGS[clampHeadingLevel(level)];
}

const HeadingLevelContext = React.createContext<HeadingLevel>(2);

/** The level a title placed here takes. */
export function useHeadingLevel(): HeadingLevel {
  return React.useContext(HeadingLevelContext);
}

export interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  /** Overrides the level where it sits. */
  level?: number;
  /** A prop in React 19, so it reaches the element through `createElement` below. */
  ref?: React.Ref<HTMLHeadingElement>;
}

/**
 * A heading at the level where it sits, or at `level`.
 *
 * One static component rather than `const Tag = headingTag(useHeadingLevel())`
 * at each call site: the React compiler's `static-components` rule refuses a
 * component type computed during render from a hook, and it is right that a
 * value read from context is not a component identity.
 */
export function Heading({ level, ...props }: HeadingProps) {
  const here = useHeadingLevel();
  return React.createElement(headingTag(level ?? here), props);
}

/**
 * Everything inside takes `level`. Given `nested` instead, one deeper than
 * where this sits — what a component with its own heading wraps its body in.
 */
export function HeadingLevelProvider({
  level,
  children,
}: {
  level: HeadingLevel | "nested";
  children: React.ReactNode;
}) {
  const current = useHeadingLevel();
  const value = level === "nested" ? clampHeadingLevel(current + 1) : level;
  return React.createElement(HeadingLevelContext.Provider, { value }, children);
}
