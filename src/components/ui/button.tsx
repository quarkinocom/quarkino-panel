"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Check } from "lucide-react";
import * as React from "react";

import { Spinner } from "@/components/ui/spinner";
import { INDICATOR_MIN_DURATION_MS, useDelayedFlag } from "@/hooks/useDelayedFlag";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 rounded-control font-medium transition",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    /**
     * A press answers before the result does. Two percent, and only
     * where motion is welcome: under `prefers-reduced-motion` the button does
     * not move at all, rather than moving instantly, which the global block's
     * collapsed transition would otherwise leave it doing. A disabled button
     * never matches `:active`, so a refused press does not pretend to land.
     */
    "motion-safe:active:scale-98",
    /**
     * The coarse-pointer floor, on the base rather than on a size.
     *
     * `responsive` asks for 44 × 44 for anything primary, and a `Button` is the
     * definition of primary. It belongs here and not on the size variants
     * because a size cannot know what it will be given: `sm` is 44px tall with
     * a label in it and **40px with only an icon**, since the padding is the
     * same and a 16px glyph is shorter than a 20px line box. That is a property
     * of the content, and the only class that can hold a floor against it is
     * one every size shares.
     *
     * **Both axes, and the second one is not theoretical.** Measured across all
     * 101 catalogue entries under `hasTouch`, the `Button` primitives below the
     * floor were 80 controls in five entries, and they fail in both
     * directions: `Item` and `Card`'s icon-only row action at 48 × 40, and
     * `DashboardGrid`'s single-character arrows at 36 × 44 with `SavedViews`'
     * ellipsis at 42 × 44. A block-size floor alone leaves the second group
     * exactly as it was.
     *
     * `min-*` rather than a size, so it can only ever grow a control: a caller
     * that has already made its button larger keeps it, and the floor is a
     * floor rather than a size the coarse pointer imposes.
     *
     * Coarse only. Growing a target for a mouse makes two adjacent buttons in a
     * dense row overlap, which turns a correct click into the wrong one's —
     * `hit-slop.ts` argues the same thing for `Checkbox` and `Slider`.
     */
    "pointer-coarse:min-h-(--tap-target) pointer-coarse:min-w-(--tap-target)",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary shadow-theme-xs hover:bg-primary-hover",
        outline:
          "bg-surface text-foreground-muted ring-1 ring-inset ring-border-strong hover:bg-surface-raised",
        ghost: "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
        danger: "bg-danger text-on-danger shadow-theme-xs hover:opacity-90",
      },
      size: {
        sm: "px-4 py-3 text-sm",
        md: "px-5 py-3.5 text-sm",
        /**
         * The square, and the half of the coarse-pointer floor that the floor alone does not give.
         *
         * A worded size's padding makes a square target impossible — `px-4`
         * around a 16px glyph is 48 wide against 40 tall — so five sites in
         * this repo wrote their own icon button rather than use this one, and
         * `MediaField`'s `StripAction` wrote down why while the issue was open:
         * *the primitive has no icon-only size*. Four of the five drew it at
         * **36px** (`size-9`), so that is what this is rather than a number
         * picked here.
         *
         * No coarse class of its own: `size-9` is a height and a width, and the
         * base's `min-h-11 min-w-11` outranks both under a coarse pointer. One
         * rule, in one place, and the icon size gets it for free.
         *
         * A 44px square to line up beside an `Input` is `className="size-11"`,
         * which is what `NumberInput` already does and is a different claim —
         * that control is 44 with a mouse too, because it matches a field.
         */
        icon: "size-9 p-0 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

/** Everything but the confirmation, for a component composing on top of it. */
export interface ButtonBaseProps
  extends React.ComponentPropsWithoutRef<"button">, VariantProps<typeof buttonVariants> {
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  /**
   * An action is in flight. The button disables itself for the duration, so a
   * double click cannot double-post — the single most expensive thing a
   * submit button gets wrong.
   */
  loading?: boolean;
}

/**
 * The confirmation is a pair, and the type says so.
 *
 * `confirmed` without a label is a tick nobody is told about — which is the
 * defect in every source this was ported from. Splitting the props into a
 * union makes that a type error instead of a review note, the same way
 * `ErrorState` makes `retry` a type error on a 403.
 */
type ButtonConfirmProps =
  | { confirmed?: never; confirmedLabel?: never }
  | {
      /**
       * The action just succeeded and **the whole of its result is this
       * control** — a value copied to the clipboard, and nothing on the page
       * or the server that could report it instead.
       *
       * Anything that changed state elsewhere is a Toast:
       * `loading-and-feedback` is right that a toast can say *what* happened
       * and can carry undo, and this cannot.
       *
       * Controlled — the caller clears it. The minimum on-screen duration is
       * this component's, so a confirmation cleared after 50 ms is still
       * readable.
       */
      confirmed: boolean;
      /** What it says while confirmed. Announced, not only drawn. */
      confirmedLabel: React.ReactNode;
    };

/**
 * `asChild` and the two things a link cannot do, as a union.
 *
 * The prop was declared, documented in the catalogue as *"use for a Link that
 * looks like a button"*, and threw for every caller: `Slot` takes one element
 * child, and this component always hands it two or three — the content span,
 * the loading overlay, and the live region that is present whether or not it
 * is saying anything.
 *
 * The fix is not `Slottable`. It is noticing what the caller is asking for.
 * **A link is a destination, not an action in flight**, so it cannot be
 * `loading` — a spinner over an `<a>` disables nothing, because `disabled` is
 * not an anchor attribute and the navigation happens anyway — and it cannot
 * `confirm`, because a confirmation reports the result of an action and
 * following a link has no result to report. Both are exactly the children that
 * made `Slot` throw, so refusing them at the type is what makes the prop work
 * rather than a restriction laid on top of a fix.
 *
 * A union rather than a runtime check, on `ButtonConfirmProps`' own grounds:
 * it makes the impossible combination a type error instead of a review note.
 */
type ButtonSlotProps =
  | {
      asChild?: false;
      /**
       * An action is in flight. The button disables itself for the duration,
       * so a double click cannot double-post.
       */
      loading?: boolean;
    }
  | {
      /**
       * Render the caller's own element — an `<a>`, a `Link` — carrying this
       * button's classes, and nothing else. The element is the whole content:
       * put the icon and the label inside it.
       *
       * `startIcon` and `endIcon` are refused for the same mechanical reason
       * as the rest: drawing one needs the content span, and the span is what
       * `Slot` choked on. They are no loss — the caller is already writing the
       * element's children, and an icon goes in there beside the label.
       */
      asChild: true;
      loading?: never;
      confirmed?: never;
      confirmedLabel?: never;
      startIcon?: never;
      endIcon?: never;
    };

export type ButtonProps = ButtonBaseProps & ButtonConfirmProps & ButtonSlotProps;

/**
 * One cell, whatever is in it.
 *
 * `col-start-1 row-start-1` is what makes the label and the confirmation
 * occupy the *same* cell rather than two rows, so the grid sizes to the wider
 * of them. It is inert outside a grid, which is why the plain branch can share
 * the string.
 */
const CONTENT =
  "col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-opacity";

/**
 * The pending state is the part worth reading.
 *
 * The content stays in the flow at zero opacity and the spinner overlays it,
 * rather than the spinner replacing the label. That is not decoration: a
 * button that grows by an icon's width the moment it is pressed shifts
 * everything beside it, and `loading-and-feedback` is explicit that the width
 * must not jump. Zero opacity also keeps the label in the accessibility tree,
 * so the control still has its name while it is busy.
 *
 * `disabled` goes on immediately, with no delay threshold — the threshold is
 * about not *flashing an indicator*, never about leaving a control live long
 * enough to be pressed twice.
 *
 * **The confirmation reuses that mechanism and inverts the timing.** `loading`
 * waits 200 ms before showing anything, because most actions finish before a
 * person could read an indicator. A confirmation is the opposite: it is the
 * answer to something that already happened, so it shows at once and is held
 * for the minimum duration instead — otherwise a clipboard write that resolves
 * in 4 ms flashes a tick for one frame and reads as a glitch.
 *
 * **It does not disable the button.** The sources it came from all do, and it
 * is a real defect: `disabled` removes the element from the tab order, so a
 * keyboard user who just pressed Copy has their focus dropped to the top of
 * the document for a second and a half.
 *
 * **And it is in the flow, not on top of it** — the one place this departs
 * from how `loading` is drawn, and it was measured rather than assumed. A
 * spinner is narrower than any label, so an overlay can never overflow; a
 * confirmation is a *word*, and it is usually the longer one. Absolutely
 * positioned, "Saved" already spilled 1px past a button sized for "Save", in
 * English — and "کپی شد" against "کپی" is not a 1px difference. So the label
 * and the confirmation share one grid cell: the control is sized for the
 * longer of the two before anything happens, and neither can be clipped or
 * shift the row.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    startIcon,
    endIcon,
    loading,
    confirmed,
    confirmedLabel,
    asChild,
    disabled,
    type,
    children,
    ...props
  },
  ref,
) {
  const Component = "button";

  /**
   * The confirmation on the square, which is the one thing `size="icon"`
   * changes about behaviour rather than about a box.
   *
   * The confirmation is drawn **in the flow** because a word is usually wider
   * than the label it replaces, and a control sized for the longer of the two
   * can neither clip it nor shift the row. An icon-only button has no label for
   * it to be wider than, and a word in a 36px square is the clipping that
   * argument exists to prevent — so here the tick stands alone. It is the same
   * width as the glyph it covers, so the square stays square.
   *
   * **Nothing about the announcement changes.** `confirmedLabel` is still
   * required by the type, still what the live region below says, and still what
   * a screen reader hears; only the drawing drops it. A tick nobody is told
   * about is the defect the union exists to make impossible, and it stays
   * impossible.
   */
  const iconOnly = size === "icon";

  // An action in flight supersedes the last one's answer: a stale tick under a
  // spinner would be reporting the wrong request.
  const showConfirmed = useDelayedFlag(Boolean(confirmed) && !loading, {
    delay: 0,
    minDuration: INDICATOR_MIN_DURATION_MS,
  });

  /**
   * `type="button"` unless the caller says otherwise.
   *
   * A `<button>` with no `type` inside a `<form>` is a submit button, and that
   * is the platform's default rather than anybody's decision. 130 of 144 call
   * sites wrote no type, which was harmless until one of them landed in a
   * form: `MediaField`'s *Add files* sits inside `SchemaForm`, and clicking it
   * submitted the form the operator was halfway through. A submit is the one
   * button that has to say what it is — the three in the base already do — and
   * every other button is now what it looks like.
   *
   * Not on `asChild`: the child is the caller's element, and a `type` on an
   * `<a>` is a MIME type, not a behaviour.
   */
  if (asChild) {
    /**
     * One child, which is what `Slot` requires and what the caller already
     * wrote. No content span: wrapping the caller's `<a>` in a `<span>` is the
     * thing that made this throw, and the span exists to share the box with a
     * confirmation this branch cannot have.
     *
     * `disabled` is not passed on either — it is not an anchor attribute, so
     * setting it would style a control that still navigates.
     */
    return (
      <Slot ref={ref} {...props} className={cn(buttonVariants({ variant, size }), className)}>
        {children}
      </Slot>
    );
  }

  return (
    <Component
      ref={ref}
      type={type ?? "button"}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {confirmedLabel === undefined ? (
        // Nothing can share the box, so nothing needs a grid to share it with.
        <span className={cn(CONTENT, loading && "opacity-0")}>
          {startIcon}
          {children}
          {endIcon}
        </span>
      ) : (
        <span className="grid">
          {/* Hidden from the tree only while the confirmation is carrying the
              name. Under `loading` it stays — a busy control still has to be
              called something. */}
          <span
            aria-hidden={showConfirmed || undefined}
            className={cn(CONTENT, (loading || showConfirmed) && "opacity-0")}
          >
            {startIcon}
            {children}
            {endIcon}
          </span>
          <span
            aria-hidden
            className={cn(CONTENT, "whitespace-nowrap", !showConfirmed && "opacity-0")}
          >
            {/* Draws itself when the confirmation arrives; the class
                comes and goes with it, so each confirmation draws again. */}
            <Check className={cn("size-4 shrink-0", showConfirmed && "tick-draw")} />
            {iconOnly ? null : confirmedLabel}
          </span>
        </span>
      )}

      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size="sm" />
        </span>
      )}

      {/* Present whether or not it says anything, because a live region
          inserted already-populated is announced unreliably — the carousel's
          position readout is here for the same reason. While it has content the
          label above is hidden, so this is also the button's name: what it is
          called and what it says are the same string. */}
      {confirmedLabel !== undefined && (
        <span role="status" className="sr-only">
          {showConfirmed ? confirmedLabel : ""}
        </span>
      )}
    </Component>
  );
});

export default Button;
