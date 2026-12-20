import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * A placeholder shaped like the thing that is coming.
 *
 * The rule that makes skeletons worth having: **shape it like the content**.
 * A grey rectangle where a table will be says only that something is missing.
 * Eight rows of five cells says what is arriving and stops the layout jumping
 * when it does.
 *
 * The pattern for building one is to copy the real markup and swap the text
 * for `Skeleton`, keeping the same spacing classes. If the skeleton and the
 * content disagree about their layout, the page moves on arrival — so the
 * skeleton lives next to the component it stands in for, not in a library of
 * generic shapes:
 *
 * ```tsx
 * // the content                        // its skeleton
 * <div className="flex gap-3">          <div className="flex gap-3">
 *   <Avatar />                            <Skeleton className="h-11 w-11 rounded-control" />
 *   <div className="space-y-1">           <div className="space-y-1">
 *     <p className="text-sm">{name}</p>     <Skeleton className="h-4 w-32" />
 *     <p className="text-xs">{email}</p>    <Skeleton className="h-3 w-48" />
 *   </div>                                </div>
 * </div>                                </div>
 * ```
 *
 * The pulse stops under `prefers-reduced-motion`; the placeholder stays, so
 * the layout it is holding open does not collapse.
 *
 * **A `<span>` drawn as a block, not a `<div>`.** A placeholder stands
 * where text is coming, and text goes in phrasing parents — a breadcrumb's
 * crumb, a button's label, a heading. A `<div>` there is a block element in a
 * phrasing parent, which each parser repairs its own way; `Breadcrumb` drew
 * twenty-seven of them while its trail loaded. `block` keeps every size class a
 * caller passes meaning what it meant on the `<div>`.
 */
export interface SkeletonProps extends React.ComponentPropsWithoutRef<"span"> {
  /**
   * How it says it is waiting. `pulse` fades the whole placeholder; `shimmer`
   * sweeps a band across it in the reading direction. One per screen:
   * the two side by side read as two different kinds of wait.
   */
  animation?: "pulse" | "shimmer";
}

export const Skeleton = React.forwardRef<HTMLSpanElement, SkeletonProps>(function Skeleton(
  { className, animation = "pulse", ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      // Decorative. The region announces its own busy state through
      // `aria-busy`; a screen reader reading out twelve placeholder boxes
      // would be noise on top of that.
      aria-hidden="true"
      {...props}
      className={cn(
        "bg-surface-raised rounded-control block",
        animation === "shimmer" ? "skeleton-shimmer" : "animate-pulse",
        className,
      )}
    />
  );
});

export interface SkeletonTextProps extends React.ComponentPropsWithoutRef<"span"> {
  lines?: number;
  animation?: SkeletonProps["animation"];
}

/**
 * Several lines of body text. The last line is short, because real paragraphs
 * do not end flush and a block of equal bars reads as a table.
 */
export const SkeletonText = React.forwardRef<HTMLSpanElement, SkeletonTextProps>(
  function SkeletonText({ className, lines = 3, animation, ...props }, ref) {
    return (
      // A span too, for the same reason: it is where a paragraph is coming.
      <span ref={ref} {...props} className={cn("block space-y-2", className)}>
        {Array.from({ length: lines }, (_, index) => (
          <Skeleton
            key={index}
            animation={animation}
            className={cn("h-3.5", index === lines - 1 ? "w-3/5" : "w-full")}
          />
        ))}
      </span>
    );
  },
);
