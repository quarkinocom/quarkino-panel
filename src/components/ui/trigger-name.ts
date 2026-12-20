import * as React from "react";

import { useFormFieldLabelId } from "@/components/ui/form-field";

/**
 * The name of a picker's trigger: its label, and then what it shows.
 *
 * `DatePicker` and `TimePicker` open on a button whose content is the chosen
 * value, and both named that button by its label alone — `aria-label` from a
 * caller, or the `<label>` a `FormField` draws. Either one replaces the
 * content, so the value was never announced ("Due date, button", whatever the
 * date), and a voice-control user who said the date they could see reached
 * nothing. That is WCAG 2.5.3, Label in Name. Axe found only the `aria-label`
 * half, in `FilterBar`, because its rule reads that attribute; the `FormField`
 * half is the same defect written with `htmlFor`.
 *
 * The answer is `aria-labelledby` naming the label source first and the
 * reading second — "Due date 23 Sep 2026" — so the name carries the label and
 * contains the visible text. When the reading *is* the label, as for a filter
 * whose placeholder is its own name, it is said once.
 */
export function triggerLabelledBy({
  source,
  readingId,
  ariaLabel,
  reading,
}: {
  /** The element carrying the label: the caller's hidden copy, or the field's `<label>`. */
  source: string | undefined;
  readingId: string;
  ariaLabel: string | undefined;
  reading: string;
}): string | undefined {
  if (!source) return undefined;
  if (ariaLabel !== undefined && reading === ariaLabel) return source;
  return `${source} ${readingId}`;
}

/**
 * The ids a trigger needs. The caller renders its `aria-label`, if it has one,
 * as `<span id={ownLabelId} hidden>` inside the button — `aria-labelledby` reads
 * a hidden element's text, and the button's visible content stays the reading —
 * and puts `readingId` on the element that shows the value.
 */
export function useTriggerName(ariaLabel: string | undefined, reading: string) {
  const fieldLabelId = useFormFieldLabelId();
  const ownLabelId = React.useId();
  const readingId = React.useId();
  const labelledBy = triggerLabelledBy({
    source: ariaLabel ? ownLabelId : fieldLabelId,
    readingId,
    ariaLabel,
    reading,
  });
  return { labelledBy, ownLabelId, readingId };
}
