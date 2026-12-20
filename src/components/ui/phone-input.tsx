"use client";

import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { useFormField } from "@/components/ui/form-field";
import { MaskedInput } from "@/components/ui/masked-input";
import { toLatinDigits } from "@/lib/format";
import { NativeSelect } from "@/components/ui/native-select";

import {
  diallingCodes,
  nationalMask,
  nationalPlaceholder,
  phoneParts,
  phoneValue,
  type DiallingCodeEntry,
} from "./phone-input-value";

export interface PhoneInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "dir" | "children"
> {
  /** The canonical value: `+<code><national>` with nothing between, or empty. */
  value: string;
  /** Called with the canonical value. Emptying the digits sends `""`, never a bare code. */
  onChange: (value: string) => void;
  /**
   * The dialling codes offered, `+`-prefixed. An empty or absent list falls
   * back to a short overridable set — which countries a product serves is a
   * fork's decision, and the base does not make it.
   *
   * An entry may carry what a fork knows about the numbers under it:
   * `{ code: "+98", pattern: "^9\\d{9}$", grouping: [3, 3, 4] }`. The
   * grouping is how the digits are drawn while typing; the pattern is what
   * `phoneIssue` holds a finished number to.
   */
  codes?: readonly DiallingCodeEntry[];
  /**
   * Names the dialling-code half. The field's own label reaches the number
   * through `FormField`; this half is its own control and announces as an
   * unlabelled combo box without a name of its own.
   */
  label: string;
}

/**
 * A phone number, kept canonical.
 *
 * The country code is its **own control**, which is the point rather than a
 * layout choice: the stored value is assembled from two known parts rather
 * than parsed out of free text, so `+98 912 345 6789`, `0912 345 6789` and
 * `00989123456789` cannot end up as three different records of one person.
 * Persian digits are converted on the way in for the same reason. The shape
 * itself — split, join, digit conversion — lives in `phone-input-value.ts`,
 * and `PhoneField` is the adapter that hands it a `SchemaForm` field; import
 * this directly in a hand-written form instead of inventing metadata.
 *
 * The wrapper is an LTR island and the `tel` input carries **no
 * direction-sensitive utility at all** — the two halves are ordinary flex
 * siblings. Chromium gives `input[type="tel"]` its own `direction: ltr`
 * whatever the panel says, so a logical property written on that element is
 * logical in a direction the rest of the panel is not, which is what that renders. `dir="rtl"` on the input would be the wrong fix too: a
 * phone number is a Latin run, and bidi reordering carries the leading `+` to
 * the far end of it.
 *
 * `readOnly` renders the dialling code rather than disabling it. This
 * half was `schema-forms`' one example of the fourth shape, on the true
 * grounds that a native `<select>` ignores `readonly` — and the example
 * stopped holding the moment `SELECT` stopped being disabled: the field would
 * have been a faded box beside a full-opacity one, two different claims about
 * one value. The code takes the same read-only input `SELECT` does, so both
 * halves are one thing and both keep a tab stop.
 */
export const PhoneInput = React.forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  {
    value,
    onChange,
    codes: offered,
    label,
    disabled,
    readOnly,
    inputMode = "tel",
    autoComplete = "tel-national",
    ...props
  },
  ref,
) {
  const entries = diallingCodes(offered);
  const codes = entries.map((entry) => entry.code);
  const { code, national } = phoneParts(value, codes);
  const entry = entries.find((candidate) => candidate.code === code) ?? { code };

  // The caller wins; a `FormField readOnly` covers a caller who said nothing.
  // `Input` makes the same decision for the number half on its own — this
  // reading is for the code half, so the two cannot disagree about which
  // control it renders as.
  const { "aria-readonly": inherited } = useFormField({ role: "textbox" });
  const isReadOnly = readOnly ?? Boolean(inherited);

  /**
   * What the operator typed, for as long as it is still what they are typing.
   *
   * The stored value is normalised: `0912…` is kept as `+98912…`. Shown
   * straight back, that would make a typed leading `0` vanish under the caret,
   * and a lone `0` look like a key that did nothing. So the field shows the
   * text as typed while the value it produced is still the value being
   * rendered, and the stored form once the operator leaves the field — or the
   * moment the value changes from outside. Read here rather than synced by an
   * effect: `draft.value !== value` is what retires it.
   */
  const [draft, setDraft] = React.useState<{ text: string; value: string } | null>(null);
  const shown = draft && draft.value === value ? draft.text : national;

  const setParts = (nextCode: string, nextNational: string) => {
    onChange(phoneValue(nextCode, nextNational));
  };

  const codeId = React.useId();

  return (
    <div className="flex gap-2" dir="ltr">
      {isReadOnly ? (
        <Input id={codeId} aria-label={label} readOnly value={code} className="w-28 shrink-0" />
      ) : (
        <NativeSelect
          id={codeId}
          aria-label={label}
          value={code}
          disabled={disabled}
          onChange={(event) => setParts(event.target.value, shown)}
          className="w-28 shrink-0"
        >
          {codes.map((candidate) => (
            <option key={candidate} value={candidate}>
              {candidate}
            </option>
          ))}
        </NativeSelect>
      )}
      {/* The national digits, grouped as they are typed — `912 345
          6789` is checkable at a glance and `9123456789` is not. The template
          follows the digits, so a trunk `0` joins the first group, and the
          caret is `MaskedInput`'s, which holds its place through a regroup.
          Drawn in the reader's digits; stored in Latin ones. */}
      <div className="min-w-0 flex-1">
        <MaskedInput
          ref={ref}
          type="tel"
          mask={nationalMask(shown, entry)}
          digits="locale"
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={nationalPlaceholder(entry)}
          value={shown}
          disabled={disabled}
          readOnly={isReadOnly}
          // Not the template's mono: a phone number is read, not compared
          // against a printed code.
          className="font-sans"
          {...props}
          onValueChange={(digits) => {
            const next = phoneValue(code, digits);
            setDraft({ text: digits, value: next });
            onChange(next);
          }}
          onBlur={(event) => {
            setDraft(null);
            props.onBlur?.(event);
          }}
          // A number pasted with its international prefix — `+98 912…`,
          // `0098 912…` — is taken whole, before the template sees it. The
          // template keeps digits only, so it would drop the `+` and hand
          // `98912…` on as though the code were part of the number.
          onPaste={(event) => {
            props.onPaste?.(event);
            if (event.defaultPrevented) return;
            const text = event.clipboardData.getData("text");
            if (!/^\s*(\+|00)/.test(toLatinDigits(text))) return;
            event.preventDefault();
            setDraft(null);
            onChange(phoneValue(code, text));
          }}
        />
      </div>
    </div>
  );
});
