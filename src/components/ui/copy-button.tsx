"use client";

import * as React from "react";

import { Button, type ButtonBaseProps } from "@/components/ui/button";

/**
 * How long the answer stays before the control goes back to offering the
 * action.
 *
 * Not an anti-flash threshold — that is `useDelayedFlag`'s, and `Button`
 * already applies it underneath. This is the other question: how long a
 * two-word confirmation should sit there. 1500 ms is what both hand-rolled
 * copy buttons in this repo had already chosen independently, which is a
 * better argument than a fresh number.
 */
export const COPIED_DURATION_MS = 1500;

export interface CopyButtonProps extends Omit<ButtonBaseProps, "onClick" | "type" | "value"> {
  /**
   * What goes on the clipboard.
   *
   * A function for a value that only exists at the moment of the press — the
   * lines currently in a log buffer, a total that is still counting.
   */
  value: string | (() => string);
  /** What it says once the value is actually on the clipboard. */
  copiedLabel: React.ReactNode;
  /** How long that confirmation stays. */
  copiedMs?: number;
  /** The write succeeded. */
  onCopied?: (value: string) => void;
  /**
   * The write did not happen.
   *
   * Worth wiring: `navigator.clipboard` does not exist on an insecure origin
   * and the write rejects when permission is refused. Both sources this came
   * from confirm regardless — one `await`s the promise with no catch at all —
   * so they cheerfully report a copy that never took place.
   */
  onError?: (error: unknown) => void;
}

/**
 * Puts a value on the clipboard and says so, inside the control that did it.
 *
 * This is the one case `loading-and-feedback`'s table does not cover, and the
 * exception is narrow on purpose: **the entire result of the action is the
 * control itself.** Nothing on the page changed, nothing on a server changed,
 * and the thing that did change is somewhere no screen can show. A Toast on
 * every copy would be disproportionate and would say less. Anything that
 * changed state elsewhere still gets one, because a Toast can name what
 * happened and can carry undo.
 *
 * It exists because the repo already had two of these and they disagreed: one
 * hand-rolled a timer and swapped its label in place, and the other copied in
 * complete silence, so an operator clicking it had no way to know it worked.
 */
export const CopyButton = React.forwardRef<HTMLButtonElement, CopyButtonProps>(function CopyButton(
  {
    value,
    copiedLabel,
    copiedMs = COPIED_DURATION_MS,
    onCopied,
    onError,
    // Copying is a secondary affordance standing beside the thing it copies,
    // never the primary action of a screen — so this is the one place a
    // default other than `Button`'s is the honest one.
    variant = "ghost",
    ...props
  },
  ref,
) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = React.useRef(true);

  React.useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    const text = typeof value === "function" ? value() : value;

    // Checked rather than optional-chained. `navigator.clipboard?.writeText()`
    // returns `undefined` where the API is absent, which then awaits happily
    // and confirms a copy that did not happen — an insecure origin is exactly
    // where this fails and exactly where nobody tests.
    const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (!clipboard) {
      onError?.(new ReferenceError("no clipboard on this origin"));
      return;
    }

    try {
      await clipboard.writeText(text);
    } catch (error) {
      onError?.(error);
      return;
    }

    if (!live.current) return;
    onCopied?.(text);
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (live.current) setCopied(false);
    }, copiedMs);
  };

  return (
    <Button
      {...props}
      ref={ref}
      // Forced. A copy button left as the default `submit` posts the form it
      // is standing in — and a value worth copying is very often sitting in a
      // form beside the field that holds it.
      type="button"
      variant={variant}
      confirmed={copied}
      confirmedLabel={copiedLabel}
      onClick={() => void copy()}
    />
  );
});

export default CopyButton;
