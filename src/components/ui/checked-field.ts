/**
 * The verdict of a field that checks its own value.
 *
 * `ShebaInput`, `NationalIdInput` and `CardNumberInput` each carry a check
 * digit, and each owes the same three things once the value is complete. The
 * field is painted and announced invalid when the check fails, and not
 * before. What the check found (the bank, or the failure) goes into a
 * polite live region joined to the input's description. And that region is
 * always in the tree, because a live region that appears together with its
 * text is not reliably announced.
 *
 * Written once here rather than three times, on `ICON_HALO`'s terms. It is a
 * `.ts` rather than a component so jsdom-free tests can hold the rules and it
 * owes the catalogue nothing.
 */
import { cn } from "@/lib/cn";
import { toLatinDigits } from "@/lib/format";

export interface CheckedFieldState {
  /** Every slot is filled, so the check can be run at all. */
  complete: boolean;
  /** The check passed. Only meaningful once `complete`. */
  valid: boolean;
  /** What is said when the check fails. */
  failure: string;
  /** What is said when it passes, such as a bank's name. Nothing, if omitted. */
  found?: string;
  /** The id the status line takes. */
  statusId: string;
  /** Whatever the caller had already put in `aria-describedby`. */
  describedBy?: string;
}

/** The props for the input and for the status line beneath it. */
export function checkedFieldProps({
  complete,
  valid,
  failure,
  found = "",
  statusId,
  describedBy,
}: CheckedFieldState) {
  const failed = complete && !valid;
  return {
    input: {
      invalid: failed,
      "aria-describedby": [statusId, describedBy].filter(Boolean).join(" "),
      // `invalid` on `Input` is paint only, and `aria-invalid` normally comes
      // from `FormField`. This verdict is the field's own, so it is stated,
      // and only when true: an explicit `undefined` would override an error
      // the caller's `FormField` is announcing.
      ...(failed ? { "aria-invalid": true as const } : {}),
    },
    status: {
      id: statusId,
      role: "status" as const,
      "aria-live": "polite" as const,
      // Takes no room while empty.
      className: cn(
        "text-theme-xs leading-prose mt-1.5 empty:mt-0",
        failed ? "text-danger-strong" : "text-foreground-muted",
      ),
      children: !complete ? "" : valid ? found : failure,
    },
  };
}

/**
 * The digits in pasted text, in Latin, up to `max`. A value like this is
 * copied whole from a statement, a message or a card, with separators and
 * perhaps in Persian digits, and it replaces what was there.
 */
export function digitsFromPaste(text: string, max: number): string {
  return toLatinDigits(text).replace(/\D/g, "").slice(0, max);
}
