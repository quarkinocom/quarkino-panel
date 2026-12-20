import * as React from "react";

import { cn } from "@/lib/cn";
import {
  type AspectRatioProp,
  aspectRatioValue,
  DEFAULT_ASPECT_RATIO,
} from "@/components/ui/aspect-ratio-value";

export interface AspectRatioProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * A named ratio, or the number only the server knows.
   *
   * Anything unusable — `NaN`, zero, negative, infinite — falls back to the
   * default rather than collapsing the box. `aspect-ratio-value.ts` says why.
   */
  ratio?: AspectRatioProp;
}

/**
 * A box that holds a fixed inline-to-block ratio, so what goes inside it takes
 * up its space before it arrives.
 *
 * The reason this is a component and not `aspect-video`:
 *
 * 1. **A utility class is a compile-time ratio.** `ratio={media.width /
 *    media.height}` — a grid reserving each thumbnail's own shape from what the
 *    server said — cannot be a class, and that is the case worth having.
 * 2. **A bare `aspect-ratio` does not guarantee the ratio holds.** The property
 *    gives a *preferred* block size; as a flex or grid item the automatic
 *    minimum size lets tall content push the box out, and the ratio quietly
 *    stops being true in exactly the layouts a media grid is built from. The
 *    inner layer below takes the content out of flow so there is nothing left
 *    to push with, and no caller has to know that.
 * 3. It is the one place the fallback for an unusable ratio can live.
 *
 * **It is not for text.** A ratio box has a fixed block size and Persian and
 * English are not the same length, so a sentence that fits in one is clipped in
 * the other. Content with dimensions of its own — an image, an embed, a canvas,
 * the `Skeleton` standing in for one — and nothing else.
 *
 * ```tsx
 * <AspectRatio ratio="16:9" className="rounded-control">
 *   {loaded ? <Image … className="size-full object-cover" /> : <Skeleton className="size-full" />}
 * </AspectRatio>
 * ```
 *
 * The `Skeleton` and the image it gives way to occupy exactly the same space,
 * which is the whole point: nothing on the page moves when the image lands.
 *
 * **One thing to know about the well.** `surface-sunken` is the same value as
 * `background` in both themes — #f9fafb and #101828, measured, not assumed — so
 * an empty box laid straight on a page reads as nothing at all. That is the
 * right tone on a card, which is where `MediaField` and `Avatar` put their own
 * wells; on a page background, give it a `border` through `className` or the
 * space it is reserving is invisible.
 */
export const AspectRatio = React.forwardRef<HTMLDivElement, AspectRatioProps>(function AspectRatio(
  { ratio = DEFAULT_ASPECT_RATIO, className, style, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      {...props}
      // The one value here a token cannot hold: it is a number the caller —
      // or the caller's backend — chose, resolved at render. `style` is spread
      // after so a consumer can still override, which is the same bargain
      // `className` strikes through `cn()`.
      style={{ aspectRatio: aspectRatioValue(ratio), ...style }}
      // `w-full` so the inline axis is definite and the block axis can be
      // derived from it; a consumer that wants a smaller box overrides it
      // through `cn()`. `overflow-hidden` both clips the child to whatever
      // radius the consumer put on this box and keeps content that ignores the
      // layer below from painting outside the shape.
      //
      // The background is the box's own, not a sibling's: an element carrying
      // a colour a contrast checker can find is the difference between a
      // measurable placeholder and one that reads as the page behind it.
      className={cn("bg-surface-sunken relative w-full overflow-hidden", className)}
    >
      {/*
       * Out of flow, so the ratio is the box's decision and not a negotiation
       * with its content. This is also what lets a child fill the box without
       * knowing its size — `size-full` works, and so does a child that sets
       * nothing at all.
       */}
      <div className="absolute inset-0">{children}</div>
    </div>
  );
});
