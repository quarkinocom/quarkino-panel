"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { cn } from "@/lib/cn";
import {
  clampFraction,
  fractionAfterDrag,
  fractionAfterStep,
  percentOf,
  type SplitFraction,
} from "@/lib/split/geometry";

export interface SplitViewProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onChange"> {
  /** The pane on the inline start, or on top when vertical. */
  start: React.ReactNode;
  end: React.ReactNode;
  /**
   * What each pane is called.
   *
   * Required, and translated by the caller because only the caller knows: the
   * divider's accessible name is built from them, and "Resize" on its own tells
   * a screen-reader user which of nothing.
   */
  names: { start: string; end: string };
  /** Where the divider sits, as the first pane's fraction of the whole. */
  size?: SplitFraction;
  defaultSize?: SplitFraction;
  onSizeChange?: (size: SplitFraction) => void;
  orientation?: "horizontal" | "vertical";
  /**
   * Which shape to draw, when the container query is not the right judge.
   *
   * `"auto"` measures the split's own width — the honest default. `"split"` and
   * `"stacked"` are for a surface that already knows: a caller rendering into a
   * column it sized itself, and the catalogue, which draws every cell at about
   * 296px and would otherwise photograph the stacked shape under four headings
   * and never draw a divider at all. `FilterBar`'s `layout` prop is the
   * precedent and is why it exists.
   */
  layout?: "auto" | "split" | "stacked";
  /** How small either pane may get, as fractions. */
  min?: SplitFraction;
  max?: SplitFraction;
}

/**
 * Two panes that share a length, and a divider somebody moves.
 *
 * ## Why this carries no dependency
 *
 * `react-resizable-panels` is what the source block reached for — MIT, no
 * dependencies, 15.1 KB gzipped — and it is refused on one specific ground
 * rather than on budget. Its key handling, read out of the shipped bundle, is
 * `ArrowLeft → −5` and `ArrowRight → +5` with no test for direction anywhere,
 * and `direction` appears in that bundle twice, both times in a comment about
 * `touchAction`. In a right-to-left panel the first pane is on the *right*, so
 * the divider walks the wrong way under `fa`. Wrapping it to invert the keys
 * would be paying 15 KB to fight the library on the one axis this base exists
 * to get right, for what is a flex row, a separator and a percentage.
 *
 * ## Where the direction is decided
 *
 * `getComputedStyle(node).direction`, read on the element at the moment of the
 * gesture — `Carousel`, `ToggleGroup`, `Toolbar` and `Window` all do this and
 * it is the right one here for a reason beyond consistency: it reads the
 * *element's own* direction, so a caller that wraps a subtree in `dir` and the
 * catalogue's own LTR/RTL switch both reach it, where a locale lookup reaches
 * neither.
 *
 * ## Below `lg` it stacks
 *
 * *Reshape, never shrink.* A 320 px phone does not host two panes, and the
 * divider is **absent** there rather than disabled — a control that is drawn
 * and will not work is still an offer.
 */
export const SplitView = React.forwardRef<HTMLDivElement, SplitViewProps>(function SplitView(
  {
    start,
    end,
    names,
    size,
    defaultSize = 0.5,
    onSizeChange,
    orientation = "horizontal",
    layout = "auto",
    min = 0.2,
    max = 0.8,
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("split");
  const vertical = orientation === "vertical";
  const container = React.useRef<HTMLDivElement | null>(null);
  const [uncontrolled, setUncontrolled] = React.useState<SplitFraction>(defaultSize);
  const fraction = clampFraction(size ?? uncontrolled, { length: 1, min, max });

  const ids = React.useId();
  const startId = `${ids}-start`;
  const endId = `${ids}-end`;

  // The gesture's own state, in a ref rather than in `useState`: it changes on
  // every pointer move and nothing renders from it, so a state update per move
  // would re-render both panes at pointer rate to draw a number they do not use.
  const gesture = React.useRef<{ from: SplitFraction; at: number; rtl: boolean } | null>(null);

  const commit = (next: SplitFraction) => {
    if (size === undefined) setUncontrolled(next);
    onSizeChange?.(next);
  };

  const bounds = () => ({
    length: vertical
      ? (container.current?.getBoundingClientRect().height ?? 0)
      : (container.current?.getBoundingClientRect().width ?? 0),
    min,
    max,
  });

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // Primary button only. A right-click on a divider opens a context menu, and
    // capturing it means the menu opens over a panel that is now dragging.
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      from: fraction,
      at: vertical ? event.clientY : event.clientX,
      rtl: getComputedStyle(event.currentTarget).direction === "rtl",
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const held = gesture.current;
    if (!held) return;
    const delta = (vertical ? event.clientY : event.clientX) - held.at;
    commit(fractionAfterDrag(held.from, delta, bounds(), { rtl: held.rtl, vertical }));
  };

  const endGesture = (event: React.PointerEvent<HTMLDivElement>) => {
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    // Which physical key means *toward the start* is a fact about the writing
    // direction, and it is settled here rather than in the geometry, which
    // never learns that a key was pressed at all.
    const towardStart = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    const towardEnd = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";

    if (event.key === towardStart || event.key === towardEnd) {
      event.preventDefault();
      commit(fractionAfterStep(fraction, event.key === towardEnd ? "end" : "start", bounds()));
    } else if (event.key === "Home") {
      event.preventDefault();
      commit(clampFraction(0, bounds()));
    } else if (event.key === "End") {
      event.preventDefault();
      commit(clampFraction(1, bounds()));
    } else if (event.key === "Enter") {
      // Back to where it started. A divider dragged to a place somebody
      // regrets is otherwise a divider they have to drag back by hand.
      event.preventDefault();
      commit(clampFraction(defaultSize, bounds()));
    }
  };

  const percent = percentOf(fraction);
  const stacked = layout === "stacked";
  const always = layout === "split" || vertical;

  return (
    <div
      ref={(node) => {
        container.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      {...props}
      // A **container** query and not a breakpoint, which is `DashboardGrid`'s
      // and `SummaryStrip`'s reasoning one step along: a split in a 300px
      // column on a 2560px monitor has room for one pane, and the viewport does
      // not know that while the split does. `@2xl` is 42rem — two 21rem panes,
      // about where a master list stops being a list of stubs.
      //
      // `w-full` is load-bearing rather than tidy: `container-type: inline-size`
      // brings `contain: inline-size` with it, so the element's width stops
      // depending on its contents. In a parent that sizes its children by
      // content — a flex row, the catalogue's own preview frame — that leaves
      // the split **2px wide**, which is its two borders and nothing else.
      // Measured on the page; the first recorded baseline was four empty boxes.
      className={cn("@container w-full", className)}
      style={{ "--split-basis": `${percent}%` } as React.CSSProperties}
    >
      <div
        className={cn(
          "flex h-full",
          vertical || stacked ? "flex-col" : always ? "flex-row" : "flex-col @2xl:flex-row",
        )}
      >
        <div
          id={startId}
          className={cn(
            "min-h-0 min-w-0",
            stacked
              ? null
              : always
                ? "shrink-0 basis-(--split-basis)"
                : "@2xl:shrink-0 @2xl:basis-(--split-basis)",
          )}
        >
          {start}
        </div>

        {/* A hairline somebody can actually hit. The bar is one pixel and the
            target is 1.25rem around it — `coarse-pointer`'s box-grown target,
            rather than a thicker line, because the line is the design and the
            target is the ergonomics. Absent when stacked, not disabled. */}
        {!stacked && (
          <div
            role="separator"
            tabIndex={0}
            aria-orientation={vertical ? "horizontal" : "vertical"}
            aria-label={t("resize", { start: names.start, end: names.end })}
            aria-controls={`${startId} ${endId}`}
            aria-valuenow={percent}
            aria-valuemin={percentOf(min)}
            aria-valuemax={percentOf(max)}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
            onKeyDown={onKeyDown}
            className={cn(
              "group focus-visible:outline-ring shrink-0 items-center justify-center",
              "focus-visible:outline-2 focus-visible:outline-offset-2",
              // `touch-none` on the divider alone and never on a pane: a finger
              // has to be able to scroll what is inside them.
              "touch-none",
              vertical
                ? "flex h-5 w-full cursor-row-resize"
                : always
                  ? "flex w-5 cursor-col-resize"
                  : "hidden w-5 cursor-col-resize @2xl:flex",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "bg-border group-hover:bg-border-strong group-focus-visible:bg-border-strong",
                vertical ? "h-px w-full" : "h-full w-px",
              )}
            />
          </div>
        )}

        <div id={endId} className="min-h-0 min-w-0 flex-1">
          {end}
        </div>
      </div>
    </div>
  );
});
