import * as React from "react";

import { MissingValue } from "@/components/ui/missing-value";
import { cn } from "@/lib/cn";

export interface Fact {
  /** Stable across renders; the key and nothing a reader sees. */
  id: string;
  /** What the value is, already translated. */
  label: string;
  /**
   * The value itself. `undefined`, `null` and the empty string are all *not
   * recorded* and render through `MissingValue` rather than as a blank line.
   *
   * A `ReactNode` rather than a string because a fact is routinely a component
   * — `RelativeTime`, `NumberValue`, `StatusChip`, `CopyableValue`. When it is
   * one, `dir` below is the caller's business and this leaves it alone.
   */
  value?: React.ReactNode;
  /**
   * Which absence this is, when there is no value. Handed straight to
   * `MissingValue`.
   *
   * **Required, even on a fact that always has a value today.** It is required
   * for `MissingValue`'s own reason — the dash says *there is nothing here*
   * and this says which of the two things that means — and the fallback that
   * suggests itself, reusing the label, is the trap rather than the shortcut:
   * a reader would hear *"phone"* announced where the component promised to
   * say why the phone is not there, which is the ambiguity it exists to
   * remove. The base's demo values are all present; the first fork to put a
   * real backend behind this will have nulls, and a required word is what
   * stops that day producing nine blank lines.
   */
  missingReason: string;
  /**
   * Shown instead of the dash where there is no value: the caller's own word
   * for this absence, such as *Not shipped yet*. It is the one thing drawn, and
   * it is read as it is; without it the dash is drawn, and `missingReason` is
   * what a screen reader hears.
   */
  missingShown?: string;
  /**
   * Override the direction of this one value.
   *
   * `undefined` means `auto`, which is right for every value measured here.
   * The case it cannot get right is a phrase that *opens* with a Latin word
   * and continues in Persian — "iPhone ۱۵ پرو مکس" resolves `ltr` on its first
   * strong letter and is a Persian phrase. First-strong is a heuristic, so the
   * escape from it is a value, not an argument.
   */
  dir?: "ltr" | "rtl";
}

export interface FactListProps extends Omit<React.ComponentPropsWithoutRef<"dl">, "children"> {
  items: readonly Fact[];
  /**
   * How many columns the pairs sit in on a wide viewport. One column below
   * `lg` either way — a two-column grid at 375px gives each value about 150px,
   * and an email does not fit in that.
   */
  columns?: 1 | 2;
  /**
   * `stacked` puts each label over its value, in `columns` columns. `aligned`
   * is the key-value card: one column, labels in a column of their own beside
   * the values.
   *
   * The label column is as wide as the longest label and no wider than 40% of
   * the list (`kv-grid`), so a short set of labels does not leave a third of
   * the card empty and a long one does not squeeze the values. A value wraps
   * and is never cut with an ellipsis. `columns` does not apply to it.
   */
  layout?: "stacked" | "aligned";
}

/**
 * The facts about one record, as terms and their definitions.
 *
 * **It is a `<dl>`, and that is the point rather than a detail.** Nine pairs
 * written as eighteen `<p>` are eighteen unrelated paragraphs to a screen
 * reader: the pairing lives in the spacing, which is a fact about the drawing
 * and not about the record. `<dt>`/`<dd>` puts it in the semantics, where a
 * reader who is not looking at the page can still use it.
 *
 * **Direction is decided per value, and `dir="auto"` is what decides it.**
 * This is the half no call site remembers, and it had already shipped wrong
 * twice — under `fa` the profile rendered `+98 21 0000 0000` as
 * `0000 0000 21 98+` and `Phoenix, Arizona, United States.` as
 * `.Phoenix, Arizona, United States`. A leading `+` and a trailing `.` are
 * bidi-neutral, so an RTL line carries them to the far end. Measured in a
 * browser inside a `dir="rtl"` container, `auto` against the values this base
 * actually holds:
 *
 * | value | inherited | `dir="auto"` |
 * |---|---|---|
 * | `+98 21 0000 0000` | rtl — wrong | **ltr** |
 * | `Phoenix, Arizona, United States.` | rtl — wrong | **ltr** |
 * | `ada@example.com` · `https://x.com/` | rtl — wrong | **ltr** |
 * | `AS4568384` · `ERT 2489` | rtl — wrong | **ltr** |
 * | `تهران، ایران` | rtl | **rtl** |
 * | `۰۹۱۲ ۱۲۳ ۴۵۶۷` | rtl | **ltr** |
 *
 * The last row is the one worth keeping: Persian digits are class EN, not
 * strong, so a phone written in them still reads left to right — which is what
 * a reader does with it. `editor-direction.ts` records the same fact from the
 * other side, where hand-written code-point ranges once called `۱۲۳۴`
 * right-to-left.
 *
 * `auto` rather than this repo's own `detectDirection`: the browser's
 * first-strong pass is the one that will lay the text out, so asking it
 * directly cannot disagree with itself. A second opinion computed in
 * JavaScript can.
 *
 * **Only the value carries a direction, and only for its own text.** The label
 * is UI copy in the panel's own language and takes the page's direction like
 * every other word on it. So does the cell: the value's direction is on an
 * inline box inside it, which is placed on the start side of the page. A
 * direction on the cell itself once put `۰ / ۰` and a Latin sentence on the far
 * side of a Persian card.
 *
 * ```tsx
 * <FactList
 *   columns={2}
 *   items={[
 *     { id: "phone", label: t("phone"), value: user.phone, missingReason: t("no-phone") },
 *     { id: "city", label: t("city"), value: user.city, missingReason: t("no-city") },
 *   ]}
 * />
 * ```
 */
export const FactList = React.forwardRef<HTMLDListElement, FactListProps>(function FactList(
  { items, columns = 2, layout = "stacked", className, ...props },
  ref,
) {
  const aligned = layout === "aligned";
  return (
    <dl
      ref={ref}
      {...props}
      className={cn(
        aligned ? "kv-grid gap-x-6 gap-y-3" : "grid grid-cols-1 gap-4 lg:gap-7",
        !aligned && columns === 2 && "lg:grid-cols-2 2xl:gap-x-32",
        className,
      )}
    >
      {items.map((fact) => {
        // Empty string counts as absent: a value nobody filled in arrives as
        // "" from a form far more often than as null, and rendering it draws a
        // label with nothing under it — the blank line this component exists
        // to refuse.
        const missing = fact.value === undefined || fact.value === null || fact.value === "";
        return (
          // `min-w-0`: a grid item's automatic minimum is its content, so a long
          // address would widen its column over the one beside it.
          <div key={fact.id} className="min-w-0">
            <dt
              className={cn(
                "text-foreground-muted text-xs leading-normal",
                // The label column is sized by its labels, so a label has to be
                // allowed to wrap once it reaches the 40% cap.
                aligned ? "min-w-0 break-words" : "mb-2",
              )}
            >
              {fact.label}
            </dt>
            <dd
              // `wrap-anywhere` because a value is the record's and not the
              // panel's: an API key, a hash or a URL arrives as one token with
              // nothing to wrap on, and a grid column will not shrink below
              // it. `break-words` was not enough: it wraps a token only after
              // the box is sized, so an email in an inline box still overflowed
              // into the next column; `anywhere` counts in the sizing. Without this the pair pushes its own column wide and the
              // page body scrolls sideways, which `responsive` names as the
              // one thing it must never do. `min-w-0` is the other half — a
              // grid item's automatic minimum is its content, so the column
              // has to be told it may be narrower than the word in it.
              // The cell keeps the page's direction, so the value sits on the
              // line's start in either language.
              className="text-foreground min-w-0 text-start text-sm font-medium wrap-anywhere"
            >
              {missing && fact.missingShown ? (
                <span className="text-foreground-subtle font-normal">{fact.missingShown}</span>
              ) : missing ? (
                <MissingValue reason={fact.missingReason} />
              ) : (
                // The value's own direction, `auto` unless the caller overrode
                // it, on a box of its own: its text reads its own way, and the
                // box is placed by the page's.
                <span
                  dir={fact.dir ?? "auto"}
                  className="inline-block max-w-full min-w-0 wrap-anywhere"
                >
                  {fact.value}
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
});

export default FactList;
