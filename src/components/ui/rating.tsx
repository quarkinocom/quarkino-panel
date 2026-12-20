"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Angry, Frown, Laugh, Meh, Smile, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { RATING_COARSE_TARGET_CLASS } from "@/components/ui/hit-slop";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

import {
  faceStep,
  isRatingMarked,
  RATING_FACE_STEPS,
  ratingSelection,
  ratingTop,
  ratingValues,
  type RatingShape,
} from "./rating-scale";

export type { RatingShape };

/**
 * The sentiment ramp, unhappiest first, indexed by `faceStep`.
 *
 * Glyphs rather than the source's five 3D PNGs from a public CDN: a control in
 * this base may not depend on somebody else's host being up, and five image
 * requests, a `loading="lazy"` race and a `grayscale` filter over a photograph
 * were what that cost. The order is the contract — `rating-scale.ts` owns the
 * count and samples a position onto it, and a glyph moved here is a rating
 * that means something different.
 *
 * `Angry` rather than `Annoyed` at the unhappy end, and the reason is that the
 * page was opened and looked at: `Annoyed` and `Meh` differ only in whether
 * the eyes are dashes or dots, which at 24px is no difference at all — two
 * adjacent steps of a five-step ramp that a reader cannot tell apart. `Angry`
 * carries brows. No gate can see this; a ramp is only a ramp if each step
 * looks like one.
 */
const FACES = [Angry, Frown, Meh, Smile, Laugh] as const satisfies {
  length: typeof RATING_FACE_STEPS;
};

/** The message key naming each face, in the same order. */
const FACE_KEYS = [
  "face-worst",
  "face-poor",
  "face-neutral",
  "face-good",
  "face-best",
] as const satisfies { length: typeof RATING_FACE_STEPS };

export interface RatingProps extends Omit<
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>,
  "value" | "defaultValue" | "onValueChange" | "dir" | "orientation" | "children"
> {
  /**
   * Which mark the scale is drawn with.
   *
   * Three treatments of one control, and the difference is not only the glyph:
   * `star` accumulates, `face` and `scale` do not, and `scale` starts at zero.
   * `rating-scale.ts` owns all three facts.
   */
  shape?: RatingShape;
  /** The chosen value, or `null` for a rating nobody has given yet. */
  value?: number | null;
  /** The starting value when the caller is not holding it. */
  defaultValue?: number | null;
  onValueChange?: (value: number) => void;
  /**
   * The highest value, **not** the number of marks.
   *
   * `max={10}` on a `scale` is eleven marks because a scale includes zero, and
   * ten on the other two because zero stars is the absence of a rating rather
   * than one.
   */
  max?: number;
  /**
   * A word for each mark, in value order, replacing what the mark would say
   * for itself.
   *
   * The caller's, because the words belong to the question: *terrible → superb*
   * for a satisfaction question and *extremely difficult → extremely easy* for
   * an effort one are not the same scale, and a component cannot know which it
   * is being asked. Where it is absent, `face` falls back to its own sentiment
   * names and the other two announce their position.
   */
  labels?: string[];
  /** What the bottom of the scale means, drawn under the first mark. */
  lowLabel?: React.ReactNode;
  /** And the top, under the last one. */
  highLabel?: React.ReactNode;
  /**
   * The value is shown rather than collected.
   *
   * Read from the surrounding `FormField` when it is not passed, and the
   * caller wins — a bare `<Rating readOnly />` outside a form is still
   * read-only.
   */
  readOnly?: boolean;
  /**
   * `sm` for a rating read in a dense row — a card, a table cell. The coarse
   * target does not shrink with it: a finger is the same size either way.
   */
  size?: "sm" | "md";
  /**
   * Write the value beside the marks: `4 out of 5`.
   *
   * A row of stars is read by counting it, and a count is slower than a
   * number — five near-identical glyphs at a glance are four or five. Not for
   * `face`, which already writes its word under the row. `aria-hidden`: every
   * mark's accessible name already carries the same reading, so a screen
   * reader would hear it twice.
   */
  readout?: boolean;
}

/**
 * A score somebody gives, as stars, faces or a numbered scale.
 *
 * **It is a radio group**, in ARIA and in mechanism: one value out of an
 * ordered few, one tab stop, arrow keys between the marks. That is
 * `@radix-ui/react-radio-group` rather than the hand-rolled roving `tabIndex`
 * all three source blocks carried, and the reason is direction — the sources
 * wired `ArrowRight` to *increment*, which runs the scale backwards in Persian
 * and is invisible in every screenshot taken in English. Radix's roving-focus
 * group reads the `DirectionProvider` the root layout already mounts.
 *
 * **Whole steps only.** A half-star is not expressible in `aria-checked`, and
 * the source announced star four as checked while the value was 3.5 — the
 * screen and the screen reader disagreeing is worse than the feature is worth.
 * A value on a finer grain is `Slider`, which presents `slider` and carries
 * `aria-valuenow`; a fractional average somebody *reads* rather than gives is
 * not this control at all.
 *
 * **The marks wrap rather than shrink.** Twenty of them at a 44px coarse
 * target is 880px, which no phone has, so the row takes a second line —
 * `responsive`'s reshape-never-shrink, and the only honest answer for a
 * control whose caller decides how many targets are in the row.
 */
export const Rating = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  RatingProps
>(function Rating(
  {
    shape = "star",
    value,
    defaultValue,
    onValueChange,
    max = 5,
    labels,
    lowLabel,
    highLabel,
    readOnly,
    size = "md",
    readout = false,
    disabled,
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("rating");
  const locale = useLocale();

  // `radiogroup` is one of the roles ARIA defines both `aria-required` and
  // `aria-readonly` on, so this control announces each of them from the
  // element that carries the role — the same reading `RadioGroup` gives, and
  // the reason neither has to travel as a described note here.
  const field = useFormField({ role: "radiogroup" });
  const isReadOnly = readOnly ?? Boolean(field["aria-readonly"]);
  const isDisabled = disabled ?? field.disabled ?? false;

  const values = ratingValues(shape, max);
  const controlled = value !== undefined;
  const [internal, setInternal] = React.useState<number | null>(defaultValue ?? null);
  const chosen = ratingSelection(controlled ? value : internal, values);

  /**
   * What the row is showing right now, which is not always what is chosen.
   *
   * A pointer over the third star fills three, and a keyboard moving through
   * the marks does the same — a preview that only followed the mouse would
   * show a keyboard user nothing until they committed. Cleared on leaving the
   * group, so the row always settles back onto the real value.
   */
  const [preview, setPreview] = React.useState<number | null>(null);
  const shown = preview ?? chosen;

  const top = ratingTop(shape, max);
  const readingOf = (item: number) => t("item", { value: item, max: top });
  // `faceStep` clamps into `[0, RATING_FACE_STEPS)` and both lists are held to
  // that length above, so the fallback — the neutral face, `faceStep`'s own
  // answer when there is no ramp — is never taken.
  const faceLabelOf = (index: number) =>
    t(FACE_KEYS[faceStep(index, values.length)] ?? "face-neutral");
  const labelOf = (index: number) =>
    labels?.[index] ?? (shape === "face" ? faceLabelOf(index) : undefined);
  const nameOf = (item: number, index: number) => {
    const label = labelOf(index);
    return label === undefined
      ? readingOf(item)
      : t("item-labelled", { label, value: item, max: top });
  };

  function commit(next: string) {
    // `aria-readonly` announces and never refuses, so the refusal is here —
    // the shape `BooleanField` and `CheckboxField` already take.
    if (isReadOnly) return;
    const parsed = Number(next);
    if (!Number.isFinite(parsed)) return;
    if (!controlled) setInternal(parsed);
    onValueChange?.(parsed);
  }

  const small = size === "sm";
  const group = (
    <RadioGroupPrimitive.Root
      ref={ref}
      {...field}
      // Always controlled internally, so the cumulative fill has a value to
      // read whichever side is holding it. An empty string is a group with
      // nothing selected, which is what a rating nobody has given looks like
      // — and is a different thing from `0`, which on a numeric scale is an
      // answer somebody chose.
      value={chosen === null ? "" : String(chosen)}
      onValueChange={commit}
      disabled={isDisabled}
      // Stated rather than left undefined, for the reason `RadioGroup`
      // records: arrow-key navigation depends on the group knowing which
      // axis it runs along, and an unset orientation leaves every arrow key
      // inert. A wrapped second line is still one horizontal run.
      orientation="horizontal"
      aria-readonly={isReadOnly || undefined}
      {...props}
      className={cn(
        // `flex-wrap`, and it is load-bearing rather than defensive: the
        // caller sets how many marks there are, and eleven 44px targets do
        // not fit any phone.
        "flex flex-wrap items-center",
        small ? "gap-1" : "gap-2",
        // `data-[disabled]`, never `disabled:` — the mark inside each button
        // is a `<span>`, and `:disabled` matches form elements only. That is
        // the rule that emitted no CSS at all on `slider.tsx`'s thumb and
        // painted its disabled cell byte-for-byte as its default one.
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
      )}
      onPointerLeave={() => setPreview(null)}
      onBlur={(event) => {
        // Only when focus has left the group altogether. Moving between two
        // marks with an arrow key blurs one and focuses the next, and
        // clearing on every blur would make the preview flicker off and on.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPreview(null);
      }}
    >
      {values.map((item, index) => {
        const marked = isRatingMarked(shape, item, shown);
        // In range for the reason `faceLabelOf` gives.
        const Face = FACES[faceStep(index, values.length)] ?? Meh;
        return (
          <RadioGroupPrimitive.Item
            key={item}
            value={String(item)}
            aria-label={nameOf(item, index)}
            onPointerEnter={() => setPreview(item)}
            onFocus={() => setPreview(item)}
            className={cn(
              "rounded-control flex shrink-0 items-center justify-center px-1 transition",
              small ? "h-6 min-w-6" : "h-8 min-w-8",
              "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
              RATING_COARSE_TARGET_CLASS,
              // A read-only rating still takes focus and still announces its
              // state; what it stops doing is promising a click. `Checkbox`
              // turns the same promise off the same way.
              isReadOnly ? "cursor-default" : "cursor-pointer",
              shape === "scale"
                ? cn(
                    "border-control font-medium tabular-nums",
                    small ? "text-xs" : "text-sm",
                    marked
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border-strong text-foreground-muted",
                  )
                : marked
                  ? "text-primary"
                  : "text-foreground-subtle",
            )}
          >
            {shape === "star" ? (
              <Star
                aria-hidden="true"
                className={cn(small ? "size-4" : "size-6", marked ? "fill-current" : "fill-none")}
              />
            ) : shape === "face" ? (
              <Face aria-hidden="true" className={small ? "size-4" : "size-6"} />
            ) : (
              <span aria-hidden="true" dir="ltr">
                {formatNumber(item, { locale })}
              </span>
            )}
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {readout && shape !== "face" ? (
        // Beside the row rather than under it: it is the row's value, read in
        // the same glance. The row keeps its wrap, and the reading wraps under
        // it only when there is no room for both.
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {group}
          <span
            aria-hidden="true"
            className={cn(
              "text-foreground-muted tabular-nums",
              small ? "text-theme-xs" : "text-theme-sm",
              // Beside the group rather than in it, so the group's fade does
              // not reach it — and it is not faded on its own either. The
              // value is still information when the control is inactive, and
              // faded it read 2.32:1; the marks' fade already says the control
              // is off.
            )}
          >
            {shown === null ? t("unrated") : readingOf(shown)}
          </span>
        </div>
      ) : (
        group
      )}

      {/* What the bottom and the top of the scale mean.

          Under the row rather than over it, and at the two ends — which mirror
          on their own, so the low caption sits under the first mark in both
          writing directions.

          **Half the width each, not `justify-between`.** Two auto-width spans
          share what is left in proportion to their content, so a long caption
          at one end squeezes a short one at the other into a column of single
          characters — and the two ends of a scale are exactly where one label
          is routinely much longer than the other. `basis-0 flex-1` gives each
          the same half whatever is in it, and a caption too long for its half
          wraps inside it rather than pushing the control past its container. */}
      {(lowLabel || highLabel) && (
        <div className="text-foreground-subtle flex items-start gap-3 text-xs">
          <span className="min-w-0 flex-1 basis-0">{lowLabel}</span>
          <span className="min-w-0 flex-1 basis-0 text-end">{highLabel}</span>
        </div>
      )}

      {/* And the word for the mark under the pointer, for the treatment whose
          marks are not words.

          `face` only: a row of stars says three by being three, and a numbered
          scale writes the number on the mark, while a glyph is a glyph. It is
          `aria-hidden` on purpose — every mark already carries the same word
          as its accessible name, so a live region here would say it a second
          time over the first. Always rendered, so choosing a rating does not
          shift the layout under the pointer that is choosing it. */}
      {shape === "face" && (
        <p aria-hidden="true" className="text-foreground-muted min-h-5 text-xs">
          {shown === null ? t("unrated") : (labelOf(values.indexOf(shown)) ?? readingOf(shown))}
        </p>
      )}
    </div>
  );
});
