"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { OVERFLOW_COUNT_SIZE, hitSlop } from "@/components/ui/hit-slop";
import { MissingValue } from "@/components/ui/missing-value";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/** How many are drawn before the rest become a count. */
export const DEFAULT_OVERFLOW_MAX = 3;

export interface OverflowItem {
  /**
   * The thing's own name, already the record's value rather than a translated
   * label — a category, a person, a tag.
   */
  label: string;
  /** Only read by `item="avatar"`. Absent or broken falls back to initials. */
  image?: string | null;
}

export type OverflowGroupItem = "tag" | "avatar";

export interface OverflowGroupProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children"
> {
  items: readonly OverflowItem[];
  /**
   * What each one is drawn as.
   *
   * `tag` is a `Badge` per item, in a row that does not wrap. `avatar` is an
   * `Avatar` per item, overlapping toward the reading direction.
   */
  item?: OverflowGroupItem;
  /** How many are drawn before the rest become a count. */
  max?: number;
  /**
   * Which absence an empty set is, in words, already translated.
   *
   * Required, because a row with no categories and a row whose categories were
   * never recorded are different facts and only the caller knows which this
   * is. See `MissingValue`.
   */
  absent: string;
}

/**
 * Several peers in the space of a few, with the rest one press away.
 *
 * Two presentations from the sixteen screens, and they are one component
 * because they agree on the only hard part: **the +N has to be reachable, not
 * decorative.** A row cannot grow, so a list of five categories or eight
 * assignees shows three and a count — and a count that is merely drawn tells a
 * keyboard or a screen-reader user that something is hidden and gives them no
 * way to it.
 *
 * So the count is a real `<button>` opening a `Popover` that lists the rest.
 * It is the same answer for both presentations, which is the argument against
 * writing it twice: this repo already has the record of what two of one thing
 * costs — `CopyButton` exists because there were two copy buttons that
 * disagreed, and `PasswordInput` replaced three separate broken reveals.
 *
 * ```tsx
 * <OverflowGroup
 *   item="avatar"
 *   items={row.assignees.map((p) => ({ label: p.name, image: p.avatar }))}
 *   absent={t("nobody-assigned")}
 * />
 * ```
 *
 * **The tones are not an axis.** Every tag is drawn neutral, because `ui` is
 * firm that colour never carries meaning alone and a row of six differently
 * coloured category chips is a legend the reader has to hold in their head.
 * A value that *is* a state is a `StatusChip`, which requires its tone and
 * draws a distinct shape per tone.
 */
export const OverflowGroup = React.forwardRef<HTMLDivElement, OverflowGroupProps>(
  function OverflowGroup(
    { items, item = "tag", max = DEFAULT_OVERFLOW_MAX, absent, className, ...props },
    ref,
  ) {
    const t = useTranslations("cells");
    /**
     * The count is a 24px chip and `responsive` asks for 44 under a finger.
     * Grown only where a finger is doing the pointing — expanding it for a
     * mouse would reach into the next column and turn a correct click into
     * that cell's.
     */
    const coarse = useMediaQuery("(pointer: coarse)");
    const slop = hitSlop(OVERFLOW_COUNT_SIZE);

    if (items.length === 0) {
      return <MissingValue reason={absent} className={className} />;
    }

    // A remainder of one is drawn rather than counted: "+1" beside three chips
    // takes the same room as the fourth chip and says less.
    const shown = items.length === max + 1 ? items : items.slice(0, max);
    const hidden = items.slice(shown.length);

    return (
      <div ref={ref} {...props} className={cn("flex min-w-0 items-center gap-1", className)}>
        <ul role="list" className={cn("flex min-w-0 items-center", item === "tag" && "gap-1")}>
          {shown.map((entry, index) => (
            <li
              key={index}
              className={cn(
                "min-w-0",
                // Overlapping toward the reading direction, so a logical
                // margin and not a transform: `a11y-rtl` is explicit that
                // `translate-x` is the half a direction sweep cannot see, and
                // this is exactly the case where a physical inset would leave
                // the stack fanning the wrong way in Persian with no CSS error
                // to show for it.
                item === "avatar" && "-ms-1.5 first:ms-0",
              )}
            >
              {item === "avatar" ? (
                <Avatar
                  name={entry.label}
                  src={entry.image}
                  size="xsmall"
                  // The ring is what makes an overlap read as two circles
                  // rather than one clipped one. `background` follows the
                  // presence dot `Avatar` already draws, so the base has one
                  // answer for "separate this from what is behind it" rather
                  // than two.
                  className="ring-background ring-2"
                />
              ) : (
                <Badge size="sm" className="max-w-full truncate" title={entry.label}>
                  {entry.label}
                </Badge>
              )}
            </li>
          ))}
        </ul>

        {hidden.length > 0 && (
          <Popover>
            <PopoverTrigger
              // A `<button>` and not a styled span. The whole point of the
              // count is that the rest is reachable, and `Badge` is a `<span>`
              // — so the badge is what the button *contains*.
              className="focus-visible:outline-ring bg-surface-sunken text-foreground-muted text-theme-xs hover:bg-surface-raised rounded-control relative inline-flex h-6 shrink-0 items-center px-2 font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label={t("more", { count: hidden.length })}
            >
              {/* Isolated, and it is not decoration — measured on the page.
                  `+` is a bidi-neutral character and `۳` is a European number,
                  so inside a right-to-left row the algorithm resolves the sign
                  to the paragraph's direction and puts it on the *far* side:
                  the same authored `+{count}` renders as `+3` under `en` and
                  `۳+` under `fa`, which is a translator being overruled by a
                  layout. `Kbd` records the same fact about `Ctrl+B`. `auto`
                  rather than `ltr` so a translator who writes a Persian word
                  here still gets a Persian reading. */}
              <span dir="auto" aria-hidden="true">
                {t("more-count", { count: hidden.length })}
              </span>
              {/* An invisible extension of the button's own hit area, inside
                  the button, so a tap on it is a tap on the button and there is
                  no second handler to keep in step. `Checkbox` does the same
                  arithmetic the same way, and `hit-slop.ts` says why this
                  control reaches over its neighbours rather than pushing them
                  away. Logical insets in a style object because these are
                  pixels from a calculation with no utility scale behind them. */}
              {coarse && slop > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute"
                  style={{ insetInline: -slop, insetBlock: -slop }}
                />
              ) : null}
            </PopoverTrigger>
            <PopoverContent size="sm" aria-label={t("more", { count: hidden.length })}>
              <ul role="list" className="flex flex-col gap-2">
                {hidden.map((entry, index) => (
                  <li key={index} className="flex min-w-0 items-center gap-2">
                    {item === "avatar" && (
                      // Decorative, because the name is written out beside it
                      // here — `Avatar` uses its `name` as the image's
                      // alternative text, which is right in the stack above
                      // where nothing else says who this is, and a duplicate
                      // announcement in a list that does.
                      <span className="flex shrink-0">
                        <Avatar name={entry.label} src={entry.image} size="xsmall" decorative />
                      </span>
                    )}
                    <span dir="auto" className="text-theme-sm text-foreground min-w-0 break-words">
                      {entry.label}
                    </span>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        )}
      </div>
    );
  },
);

export default OverflowGroup;
