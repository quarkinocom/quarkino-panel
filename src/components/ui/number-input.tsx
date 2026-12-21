"use client";

import { Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useFormField } from "@/components/ui/form-field";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatCompactNumber, formatNumber, formatNumberWords, parseNumber } from "@/lib/format";

import { canStepNumber, stepNumber } from "./number-input-value";

/**
 * A field groups from five digits: `1234` is typed and read back whole, and
 * `12,345` has its separator. Figures elsewhere on a screen group from four.
 */
function grouped(value: number, locale: string): string {
  return formatNumber(value, { locale, useGrouping: "min2" });
}

export interface NumberInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max" | "step" | "children"
> {
  /** The canonical value. `null` is an empty field, and `0` is an answer. */
  value: number | null;
  /** Called with the number the field now holds, or `null` while it holds nothing readable. */
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  /** How far one press moves. Positive; anything else throws rather than stepping by nothing. */
  step?: number;
  /**
   * Draw the two step controls. On by default — a field without them is an
   * `Input`, which already exists.
   *
   * `NumberField` passes `false` unless its metadata asks for them, because a
   * quantity picked out of a set of three and an amount typed in full are not
   * the same task and only one of them is worth two buttons.
   */
  controls?: boolean;
  /**
   * What the number counts — `MB`, `%`, a currency code, `تومان` — drawn inside
   * the box at its end and read as part of the field's description.
   * A caller string, never a translation the component looks up.
   */
  unit?: string;
  /**
   * The figure in words under the field, in the current locale: «دوازده
   * میلیون و پانصد هزار تومان». It is what catches a tenfold typo, which a
   * grouped figure does not.
   *
   * It is in the field's description, so it is read with the field, and it
   * is spoken as it changes only once the typing has paused. A `min` or `max`
   * the value has left is said on the same line, in words, once editing
   * stops.
   */
  words?: boolean;
  /**
   * One-press values under the field, labelled as compact figures
   * (`۱۰۰ هزار`, `1M`). The one matching the value is pressed.
   */
  presets?: number[];
}

/** How long typing has to rest before the words are spoken. */
const SETTLE_MS = 800;

/**
 * A number with two controls beside it.
 *
 * **Not `<input type="number">`, and that is the whole design.** A number
 * input accepts ASCII digits only, so a Persian operator typing ۱۲۳ into one
 * gets an empty field and no explanation; it also brings a scroll wheel that
 * changes values while somebody is reading the page. So this is a text input
 * with `inputMode="decimal"`, which gets the numeric keypad on a phone without
 * the rest of it, and the arithmetic lives in `number-input-value.ts`.
 *
 * What the operator sees while editing is exactly what they typed —
 * reformatting mid-keystroke moves the caret and makes a field feel possessed
 * — and on blur it settles into the locale's digits and grouping. The
 * canonical value is a JS number the whole time. That contract came from
 * `NumberField`, which now renders through this rather than keeping a second
 * copy of it.
 *
 * **The bounds clamp a press, never a keystroke.** Typing `1` on the way to
 * `15` in a field whose floor is 10 must not snap to 10 under the caret;
 * whether the finished value is in range is the form's report, not the
 * control's edit. `min` and `max` still reach the element, because that is
 * what the source did and an assistive technology may read them.
 *
 * The two controls are ordinary flex siblings with **no direction fact between
 * them**: flex order follows `dir`, so the decrement stays at the inline start
 * in both writing directions.
 *
 * Under `readOnly` the controls are **absent** rather than disabled. A
 * read-only field is a value being shown rather than collected, and a dead
 * control beside it is an offer the field is not making — the same reading
 * `PhoneInput` applies to its dialling code.
 */
export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      value,
      onChange,
      min,
      max,
      step = 1,
      controls = true,
      disabled,
      readOnly,
      className,
      inputMode = "decimal",
      onBlur,
      onKeyDown,
      unit,
      words,
      presets,
      ...props
    },
    ref,
  ) {
    const t = useTranslations("number-input");
    const locale = useLocale();
    const wordsId = React.useId();

    // The caller wins, so a bare `<NumberInput readOnly />` outside a form
    // still hides its controls. `Input` makes the same decision for the field
    // itself — this reading is for the two buttons, so they cannot disagree
    // with the box they sit beside.
    const { "aria-readonly": inherited } = useFormField({ role: "textbox" });
    const isReadOnly = readOnly ?? Boolean(inherited);

    const [editing, setEditing] = React.useState<string | null>(null);
    // What a step just wrote, for a reader whose focus is on the button rather
    // than in the field. Nothing else touches it: typing is already announced
    // by the field, and echoing every keystroke here would talk over it.
    const [stepped, setStepped] = React.useState("");

    const shown =
      editing ??
      (value === null || value === undefined || Number.isNaN(value) ? "" : grouped(value, locale));

    function commit(next: number) {
      setEditing(null);
      setStepped(grouped(next, locale));
      onChange(next);
    }

    // The figure in words, with the unit after it. `formatNumberWords` refuses
    // what it cannot say exactly — past 10^24, more than nine decimals, a
    // locale it has no words for — and then there is no line rather than a
    // wrong one.
    const spell = (figure: number) => {
      try {
        const said = formatNumberWords(figure, { locale });
        return unit ? t("with-unit", { words: said, unit }) : said;
      } catch {
        return null;
      }
    };
    // Outside the bounds, said once the typing stops: `1` on the way to `15`
    // in a field whose floor is 10 is not a mistake yet.
    const breach =
      Boolean(words) &&
      editing === null &&
      value !== null &&
      ((min !== undefined && value < min) || (max !== undefined && value > max));
    const line = !words
      ? null
      : breach && value !== null
        ? min !== undefined && value < min
          ? t("below-min", { limit: spell(min) ?? grouped(min, locale) })
          : t("above-max", { limit: spell(max!) ?? grouped(max!, locale) })
        : value === null
          ? null
          : spell(value);
    const settled = useSettled(line, SETTLE_MS);

    const centred = controls && !isReadOnly && !props.start && !props.end && !unit;
    const field = (
      <Input
        ref={ref}
        type="text"
        inputMode={inputMode}
        // Latin identifiers and numbers read left to right even in a Persian
        // paragraph; without this a minus sign lands on the wrong end.
        dir="ltr"
        value={shown}
        disabled={disabled}
        readOnly={isReadOnly}
        min={min}
        max={max}
        // Centred between the two buttons, unless a unit sits in the box: a
        // number centred away from its own unit reads as two things. Otherwise
        // at the page's reading start, so a Persian form keeps its figures at
        // the right like every other value.
        valueStart={centred ? "own" : "page"}
        className={cn(controls && !isReadOnly && "min-w-0", centred && "text-center", className)}
        onChange={(event) => {
          setEditing(event.target.value);
          onChange(parseNumber(event.target.value));
        }}
        onBlur={(event) => {
          // Hand the field back to the formatter, so what is on screen agrees
          // with what is stored.
          setEditing(null);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          // Only where the buttons are. Without them this component is
          // documented as an `Input` with a parser behind it — which is what
          // `NumberField` renders for every NUMBER in every form — and a field
          // that quietly started stepping on an arrow key would be a change to
          // all of them.
          if (!controls || disabled || isReadOnly) return;
          const direction = event.key === "ArrowUp" ? 1 : -1;
          if (!canStepNumber(value, direction, { min, max })) return;
          // The page would otherwise scroll, which is what an arrow key does
          // in a single-line field with nothing listening.
          event.preventDefault();
          commit(stepNumber(value, direction, { step, min, max }));
        }}
        {...props}
        end={unit ? { text: unit } : props.end}
        aria-describedby={
          [props["aria-describedby"], words ? wordsId : undefined].filter(Boolean).join(" ") ||
          undefined
        }
        invalid={breach || props.invalid}
        // Only when breached: an explicit `undefined` here would overwrite
        // the `aria-invalid` an enclosing `FormField` hands the input.
        {...(breach ? { "aria-invalid": true } : {})}
      />
    );

    const extras = (words || presets?.length) && (
      <>
        {presets && presets.length > 0 && !isReadOnly && (
          <div role="group" aria-label={t("presets")} className="mt-2 flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                aria-pressed={value === preset}
                onClick={() => commit(preset)}
                className={cn(
                  // 24px at any density, a finger's width under a coarse
                  // pointer.
                  "text-theme-xs rounded-item inline-flex min-h-(--target-min) items-center px-2.5 font-medium tabular-nums ring-1 transition-colors ring-inset pointer-coarse:min-h-(--tap-target)",
                  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                  "disabled:cursor-not-allowed disabled:opacity-50",
                  value === preset
                    ? "bg-primary-subtle text-primary-strong ring-primary"
                    : "text-foreground-muted ring-border-strong hover:bg-surface-raised hover:text-foreground",
                )}
              >
                {formatCompactNumber(preset, { locale })}
              </button>
            ))}
          </div>
        )}
        {words && (
          <>
            <p
              id={wordsId}
              className={cn(
                "text-theme-xs leading-prose mt-1.5 empty:mt-0",
                breach ? "text-danger-strong" : "text-foreground-muted",
              )}
            >
              {line}
            </p>
            {/* Spoken only once the typing rests: a reading on every keystroke
                talks over the typing it is reading. */}
            <span role="status" aria-live="polite" className="sr-only">
              {settled}
            </span>
          </>
        )}
      </>
    );

    if (!controls || isReadOnly) {
      return extras ? (
        <div>
          {field}
          {extras}
        </div>
      ) : (
        field
      );
    }

    const control = (direction: 1 | -1, label: string, glyph: React.ReactNode) => (
      <Button
        type="button"
        variant="outline"
        aria-label={label}
        // Never `hidden`: a control that vanishes at a bound moves the field
        // under the pointer that was aiming at it.
        disabled={disabled || !canStepNumber(value, direction, { min, max })}
        onClick={() => commit(stepNumber(value, direction, { step, min, max }))}
        // A square, unconditionally 44 — so `size="icon"` plus a size rather
        // than `size="icon"` alone. The primitive's square is the 36px
        // one dense chrome uses; this one has to be exactly as tall as the
        // field between the two of them, and a field is 44 whatever is doing
        // the pointing.
        size="icon"
        className="size-11 shrink-0"
      >
        {glyph}
      </Button>
    );

    const stepper = (
      <div className="flex items-center gap-2">
        {control(-1, t("decrement"), <Minus className="size-4" aria-hidden="true" />)}
        {field}
        {control(1, t("increment"), <Plus className="size-4" aria-hidden="true" />)}
        {/* `role="status"` as well as the live attribute: `aria-live` on a
            bare span gives it no role, and a screen reader in browse mode then
            has nothing to land on. The role is what makes it a region. */}
        <span role="status" aria-live="polite" className="sr-only">
          {stepped}
        </span>
      </div>
    );
    return extras ? (
      <div>
        {stepper}
        {extras}
      </div>
    ) : (
      stepper
    );
  },
);

/**
 * `value`, once it has stopped changing for `delay` milliseconds, and `null`
 * until then. The timer's own callback sets the state, so nothing is set in
 * the body of an effect.
 */
function useSettled<T>(value: T, delay: number): T | null {
  const [settled, setSettled] = React.useState<{ value: T } | null>(null);
  React.useEffect(() => {
    const timer = setTimeout(() => setSettled({ value }), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled && Object.is(settled.value, value) ? settled.value : null;
}
