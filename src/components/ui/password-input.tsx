"use client";

import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/cn";

import {
  assessPassword,
  ruleId,
  ruleMessage,
  type PasswordBand,
  type PasswordRule,
} from "./password-strength";

export type { PasswordRule } from "./password-strength";

/**
 * The fill, by band.
 *
 * `strong` and `complete` share a colour on purpose: what separates them is
 * one more filled segment and one more ticked row, and inventing a second
 * green would be a colour difference nobody could name. `none` never draws a
 * fill at all.
 */
const FILL: Record<PasswordBand, string> = {
  none: "",
  weak: "bg-danger",
  fair: "bg-warning",
  strong: "bg-success",
  complete: "bg-success",
};

/**
 * The same bands as text, one tier up.
 *
 * `-strong` rather than the base role, for the reason the semantic tier grew
 * those steps at all: five of six `StatusChip` tones failed WCAG AA as text
 * until it did, and a word this small is exactly that case.
 */
const WORD: Record<PasswordBand, string> = {
  none: "text-foreground-subtle",
  weak: "text-danger-strong",
  fair: "text-warning-strong",
  strong: "text-success-strong",
  complete: "text-success-strong",
};

export interface PasswordInputProps extends Omit<InputProps, "type" | "children"> {
  /**
   * The rules the readout counts, in the order they are drawn.
   *
   * **Absent means no readout at all** — just the field and its reveal. Which
   * policy a product enforces is a fork's decision, and the base does not make
   * it; the same bargain `PhoneInput.codes` and `Editor.onUploadImage` strike.
   */
  rules?: readonly PasswordRule[];
  /** Starts revealed. For a catalogue cell and a fork that has a reason; rarely otherwise. */
  defaultRevealed?: boolean;
}

/**
 * A password, with the one control that makes it typeable.
 *
 * The reveal is the whole point and it is why this is a primitive: the base
 * already had **three** hand-rolled copies of it — two of them a
 * `<span onClick>` with no role, no tab stop and no accessible name, one of
 * them on the sign-in page — and every gate passed, because axe sweeps
 * catalogue entries and a span carries nothing for `button-name` to fire on.
 * That is the shape exactly: behaviour that is not a primitive gets written
 * again, worse, each time.
 *
 * So: a real `<button type="button">`, named in both states, carrying
 * `aria-pressed` so the state is announced rather than drawn, and 44px square
 * on a coarse pointer. The field keeps end padding the width of it, because
 * the copies put the glyph over the value and a long password ran underneath.
 *
 * **The field takes the panel's direction, and `dir="auto"` was tried and
 * refused.** A revealed Latin password inside a Persian panel is a
 * left-to-right run in a right-to-left box, so a long one is cut off at its
 * *beginning* — the defect a Latin filename has in this panel, one control
 * over, and first-strong is the standing fix for it. Here it makes a worse
 * one, and the reason is a rule arriving one control along: `pe-12`
 * reserves the glyph's width against the **input's own** direction, while the
 * button is positioned against the **wrapper's**. Give the input `dir="auto"`
 * and the two resolve opposite ways in a Persian panel — the padding goes to
 * the right, the button stays on the left, and the eye sits on top of the
 * first characters of the password. It is in the baseline of the run that
 * found it and it is not subtle.
 *
 * So the field aligns the way every other field on the form does, which is
 * also the answer that needs no argument at the call site: a password box that
 * aligned differently from the email box above it reads as broken however
 * correct its bidi is.
 *
 * The readout is `password-strength.ts`, and it is a **courtesy, never a
 * gate**: whether the password is acceptable is decided where it is stored.
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { rules, defaultRevealed = false, className, disabled, autoComplete, ...props },
    ref,
  ) {
    const t = useTranslations("password");
    const [revealed, setRevealed] = React.useState(defaultRevealed);

    // The readout reads the value it is shown. A caller holding an
    // uncontrolled field gets the field and the reveal and no readout, which
    // is honest — there is nothing here to assess.
    const value = typeof props.value === "string" ? props.value : "";
    const { results, met, total, band } = assessPassword(value, rules ?? []);

    return (
      <div className="w-full">
        <div className="relative">
          <Input
            ref={ref}
            type={revealed ? "text" : "password"}
            autoComplete={autoComplete}
            disabled={disabled}
            // The width of the control beside it, so a long value stops at the
            // glyph rather than running under it.
            className={cn("pe-12", className)}
            {...props}
          />
          <button
            type="button"
            aria-pressed={revealed}
            aria-label={revealed ? t("hide") : t("show")}
            disabled={disabled}
            onClick={() => setRevealed((shown) => !shown)}
            className={cn(
              "text-foreground-subtle hover:text-foreground focus-visible:outline-ring absolute inset-y-0 end-0",
              "rounded-control flex w-12 items-center justify-center transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {revealed ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {total > 0 && (
          <div className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <div
                role="meter"
                aria-label={t("strength")}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={met}
                // The word, because `aria-valuenow` is read as a bare digit and
                // "three" is not "three of four rules, which reads as fair".
                aria-valuetext={t(`strength-${band}`)}
                className="flex h-1 min-w-0 flex-1 gap-1"
              >
                {results.map((result, index) => (
                  <span
                    key={ruleId(result.rule)}
                    className={cn(
                      "flex-1 rounded-full transition-colors",
                      // A tint of the foreground rather than `surface-sunken`:
                      // in dark that token and the page background are the same
                      // value, so an unfilled segment there would not be a faint
                      // segment, it would be no segment. `Progress` measured
                      // this and records it.
                      index < met ? FILL[band] : "bg-foreground-subtle/25",
                    )}
                  />
                ))}
              </div>
              {/* Polite rather than assertive, and on the word rather than on
                  the rows: the word changes only when the band does, while the
                  rows change on almost every keystroke and would talk over the
                  field. */}
              <span aria-live="polite" className={cn("shrink-0 text-xs font-medium", WORD[band])}>
                {t(`strength-${band}`)}
              </span>
            </div>

            <ul className="flex flex-col gap-1.5">
              {results.map((result) => {
                const message = ruleMessage(result.rule);
                return (
                  <li
                    key={ruleId(result.rule)}
                    className={cn(
                      "flex items-start gap-2 text-xs transition-colors",
                      result.met ? "text-success-strong" : "text-foreground-subtle",
                    )}
                  >
                    {/* A ring, not a cross. An ✗ says the rule failed, and a
                        password somebody has not finished typing has not failed
                        anything. */}
                    {result.met ? (
                      <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="min-w-0">{t(message.key, message.values)}</span>
                    {/* The state in words. The glyph and the colour are the two
                        encodings a screen reader gets nothing from. */}
                    <span className="sr-only">{result.met ? t("met") : t("unmet")}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    );
  },
);
