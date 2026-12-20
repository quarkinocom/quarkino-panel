import * as React from "react";

/**
 * The measured, moving indicator `ToggleGroup` and `Tabs` share.
 *
 * One implementation with two callers, on `ICON_HALO`'s terms: written twice,
 * the copy that drifts is the one somebody notices last. What differs between
 * them is only which child counts as chosen — `data-state="on"` for a toggle,
 * `data-state="active"` for a tab — and what the indicator is painted with,
 * which stays in each component.
 *
 * **Measured rather than computed.** The arithmetic version — index times a
 * share of the width — is right only while every item is the same width, and
 * that is true of a segmented tray and of neither a toggle row nor a line of
 * tabs.
 *
 * Nothing animates in JavaScript. The indicator carries a CSS transition, so
 * the global `prefers-reduced-motion` block switches the movement off with
 * everything else and the indicator simply appears at its new place.
 */

/** Where the indicator has to be, in logical coordinates of the container's padding box. */
export interface IndicatorBox {
  inlineStart: number;
  blockStart: number;
  inlineSize: number;
  blockSize: number;
}

/** What `indicatorBox` needs to know about the container, beyond two rectangles. */
export interface ContainerFrame {
  rtl: boolean;
  /** `scrollLeft` — negative in a right-to-left scroller, per the current spec. */
  scrollLeft: number;
  scrollTop: number;
  /** The container's own start borders, which a rectangle includes and an inset does not. */
  borderInlineStart: number;
  borderBlockStart: number;
}

type Rect = Pick<DOMRect, "left" | "right" | "top" | "width" | "height">;

/**
 * The chosen item's box, as an absolutely positioned child of the container
 * would need it.
 *
 * Three corrections on the plain difference of two rectangles, each of which
 * was a defect or would have been:
 *
 * - **Logical.** In a right-to-left container the start edge is the right one,
 *   so the offset is taken from there and set through `inset-inline-start`. A
 *   physical `translateX` looks right in every screenshot and is backwards in
 *   Persian.
 * - **The border.** A rectangle is the border box and an inset is measured from
 *   the padding box, so a 1px tray border put `ToggleGroup`'s pill 1px off on
 *   both axes from the day it was written — below any screenshot's tolerance.
 * - **The scroll.** A tab list scrolls, and an absolute child of a scroller is
 *   placed in the *content*, which moves under the rectangle. Adding the scroll
 *   back makes the box a property of the content, so the indicator scrolls with
 *   its tab and nothing has to re-measure on a scroll event.
 */
export function indicatorBox(container: Rect, item: Rect, frame: ContainerFrame): IndicatorBox {
  const visualStart = frame.rtl ? container.right - item.right : item.left - container.left;
  return {
    inlineStart: visualStart - frame.borderInlineStart + Math.abs(frame.scrollLeft),
    blockStart: item.top - container.top - frame.borderBlockStart + frame.scrollTop,
    inlineSize: item.width,
    blockSize: item.height,
  };
}

const same = (a: IndicatorBox, b: IndicatorBox) =>
  a.inlineStart === b.inlineStart &&
  a.blockStart === b.blockStart &&
  a.inlineSize === b.inlineSize &&
  a.blockSize === b.blockSize;

/**
 * Watches `ref`'s children for the one matching `chosen`, and returns its box.
 *
 * `null` until measured, and whenever anything other than exactly one child
 * matches — which is what lets each caller keep painting the chosen item
 * itself until the indicator exists, so the server's HTML and the first frame
 * still show it as chosen (criterion 2).
 */
export function useIndicatorBox(
  enabled: boolean,
  chosen: string,
): { ref: React.MutableRefObject<HTMLDivElement | null>; box: IndicatorBox | null } {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [box, setBox] = React.useState<IndicatorBox | null>(null);

  // `useLayoutEffect`, so the first measurement lands in the same paint as the
  // caller's suppression of the item's own marking. A `useEffect` here would
  // show one frame with neither.
  React.useLayoutEffect(() => {
    const container = ref.current;
    if (!enabled || !container) {
      setBox(null);
      return;
    }

    const measure = () => {
      /**
       * Anything but exactly one match draws nothing.
       *
       * A toggle group of `type="multiple"` is the obvious case, and a
       * single-choice group that has been emptied — which Radix allows — the
       * other. There is **no** transient to protect against between the
       * outgoing item turning off and the incoming one on: one
       * `MutationObserver` callback carries both changes.
       */
      const matches = container.querySelectorAll<HTMLElement>(chosen);
      const only = matches.length === 1 ? matches[0] : undefined;
      if (only === undefined) {
        setBox(null);
        return;
      }
      const style = getComputedStyle(container);
      const next = indicatorBox(container.getBoundingClientRect(), only.getBoundingClientRect(), {
        rtl: style.direction === "rtl",
        scrollLeft: container.scrollLeft,
        scrollTop: container.scrollTop,
        borderInlineStart: parseFloat(style.borderInlineStartWidth) || 0,
        borderBlockStart: parseFloat(style.borderBlockStartWidth) || 0,
      });
      // A fresh object every measurement would re-render every item through
      // context, and a `ResizeObserver` that re-renders on its own output is
      // how a measurement loop starts.
      setBox((previous) => (previous && same(previous, next) ? previous : next));
    };

    measure();

    // Radix writes `data-state` on the item it changes, so this catches a
    // change whether the value is controlled by a caller or kept by Radix.
    const states = new MutationObserver(measure);
    states.observe(container, { subtree: true, attributes: true, attributeFilter: ["data-state"] });

    // A width can change with no state change at all: the web font arrives, the
    // container narrows, a label is translated. The buttons are observed rather
    // than every child, because the indicator is a child too and observing it
    // would resize it in response to its own resize. jsdom has no
    // `ResizeObserver`, and a measurement that is merely less eager without one
    // is better than a component that throws where it is rendered for a test.
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    sizes?.observe(container);
    container.querySelectorAll("button").forEach((button) => sizes?.observe(button));

    return () => {
      states.disconnect();
      sizes?.disconnect();
    };
  }, [enabled, chosen]);

  return { ref, box };
}
