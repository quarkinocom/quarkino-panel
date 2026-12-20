/**
 * Which `aria-*` attributes belong on a popover panel.
 *
 * Split out of `popover.tsx` for the reason `status-readout-side.ts` and
 * `toolbar-hint.ts` were: this is the half that can be *wrong*. It is not
 * geometry, but it has the same property — the mistakes are silent. An
 * `aria-labelledby` pointing at an element that was never rendered is a
 * dangling reference, and a panel carrying both a `labelledby` and an
 * `aria-label` announces only one of them while somebody keeps translating the
 * other.
 *
 * Radix gives every popover panel `role="dialog"`, so it *has* an accessible
 * name whether or not anyone supplied one — an unnamed one is announced as
 * bare "dialog". `PopoverHeader` is what supplies it, and it can only do that
 * if something decides between the header's title and whatever the caller
 * passed. That decision is here rather than inline, because it is three rules
 * and each of them is a real mistake somebody makes by hand.
 */

export interface PopoverLabellingInput {
  /** A `PopoverHeader` rendered a title, so `titleId` names a real element. */
  hasTitle: boolean;
  /** A `PopoverHeader` rendered a description, so `descriptionId` does too. */
  hasDescription: boolean;
  titleId: string;
  descriptionId: string;
  /**
   * The id of a hidden element holding the caller's `label` prop, when one was
   * given — a name for a panel with no visible heading, which can join a
   * `labelledby` list where an `aria-label` cannot.
   */
  labelId?: string;
  /** The enclosing `FormField`'s label, when the panel was opened from one. */
  fieldLabelId?: string;
  /** Whatever the caller put on `PopoverContent` itself. */
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
}

export interface PopoverLabelling {
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

/**
 * The three rules, in the order they resolve.
 *
 * 1. **A caller's `aria-labelledby` outranks the header's.** The caller may be
 *    pointing at a heading outside the panel — the row this popover was opened
 *    from, say — and that is a thing they know and this component does not.
 * 2. **An `aria-label` beside any `labelledby` is dropped.** Accessible-name
 *    computation gives `aria-labelledby` precedence, so returning both would
 *    leave a string that is written, translated and maintained and never once
 *    read aloud. Dropping it here means the conflict shows up as a missing
 *    attribute rather than as a label nobody can explain.
 * 3. **An id is never emitted for an element that was not rendered.** No
 *    header means no `titleId` in the DOM; pointing at it anyway is a dangling
 *    reference, which is worse than having no name at all because it looks
 *    like the panel is named.
 * 4. **A panel opened from a form field is named after the field first**
 *   . "Choose a date" is what the panel is for; *which* date is the
 *    field's label, and a form with two date fields has two panels a screen
 *    reader would otherwise announce identically. Prepended to the header's
 *    title or the `label` prop — never to a caller's own `aria-labelledby`,
 *    which rule 1 already says they know better than this does.
 *
 * The described-by half follows 1 and 3 and has no equivalent of 2 — there is
 * no `aria-description` in play, so nothing can conflict.
 */
export function popoverLabelling({
  hasTitle,
  hasDescription,
  titleId,
  descriptionId,
  labelId,
  fieldLabelId,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
}: PopoverLabellingInput): PopoverLabelling {
  const own = hasTitle ? titleId : labelId;
  // A caller's `aria-label` cannot join a list of ids, so where it is the only
  // name the panel has, it stays the name and the field is not prepended —
  // rule 2 would otherwise drop the one string that says what the panel is.
  const labelledBy =
    ariaLabelledBy ??
    (own ? [fieldLabelId, own].filter(Boolean).join(" ") : ariaLabel ? undefined : fieldLabelId);
  const describedBy = ariaDescribedBy ?? (hasDescription ? descriptionId : undefined);

  return {
    "aria-labelledby": labelledBy,
    // Rule 2: only when nothing else names the panel.
    "aria-label": labelledBy ? undefined : ariaLabel,
    "aria-describedby": describedBy,
  };
}
