"use client";

import { OTPInput, OTPInputContext } from "input-otp";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { READ_ONLY_SURFACE, useFormField } from "@/components/ui/form-field";
import { cn } from "@/lib/cn";
import { toLocaleDigits } from "@/lib/format";
import { useNonce } from "@/lib/security/nonce";

import {
  codeInputMode,
  extractCode,
  isCodeComplete,
  normalizeCode,
  type OneTimeCodeMode,
} from "./one-time-code-value";

export type { OneTimeCodeMode } from "./one-time-code-value";

/** One drawn box. Decoration — the field is the invisible input laid over the row. */
function CodeSlot({
  index,
  invalid,
  disabled,
  readOnly,
}: {
  index: number;
  invalid: boolean;
  disabled: boolean;
  readOnly: boolean;
}) {
  // The context's default value is `{}`, so a slot rendered outside an
  // `OTPInput` reads undefined rather than throwing. It cannot happen from
  // here — this component is not exported — and the guard costs one `?.`.
  const context = React.useContext(OTPInputContext);
  const slot = context?.slots?.[index];
  const locale = useLocale();
  const active = slot?.isActive ?? false;

  return (
    <div
      className={cn(
        // A floor and a ceiling rather than a fixed width. The source's
        // `h-12 w-10` slots plus its gaps are 300px for six of them, which is
        // wider than this repo's catalogue cell and wider than the content
        // column on a 320px phone — and a code is not always six characters.
        // So the row shares itself out, stops at 36px a box, and **wraps**;
        // `responsive`'s rule is reshape rather than shrink, and the two
        // alternatives are worse. Scrolling the row cannot work here at all:
        // the input is `position: absolute; inset: 0` inside the container, so
        // a scrolled row would leave its own boxes uncovered by the control.
        // Shrinking past legibility is the other one, and a 17px box is not a
        // box anybody can read a code out of.
        "rounded-control relative flex h-12 max-w-12 min-w-9 flex-1 items-center justify-center border",
        "text-foreground font-mono text-lg font-semibold transition-colors",
        invalid
          ? "border-danger"
          : active
            ? // The only focus indicator this control has: `input-otp` puts
              // `outline: 0 solid transparent` on the input inline, so the
              // native ring is gone by construction. Drawn on the slot the
              // caret is in, which says where the next character lands as well
              // as that the field is focused.
              "border-ring ring-primary/10 ring-3"
            : "border-border-strong",
        readOnly ? READ_ONLY_SURFACE : undefined,
        // A conditional class, deliberately **not** `disabled:opacity-50`.
        // This is a `<div>`; `:disabled` matches form elements, so the variant
        // would emit CSS that can never apply and the `disabled` cell would be
        // painted byte-for-byte as `default` — that defect, one control over,
        // and it was a green build there too.
        disabled ? "opacity-50" : undefined,
      )}
    >
      {/* Drawn in the locale's digits; the code itself stays Latin. The
          field's value is what a screen reader reads and what is submitted,
          and it is untouched. */}
      {slot?.char ? toLocaleDigits(slot.char, locale) : null}
      {/* The caret, and it is the one animation in this repo that is not
          decoration: the real one is `caret-color: transparent`, so without
          this a focused field says nothing about where the next character
          goes. Suppressed while read-only — the value is still selectable and
          copyable there, but nothing is going to be typed into it, and a caret
          is a promise that something will. */}
      {slot?.hasFakeCaret && !readOnly && (
        <span
          aria-hidden="true"
          className="bg-foreground animate-caret-blink absolute h-5 w-0.5 rounded-full"
        />
      )}
    </div>
  );
}

export interface OneTimeCodeInputProps {
  /** The code so far, never longer than `length`. Controlled. */
  value: string;
  /**
   * Called with the code the field now holds, already cleaned through `mode`.
   * A refused character does not call it.
   */
  onChange: (value: string) => void;
  /** How many characters the code has. */
  length?: number;
  /** What a character may be. Decides the keyboard and the filter. */
  mode?: OneTimeCodeMode;
  /** Called once the last character lands, however it arrived. */
  onComplete?: (value: string) => void;
  /** Visual state only — the announced state comes from `FormField`. */
  invalid?: boolean;
  disabled?: boolean;
  /** Falls back to `FormField`'s `readOnly` when unset. */
  readOnly?: boolean;
  autoFocus?: boolean;
  className?: string;
}

/**
 * A short code, typed or pasted or autofilled, one character per box.
 *
 * The second factor at sign-in, an emailed confirmation, a printed backup
 * code: a value that is read off somewhere else, used within a minute and
 * never stored.
 *
 * ## It is one control, and that is the whole design
 *
 * Six boxes is what it looks like. Six `<input>`s is what it must not be — that
 * is six controls to a screen reader, six tab stops, no target for
 * `autocomplete="one-time-code"` to fill, and a paste handler that has to
 * redistribute characters across siblings by hand. So there is **one** real
 * `<input>`, stretched invisibly over the whole row by `input-otp`, and the
 * boxes are drawn behind it.
 *
 * The consequence, and it is the half neither source block handled: the drawn
 * row is `aria-hidden`. Without it the code is in the accessibility tree twice
 * — once as the field's value and once as six stray characters — which is the
 * "six boxes" outcome arriving by a different door.
 *
 * ## What `input-otp` is and is not asked to do
 *
 * It owns one thing: the `selectionchange` bookkeeping that keeps the caret on
 * a single slot, which is the half that is silently wrong and the half jsdom
 * cannot hold. It is **not** asked what a character is. Its own
 * `REGEXP_ONLY_DIGITS` is `^\d+$`, and `\d` in JavaScript is ASCII — a Persian
 * operator typing `۱۲۳۴۵۶` into it gets an empty field and no explanation.
 * `one-time-code-value.ts` decides that instead, and is tested.
 *
 * Two of its defaults are turned off here rather than accepted:
 *
 * - `pushPasswordManagerStrategy="none"`, because the default runs a
 *   `setInterval(…, 1000)` for the life of the mount, walking ancestors with
 *   `getComputedStyle`. What it buys is widening the *input* so a password
 *   manager's badge lands past its edge — which does nothing for a row of
 *   boxes the input is invisibly laid over, and `/catalog/OneTimeCodeInput`
 *   mounts sixteen of these under a suite that has to take two identical
 *   consecutive screenshots.
 * - `noScriptCSSFallback={null}`, because the default renders a
 *   `<noscript><style>` into every instance hardcoding `white`, `black` and
 *   `4px`. Those are literals no token and no fork's brand can reach, so with
 *   scripting off a dark panel would get a white box — and the element's text
 *   is inside the catalogue cell every gate measures.
 *
 * ## An LTR island
 *
 * A code is a run of digits, Unicode class EN, and the bidi algorithm lays a
 * digit run out left-to-right inside a right-to-left paragraph. A row that
 * followed the panel's direction would put the first character on the right
 * and draw the code mirrored against the message the operator is reading it
 * out of. So `dir="ltr"`, on the **wrapper** rather than on the input, which is
 * the answer `MaskedInput` and `PhoneField` already give and the placement
 * `masked-input.tsx` records the reason for.
 *
 * The label, the description and the error are outside that wrapper and stay
 * in the panel's direction, because they are prose.
 */
export const OneTimeCodeInput = React.forwardRef<HTMLInputElement, OneTimeCodeInputProps>(
  function OneTimeCodeInput(
    {
      value,
      onChange,
      length = 6,
      mode = "digits",
      onComplete,
      invalid,
      disabled,
      readOnly,
      autoFocus,
      className,
    },
    ref,
  ) {
    const t = useTranslations("one-time-code");
    const hintId = React.useId();

    // `textbox` is what an `<input>` presents. The read-only state is taken
    // back out of the spread for `Input`'s reason: this element has the
    // platform's own `readonly` attribute, and a fact is stated once.
    const {
      "aria-readonly": inheritedReadOnly,
      "aria-describedby": describedBy,
      disabled: fieldDisabled,
      ...field
    } = useFormField({ role: "textbox" });

    const isReadOnly = readOnly ?? Boolean(inheritedReadOnly);
    const isDisabled = disabled || Boolean(fieldDisabled);

    const handleChange = (raw: string) => {
      const next = normalizeCode(raw, mode, length);

      /**
       * A refused character stops here, and **the box does not need writing
       * back by hand** — which is worth saying, because the opposite is true
       * one control over and the reasoning is not transferable.
       *
       * The hazard is real and `masked-input.tsx` records it: a refused
       * keystroke leaves the value unchanged, so a controlled input gets no
       * re-render in which to correct itself and the character stays in the
       * box. `MaskedInput` therefore assigns `box.value` before returning.
       *
       * It does not arise here because `OTPInput` keeps internal state and
       * sets it on *every* input event, controlled or not — so it re-renders
       * whatever we decide, finds its own `value` prop unchanged, and writes
       * the box back itself. A hand-written reset was tried first and removed
       * on the evidence: `e2e/catalogue.spec.ts` reports the same pass with it
       * and without it, and defensive code no gate can distinguish from its
       * own absence is code nobody can maintain.
       *
       * The *outcome* is still guarded rather than assumed. That test types a
       * letter into a digit field and asserts the box gives it up, so a
       * future `input-otp` that stopped keeping internal state would fail the
       * build rather than put a stray character in front of an operator.
       */
      if (next === value) return;

      onChange(next);
      // Ours rather than `input-otp`'s `onComplete`, which fires from an effect
      // comparing the previous render's length. This fires on the change that
      // filled the field, whether it was typed, pasted or autofilled, and
      // `isCodeComplete` is the module's so the rule is testable.
      if (isCodeComplete(next, length)) onComplete?.(next);
    };

    const nonce = useNonce();
    const hint = mode === "digits" ? t("digits", { length }) : t("characters", { length });

    return (
      <div className={cn("w-full", className)}>
        <div dir="ltr" className="w-full">
          <OTPInput
            {...field}
            ref={ref}
            value={value}
            onChange={handleChange}
            maxLength={length}
            inputMode={codeInputMode(mode)}
            // Explicit rather than left to the package's default, so the one
            // attribute this component exists for is in this repo's source.
            autoComplete="one-time-code"
            // The package appends an empty `<style>` and fills it through
            // `insertRule`. The rules would pass the content security policy;
            // the empty element does not, without the response's nonce.
            nonce={nonce}
            aria-describedby={[describedBy, hintId].filter(Boolean).join(" ")}
            readOnly={isReadOnly || undefined}
            disabled={isDisabled || undefined}
            autoFocus={autoFocus}
            // What people paste is very often the whole message rather than
            // the code in it. `extractCode` is why, and it is tested.
            pasteTransformer={(pasted) => extractCode(pasted, mode, length)}
            pushPasswordManagerStrategy="none"
            noScriptCSSFallback={null}
            containerClassName="relative w-full"
          >
            <div aria-hidden="true" className="flex w-full flex-wrap items-center gap-2">
              {Array.from({ length }, (_, index) => (
                <CodeSlot
                  key={index}
                  index={index}
                  invalid={invalid || Boolean(field["aria-invalid"])}
                  disabled={isDisabled}
                  readOnly={isReadOnly}
                />
              ))}
            </div>
          </OTPInput>
        </div>

        {/* How long the code is, which is a fact only this component knows.
            A screen reader is told the field's value and its name and nothing
            about how many characters it is waiting for — `maxlength` is not
            announced — and "enter the code" is a great deal less useful than
            "enter the six-digit code". Described rather than labelled, so it
            joins whatever `FormField` already says instead of replacing it. */}
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      </div>
    );
  },
);
