import * as React from "react";

import { cn } from "@/lib/cn";

export interface SpinnerProps extends React.ComponentPropsWithoutRef<"span"> {
  /** `xs` is 12px, for inside a small button or a chip. */
  size?: "xs" | "sm" | "md" | "lg";
  /**
   * What the spinner is waiting for. Omit inside a control that already says
   * so — a button announcing `aria-busy` does not need the spinner to repeat
   * it, and two announcements for one wait is worse than none.
   */
  label?: string;
  /**
   * Draw the label beside the glyph as well as announcing it.
   *
   * For a wait that is the subject of the region it sits in — a panel that is
   * loading and has nothing else to say. Inside a control that already names
   * the wait it is a second copy of the same words.
   */
  showLabel?: boolean;
}

const sizes = { xs: "h-3 w-3", sm: "h-3.5 w-3.5", md: "h-5 w-5", lg: "h-8 w-8" } as const;

/**
 * The one indeterminate glyph. Every other indicator composes it.
 *
 * It is never the whole answer to "we are busy" — the decision table in
 * `loading-and-feedback` says which of the five situations you are in, and a
 * spinner alone is the right answer to none of them. It goes inside a button,
 * beside a refreshing value, or in the corner of a section.
 *
 * The rotation stops under `prefers-reduced-motion` through the global rule in
 * `globals.css`; the ring stays, so the fact of waiting survives the loss of
 * the movement.
 */
export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(function Spinner(
  { className, size = "md", label, showLabel = false, ...props },
  ref,
) {
  const drawn = showLabel && label !== undefined;
  return (
    <span
      ref={ref}
      role={label ? "status" : undefined}
      // A drawn label names the region by being in it; `aria-label` as well
      // would be the same words twice.
      aria-label={drawn ? undefined : label}
      aria-hidden={label ? undefined : true}
      {...props}
      className={cn(
        "inline-flex shrink-0",
        drawn && "text-foreground-muted items-center gap-2 text-sm",
        className,
      )}
    >
      {/* Always hidden, and only visible once the labelled mode was rendered
          in the catalogue: the wrapper is `aria-hidden` when there is
          no label, so the glyph disappeared with it — but *with* a label the
          wrapper is a named `status` and Chromium was exposing this svg inside
          it as an unnamed `img`. A nameless image inside a region that already
          says what it is waiting for is noise in the tree. */}
      <svg
        aria-hidden="true"
        className={cn("animate-spin", sizes[size])}
        viewBox="0 0 24 24"
        fill="none"
      >
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2" />
        <path
          d="M22 12a10 10 0 0 0-10-10"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {drawn && <span>{label}</span>}
    </span>
  );
});
