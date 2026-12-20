"use client";

import * as React from "react";

import { Button, type ButtonBaseProps } from "@/components/ui/button";
import {
  advanceHold,
  beginHold,
  HOLD_DURATION_MS,
  IDLE_HOLD,
  isComplete,
  releaseHold,
  type HoldState,
} from "@/components/ui/hold-to-confirm-progress";
import { cn } from "@/lib/cn";

interface HoldToConfirmBaseProps extends Omit<ButtonBaseProps, "onClick" | "type" | "asChild"> {
  /**
   * Fires once the hold completes. **There is no click path** — a click that
   * also worked would make the friction optional, which is the whole of what
   * this component is.
   */
  onConfirm: () => void;
  /** How long the press has to last. */
  holdMs?: number;
  /**
   * What it says while being held.
   *
   * Required, and it carries the instruction: the resting label says what the
   * action is, this one says the press is being counted. Both are rendered
   * into the same grid cell, so the control is sized for the longer of the two
   * from the start and does not resize when they swap.
   */
  holdingLabel: React.ReactNode;
}

/**
 * The confirmation is `Button`'s, on `Button`'s terms — a pair or neither.
 *
 * This component deliberately does not run a confirmation timer of its own.
 * What happens after a destructive action is a screen's decision, not a
 * control's: usually the row goes away or a Toast arrives carrying undo, and a
 * button congratulating itself underneath either of those is noise.
 */
type HoldConfirmProps =
  | { confirmed?: never; confirmedLabel?: never }
  | { confirmed: boolean; confirmedLabel: React.ReactNode };

export type HoldToConfirmButtonProps = HoldToConfirmBaseProps & HoldConfirmProps;

/**
 * A destructive action that has to be *held*, not clicked.
 *
 * `ux` already ranks the guards: prefer reversible with an undo toast, then a
 * dialog, and type-to-confirm only where nothing can be recovered. This is the
 * rung below a dialog — friction with no sentence in it, for a per-row action
 * an operator does twenty times a day and must not do by accident on the
 * twenty-first.
 *
 * **It cannot be the guard on a consequential action.** `ux` requires a
 * destructive confirm to name what will be affected and how many, and a button
 * has nowhere to say that. Those keep the dialog.
 *
 * **The keyboard path is not an afterthought here.** The source had none at all
 * — mouse and touch listeners only — and a destructive control a keyboard
 * cannot reach is worse than no friction, because the operator who cannot hold
 * it simply cannot act. Space or Enter held does what a press does, and the
 * native activation is suppressed so the two cannot both fire. While held, the
 * label the button is *called* changes with the label it shows, which is what
 * reports progress to somebody who cannot see the fill.
 *
 * **Holding is still an accessibility cost**, and it is recorded rather than
 * hidden: sustaining a press for a second and a half is hostile to some motor
 * impairments, and there is no way to offer this gesture without that being
 * true. Where an operator population may not be able to hold, the guard is a
 * `ConfirmDialog`.
 */
export const HoldToConfirmButton = React.forwardRef<HTMLButtonElement, HoldToConfirmButtonProps>(
  function HoldToConfirmButton(
    {
      onConfirm,
      holdMs = HOLD_DURATION_MS,
      holdingLabel,
      confirmed,
      confirmedLabel,
      variant = "danger",
      className,
      disabled,
      loading,
      children,
      onPointerDown,
      onPointerUp,
      onPointerLeave,
      onPointerCancel,
      onKeyDown,
      onKeyUp,
      onBlur,
      ...props
    },
    ref,
  ) {
    // The hold lives in a ref and the fill in state. A frame callback closes
    // over the render that scheduled it, so reading the hold from state would
    // read a value one frame stale, every frame.
    const hold = React.useRef<HoldState>(IDLE_HOLD);
    const frame = React.useRef<number | null>(null);
    const [progress, setProgress] = React.useState(0);
    const [holding, setHolding] = React.useState(false);

    // Read through a ref so the frame loop is not rebuilt every time an inline
    // arrow handler gives the caller a new `onConfirm`.
    const latest = React.useRef({ onConfirm, holdMs, inert: false });
    latest.current = { onConfirm, holdMs, inert: Boolean(disabled) || Boolean(loading) };

    const stop = React.useCallback(() => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      hold.current = releaseHold();
      setProgress(0);
      setHolding(false);
    }, []);

    const tick = React.useCallback(
      (now: number) => {
        const next = advanceHold(hold.current, now, latest.current.holdMs);
        hold.current = next;

        if (isComplete(next)) {
          stop();
          latest.current.onConfirm();
          return;
        }

        setProgress(next.progress);
        frame.current = requestAnimationFrame(tick);
      },
      [stop],
    );

    const start = React.useCallback(() => {
      // The guard belongs here rather than on each listener. A browser
      // suppresses pointer events on a disabled control and will not focus it,
      // so the handlers look safe — but they are still attached, and anything
      // that dispatches an event directly reaches them. A destructive action
      // is the wrong place to rely on that.
      if (latest.current.inert) return;
      if (hold.current.startedAt !== null) return;
      hold.current = beginHold(performance.now());
      setProgress(0);
      setHolding(true);
      frame.current = requestAnimationFrame(tick);
    }, [tick]);

    // The source cancelled its frame on unmount and left its reset timer
    // running, so a button unmounted mid-hold kept a callback pointing at a
    // tree that was gone.
    React.useEffect(() => stop, [stop]);

    const held = holding && !disabled && !loading;

    return (
      <Button
        {...props}
        ref={ref}
        // Forced rather than defaulted. A click still fires on release, and
        // inside a form a `submit` button would post on that click — which
        // would defeat the entire point of the hold.
        type="button"
        variant={variant}
        disabled={disabled}
        loading={loading}
        // Passed straight through. `confirmedLabel` is a `ReactNode`, which
        // already includes `undefined`, so "no confirmation" needs no branch
        // here — `Button` renders no live region for one it was not given.
        confirmed={Boolean(confirmed)}
        confirmedLabel={confirmedLabel}
        className={cn(
          // `isolate` is what puts the fill in front of the button's own
          // background and behind its label: a negative z-index paints above
          // the background of the element forming the stacking context and
          // below its inline content. Without it the fill sits behind the
          // button entirely and is never seen.
          "isolate touch-none overflow-hidden select-none",
          className,
        )}
        onPointerDown={(event) => {
          // Secondary buttons open menus; they do not start destructive holds.
          if (event.button === 0) start();
          onPointerDown?.(event);
        }}
        onPointerUp={(event) => {
          stop();
          onPointerUp?.(event);
        }}
        onPointerLeave={(event) => {
          stop();
          onPointerLeave?.(event);
        }}
        onPointerCancel={(event) => {
          // The gesture was taken away — a scroll claimed it, or the OS did.
          // The source has no equivalent, so a hold interrupted this way left
          // its fill frozen part-way across for good.
          stop();
          onPointerCancel?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === " " || event.key === "Enter") {
            // Both keys activate a button natively — Space on release, Enter
            // on press — and Space also scrolls the page. Suppressing the
            // default is what stops the hold and a plain activation both
            // firing.
            event.preventDefault();
            if (!event.repeat) start();
          }
          onKeyDown?.(event);
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") stop();
          onKeyUp?.(event);
        }}
        onBlur={(event) => {
          // Tabbing away mid-hold is a release. Without this the fill keeps
          // filling on a control nobody is pressing any more.
          stop();
          onBlur?.(event);
        }}
      >
        <span
          aria-hidden
          // `start-0` with an inline size, so the fill grows from the inline
          // start in both directions. The source used `left-0` and a width,
          // which fills a Persian button from the wrong edge.
          className="z-below pointer-events-none absolute inset-y-0 start-0 bg-current/20"
          style={{ inlineSize: `${progress * 100}%` }}
        />

        {/* Both labels in one grid cell. The control is therefore sized for
            the longer of the two before anything is pressed, and swapping them
            cannot change its width — the rule `loading` already holds here,
            and the thing the source got wrong by replacing its label in
            place. `aria-hidden` on the inactive one keeps the button's name to
            a single string; because that name changes on a focused element,
            the swap is also what reports the hold to a screen reader. */}
        <span className="grid">
          <span
            aria-hidden={held || undefined}
            className={cn("col-start-1 row-start-1", held && "opacity-0")}
          >
            {children}
          </span>
          <span
            aria-hidden={!held || undefined}
            className={cn("col-start-1 row-start-1", !held && "opacity-0")}
          >
            {holdingLabel}
          </span>
        </span>
      </Button>
    );
  },
);

export default HoldToConfirmButton;
