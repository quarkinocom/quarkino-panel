"use client";

import { useDirection } from "@radix-ui/react-direction";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { useLocale } from "next-intl";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { SLIDER_COARSE_TARGET_CLASS } from "@/components/ui/hit-slop";
import {
  previewBand,
  valueAtPointer,
  type SliderBounds,
  type SliderPreviewBand,
} from "@/components/ui/slider-preview";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/** Whether the current value is drawn above the rail. */
export type SliderReadout = "none" | "value";

export interface SliderProps extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  /**
   * Draw a translucent band from the value a press would move to the value it
   * would set, while a **mouse** rests on the rail.
   *
   * Off by default, and opt-in rather than opt-out because it exists for one
   * pointer and does not degrade into anything for the others: there is no
   * keyboard gesture that means *point at a value without choosing it*, and on
   * a touch screen the first contact is already the commit. That is allowed —
   * `component-port`'s rule is that nothing may be reachable **only** through
   * a hover, and nothing here is, since the band only says what a press would
   * have done anyway. But it does mean a field inside a form, where the reader
   * is filling something in rather than exploring a range, is better without
   * a second moving thing in it.
   */
  preview?: boolean;
  /**
   * `value` prints the current reading above the rail; `none` leaves the rail
   * on its own.
   *
   * A screen reader gets the value either way — it is on the thumb, as
   * `aria-valuenow`, which is where `role="slider"` lives — so this decides
   * whether the figure is *drawn*, not whether it is available. The drawn copy
   * is `aria-hidden` for exactly that reason: announcing it twice is noise, the
   * call `Progress` already makes for its own figure.
   */
  readout?: SliderReadout;
  /**
   * How one value is worded.
   *
   * The caller's, because the words belong to the question rather than to the
   * control: `22` is *22 °C* on a thermostat and *$22* on a price filter, and a
   * slider cannot know which it is being asked. Absent, the value takes the
   * locale's digits through `src/lib/format.ts` and nothing else.
   */
  formatValue?: (value: number) => string;
}

/** Radix's own defaults, restated so the preview arithmetic has real numbers. */
const DEFAULT_BOUNDS = { min: 0, max: 100, step: 1 } as const;

/**
 * What sits between the two figures of a range.
 *
 * A constant rather than JSX text, because an en dash written inline is either
 * a literal the string scanner has to be taught to ignore or an HTML entity
 * whose name is five Latin letters — and this is punctuation, not language, so
 * neither locale has an opinion about it. What each *figure* reads as is
 * `formatValue`'s, and the digits are the locale's.
 */
const RANGE_SEPARATOR = "–";

/** Whether two bands would paint the same rail, `null` included. */
function sameBand(a: SliderPreviewBand | null, b: SliderPreviewBand | null): boolean {
  if (a === null || b === null) return a === b;
  return a.start === b.start && a.size === b.size && a.edge === b.edge;
}

/** Keyboard-operable and direction-aware: Radix inverts the axis under `dir="rtl"`. */
export const Slider = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Root>,
  SliderProps
>(function Slider({ className, preview = false, readout = "none", formatValue, ...props }, ref) {
  // Declared because Radix's root is a `<span>` with no role at all —
  // `role="slider"` sits on the thumb. Two things follow:
  //
  // The hook stops emitting `aria-required`. ARIA defines the attribute for no
  // role this component presents — a slider always sits on a value, the same
  // reasoning the catalogue entry gives for declaring `required`
  // not-applicable — so the fact travels as the described note instead, which
  // is valid everywhere. Before this the attribute landed on the role-less
  // root, the exact shape fixed on `DatePicker`'s button.
  //
  // And what the hook does emit is routed to the thumb, because that is the
  // element a screen reader lands on: an error announced from the root span
  // is an error announced from nowhere. `id` and `disabled` stay on the root
  // — the id so the label points at one element rather than two thumbs, and
  // `disabled` because it is Radix's own prop and disables the whole control.
  const { id, disabled, ...thumbField } = useFormField({ role: "slider" });
  const locale = useLocale();
  /**
   * The direction Radix's own root will resolve to, from the identical call it
   * makes.
   *
   * `useDirection()` and not the DOM, because that is what decides which end of
   * the rail is the minimum — `SliderImpl` takes `dir={direction}` and stamps
   * it on the root span, so everything *inside* the slider agrees with this
   * value whatever an ancestor says. The readout below sits outside that span
   * and would otherwise take the ancestor's direction, which is how a range
   * reading "150 – 650" ends up with 150 at the end of the rail that holds 650.
   */
  const direction = useDirection(props.dir);
  const rtl = direction === "rtl";

  /**
   * What the slider currently holds, whoever is holding it.
   *
   * Both the readout and the band's anchor need the *current* value, and an
   * uncontrolled slider only ever handed over `defaultValue` — the first one.
   * So the value is mirrored here when the caller is not controlling it, and
   * `props.value` wins outright when they are.
   */
  const [ownValues, setOwnValues] = React.useState<number[]>(
    () => props.defaultValue ?? [DEFAULT_BOUNDS.min],
  );
  const values = props.value ?? ownValues;

  const { onValueChange } = props;
  const handleValueChange = React.useCallback(
    (next: number[]) => {
      setOwnValues(next);
      onValueChange?.(next);
    },
    [onValueChange],
  );

  const bounds: SliderBounds = {
    min: props.min ?? DEFAULT_BOUNDS.min,
    max: props.max ?? DEFAULT_BOUNDS.max,
    step: props.step ?? DEFAULT_BOUNDS.step,
  };

  const rootRef = React.useRef<HTMLSpanElement | null>(null);
  const composedRef = React.useCallback(
    (node: HTMLSpanElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const [band, setBand] = React.useState<SliderPreviewBand | null>(null);

  // `HTMLDivElement` and not the span this actually lands on: Radix types its
  // root's handlers that way, and a signature that disagrees with the prop is a
  // type error at the call site rather than a fact about the element.
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    props.onPointerMove?.(event);
    if (!preview) return;
    // A disabled slider predicts nothing, because a press on it does nothing.
    // Radix keeps its pointer handlers on the root either way, so without this
    // the band follows the mouse across a control that is faded out and inert.
    if (props.disabled || disabled) return;
    /**
     * A mouse and nothing else.
     *
     * `pointermove` fires for a finger and a stylus too, and on those the
     * gesture that would move the pointer is the gesture that already set the
     * value — so the band would be a smear following the thumb it is supposed
     * to be predicting. There is no hover on a touch screen, and a component
     * that pretends otherwise is drawing a state the device does not have.
     */
    if (event.pointerType !== "mouse") return;
    const node = rootRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const target = valueAtPointer(
      event.clientX,
      { start: rect.left, size: rect.width },
      bounds,
      rtl,
    );
    const next = target === null ? null : previewBand(values, target, bounds);
    // Compared rather than assigned, because `pointermove` fires far faster
    // than the band changes: a fresh object every few pixels is a re-render of
    // the whole control for a band in the same place. React bails out when the
    // reference is the one it already has.
    setBand((current) => (sameBand(current, next) ? current : next));
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    props.onPointerLeave?.(event);
    setBand(null);
  };

  const thumbCount = values.length;
  /**
   * A caller's own `aria-label` has to reach the thumb too.
   *
   * `role="slider"` is on the thumb, so a label on the root names an element
   * no screen reader lands on — and the component was *swallowing* the prop:
   * passing `aria-label` produced a slider with no accessible name at all,
   * which is worse than not accepting one. Found by the accessibility sweep,
   * which reported `aria-input-field-name` against a slider that had been
   * given a label.
   */
  const { "aria-label": ariaLabel, ...rest } = props;

  const root = (
    <SliderPrimitive.Root
      ref={composedRef}
      id={id}
      disabled={disabled}
      {...rest}
      onValueChange={handleValueChange}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative flex w-full touch-none items-center select-none",
        /**
         * The row a finger has to hit, grown to `responsive`'s 44.
         *
         * **The row, and not the thumb**, and the three questions the issue
         * left open all turn on that one choice:
         *
         * - *Where does the target go?* Radix puts its pointer handlers on the
         *   root and routes a press that is not on a thumb to the closest
         *   thumb by value, so the row already **is** the target — it was just
         *   6px tall, because the knob is absolutely positioned and adds
         *   nothing to the row's height. A 44px row is therefore a 44px thumb
         *   target as well, and a separate expander on the knob would be
         *   buying the same thing twice.
         * - *Two thumbs.* Nothing per-thumb changes, so which one a press
         *   grabs is still exactly `getClosestValueIndex` — closest by value,
         *   ties to the lower index. That is worth more than deferring to
         *   Radix's tie-break: two 44px expanders on thumbs 20px apart would
         *   overlap, and the winner of an overlap is paint order, which
         *   disagrees with what Radix thinks it did. The residual case is real
         *   and is not a target problem — two values five apart on a 224px
         *   track are 11px apart and no finger can pick between them — so the
         *   answer there is track width and `step`, which belong to the
         *   caller.
         * - *The catalogue cell is ~296px wide.* Nothing grows in the inline
         *   axis, so the cell is under no more pressure than before.
         *
         * `py`, so it is padding rather than a negative inset: a checkbox's
         * expander may reach over its neighbours because a stray tap only
         * focuses the wrong box, while a stray tap here **sets a value**. The
         * row pushes its neighbours away instead of reaching across them.
         *
         * The cost, stated rather than discovered later: `touch-none` is
         * Radix's requirement and it now covers a 44px band instead of a 6px
         * one, so a vertical scroll that begins on the slider is swallowed
         * over seven times as much of the page. That is what a control which
         * owns a drag has to claim, and it is the same bargain every native
         * mobile slider makes.
         */
        SLIDER_COARSE_TARGET_CLASS,
        // A disabled slider has to *look* disabled, and until now it did not.
        // The fade was `disabled:opacity-50` on the thumb, which is a
        // `<span>`: `:disabled` matches form elements, so the rule emitted CSS
        // that could never apply and the disabled cell was painted
        // byte-for-byte as the default one. Every other `disabled:opacity-50`
        // in this directory sits on a real `<button>` or `<input>`, which is
        // why this is the only one that was dead.
        //
        // On the root rather than the thumb, so the track and the fill fade
        // with it — a full-opacity bar under a faded knob is not what any
        // sibling control looks like — and because one opacity on the box
        // cannot double up on a nested one.
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className,
      )}
    >
      <SliderPrimitive.Track className="bg-surface-raised relative h-1.5 w-full grow overflow-hidden rounded-full">
        {/*
          The band, inside the rail rather than laid over the whole control.

          Three things come from that placement and none of them needed code:
          the rail's `overflow-hidden` clips it, so a band can never escape its
          own component the way the source's absolutely-positioned sibling
          could; it is painted before `Range`, so no z-index is involved, which
          is the whole of what `check-z-index` is protecting; and
          `inset-inline-start` resolves against the `dir` Radix stamped on the
          root above, so a percentage measured from the minimum end lands on the
          minimum end in both directions.

          `aria-hidden`, because it is a prediction about a gesture rather than
          a value. What the slider holds is on the thumb.
        */}
        {preview && band && (
          <span
            aria-hidden
            className="bg-primary/30 absolute h-full"
            style={{
              insetInlineStart: `${band.start}%`,
              inlineSize: `${band.size}%`,
            }}
          />
        )}
        <SliderPrimitive.Range className="bg-primary absolute h-full" />
        {/*
          The band's leading edge, and it is not decoration.

          A translucent primary band over the plain rail reads clearly, and over
          `Range` — which is the same hue at full strength — it reads as
          nothing at all. That is the half of the gesture where a press would
          *lower* the value, and the source blocks painted it and could not show
          it either. A 2px rule at the end the pointer is at survives both
          grounds, so the one thing the band is actually claiming — the value
          would land here — is always legible.

          `band.edge` and **not** `band.start + band.size`: the band's two ends
          are ordered by position, and the pointer is at the far one only when
          the press would raise the value. Drawn from the sum, a press that
          lowers it put the rule on the knob — measured on the page in Persian,
          where it looked exactly like a marker that worked.
        */}
        {preview && band && (
          <span
            aria-hidden
            className="bg-primary absolute h-full w-0.5"
            style={{ insetInlineStart: `calc(${band.edge}% - 1px)` }}
          />
        )}
      </SliderPrimitive.Track>
      {Array.from({ length: thumbCount }, (_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          {...thumbField}
          aria-label={ariaLabel}
          aria-labelledby={
            ariaLabel ? undefined : id ? `${id.replace(/-control$/, "")}-label` : undefined
          }
          className="border-primary bg-surface shadow-theme-xs focus-visible:outline-ring block h-4 w-4 rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2"
        />
      ))}
    </SliderPrimitive.Root>
  );

  if (readout === "none") return root;

  const wordFor = (value: number) => formatValue?.(value) ?? formatNumber(value, { locale });

  return (
    // `dir` from the same `useDirection()` the rail resolved with, so a range
    // reads in the order the rail is laid out in: the lower value at the end
    // the rail's minimum is at, in both directions. Without it this row takes
    // an ancestor's direction, and the catalogue's own LTR/RTL switch sets one
    // that Radix never sees.
    <div dir={direction} className="flex w-full flex-col gap-2">
      <span
        // `aria-hidden`: the thumb already carries the value, and a range
        // carries one per thumb. See {@link SliderProps.readout}.
        aria-hidden
        // `flex-wrap` and `justify-end`, not decoration. Measured on
        // `/catalog/Slider` at 375px in Persian: a range whose two figures are
        // `formatValue`d into "۱۲٬۳۴۵٬۶۷۸٬۹۰۱ تومان" runs 246px inside a 224px
        // control — 22px past its own rail — because a nowrap row's floor is
        // the sum of its items' longest words. Wrapping drops the second figure
        // onto its own line instead, which is `responsive`'s reshape rather
        // than shrink. A single figure needs neither: its text wraps on its own
        // and the box is already capped at the container's width.
        className="text-theme-sm text-foreground flex flex-wrap items-baseline justify-end gap-1 self-end font-medium tabular-nums"
      >
        {values.map((value, index) => (
          <React.Fragment key={index}>
            {index > 0 && <span className="text-foreground-subtle">{RANGE_SEPARATOR}</span>}
            <span>{wordFor(value)}</span>
          </React.Fragment>
        ))}
      </span>
      {root}
    </div>
  );
});
