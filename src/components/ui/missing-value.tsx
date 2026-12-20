import * as React from "react";

import { cn } from "@/lib/cn";

export interface MissingValueProps extends Omit<
  React.ComponentPropsWithoutRef<"span">,
  "children"
> {
  /**
   * Which absence this is, in words, already translated.
   *
   * Required, and it is the whole component. The dash says *there is nothing
   * here*; this says which of the two things that means — nobody has entered
   * one, or nobody recorded whether there was one. `AuditTimeline` had to make
   * that distinction once already, and its answer is the precedent:
   * `valuesRecorded: false` renders as *"the values were not recorded"*, which
   * is a different claim from an empty-to-empty diff.
   *
   * No default, for a reason: a default here would ship one English word
   * from a base whose rule is that every word a person reads comes from
   * `messages/*.json`, and no scanner reads a parameter default until recently
   * taught one to.
   */
  reason: string;
}

/**
 * A value that is not there, said rather than left blank.
 *
 * An empty cell is ambiguous in a way that matters: it reads as *loading*, as
 * *zero*, and as *the column does not apply to this record*, and an operator
 * scanning a hundred rows has no way to tell which. So an absent value is an
 * em dash on screen and a word in the accessibility tree — a screen reader
 * announces nothing at all for a blank cell and "em dash" for a bare one,
 * neither of which is a fact about the record.
 *
 * **It is not `EmptyState`.** That is a whole region with nothing in it, and
 * its action is required because the next thing to do is create something.
 * This is one value inside a row that is otherwise full, and there is nothing
 * to do about it.
 *
 * ```tsx
 * {row.closedAt ? <RelativeTime value={row.closedAt} /> : <MissingValue reason={t("still-open")} />}
 * ```
 */
export const MissingValue = React.forwardRef<HTMLSpanElement, MissingValueProps>(
  function MissingValue({ reason, className, ...props }, ref) {
    return (
      <span ref={ref} {...props} className={cn("text-foreground-subtle", className)}>
        {/* The dash is the drawing and the word is the content, so each goes to
            the reader who can use it. `aria-hidden` on the dash rather than a
            `title`: a title is not announced reliably and is nothing at all on
            a touch screen. */}
        <span aria-hidden="true">—</span>
        <span className="sr-only">{reason}</span>
      </span>
    );
  },
);

export default MissingValue;
