"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import {
  Calendar,
  type CalendarOptions,
  type CalendarProps,
  type DateRangeValue,
  type DateValue,
} from "@/components/ui/calendar";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTriggerName } from "@/components/ui/trigger-name";
import {
  FIELD_EDGE_REST,
  FIELD_GROUP,
  FIELD_GROUP_EDGE_INVALID,
  useFormField,
} from "@/components/ui/form-field";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import {
  clampSpan,
  fromIsoDay,
  lastDays,
  monthSpan,
  type CalendarSystem,
  type DaySpan,
} from "@/lib/calendar";
import { calendarFor, formatDay, formatDayRange, isoDayIn, type WeekdayStyle } from "@/lib/format";
import { cn } from "@/lib/cn";

export type { DateRangeValue, DateValue, DayMark } from "@/components/ui/calendar";

/**
 * `min`, `max`, `isDisabled`, `dayMark` and `weekend` are `Calendar`'s, and
 * reach the grid unchanged: the popover draws exactly what a page would draw
 * inline.
 */
interface BaseProps extends CalendarOptions {
  placeholder?: string;
  /**
   * An accessible name for callers that render this outside a `FormField` —
   * a filter bar, a toolbar. A `placeholder` is not a name: it is the text
   * shown while the control is empty, and it goes away exactly when someone
   * might need to know what they are looking at.
   */
  "aria-label"?: string;

  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * A range one tap away. `range` is handed today as an ISO day in the
 * configured zone and the display calendar, and returns ISO days — so "this
 * month" is Farvardin under `fa`, and a preset computed at 00:30 in Tehran is
 * not yesterday's.
 */
export interface RangePreset {
  id: string;
  label: string;
  range: (today: string, calendar: CalendarSystem) => DaySpan;
}

/**
 * The base's four: today, the last 7 and 30 days, and this month. Exported
 * as a hook because the labels are messages, so a caller that wants these
 * plus one of its own spreads them rather than re-translating them.
 */
export function useDefaultRangePresets(): RangePreset[] {
  const t = useTranslations("datepicker");
  return [
    { id: "today", label: t("preset-today"), range: (today) => ({ from: today, to: today }) },
    { id: "last-7", label: t("preset-last-7"), range: (today) => lastDays(today, 7) },
    { id: "last-30", label: t("preset-last-30"), range: (today) => lastDays(today, 30) },
    {
      id: "this-month",
      label: t("preset-this-month"),
      range: (today, calendar) => monthSpan(today, calendar),
    },
  ];
}

export type DatePickerProps = BaseProps &
  (
    | {
        mode?: "single";
        value: DateValue;
        onValueChange: (value: DateValue) => void;
        /**
         * The weekday beside the chosen date, «سه‌شنبه ۳۱ شهریور ۱۴۰۵»: it
         * answers "which day is that?" without opening anything. A range
         * leaves it out, where it would double the length of the reading.
         */
        weekday?: WeekdayStyle;
      }
    | {
        mode: "range";
        value: DateRangeValue;
        onValueChange: (value: DateRangeValue) => void;
        /**
         * The quick ranges above the grid. Omitted, the base's four; `[]`,
         * none. Choosing one applies it and closes, and a preset the bounds
         * leave nothing of is offered disabled rather than hidden, so the row
         * does not rearrange itself with `min` and `max`.
         */
        presets?: RangePreset[];
      }
  );

/**
 * A date picker in whatever calendar the locale implies.
 *
 * It replaces flatpickr, which cannot render Jalali, cannot be themed from the
 * token layer, and ships its own stylesheet. The grid here is built from
 * `src/lib/calendar`, which asks `Intl` rather than carrying a table — so the
 * Persian months, the leap years and the Saturday week start are the
 * platform's answers, not this file's.
 *
 * **The value is an ISO day string, in both calendars.** A Persian operator
 * picks 1 Farvardin and the form holds `2026-03-21`. That is the whole point
 * of the round-trip requirement: the calendar is a presentation, and storing
 * the presentation is how a date comes back a day out.
 */
export function DatePicker(props: DatePickerProps) {
  const { placeholder, disabled, invalid, className, "aria-label": ariaLabel } = props;
  const range = props.mode === "range";
  const locale = useLocale();
  const t = useTranslations("datepicker");
  // The trigger is a button that opens a dialog, not a value-holding role,
  // so `aria-required` would be invalid on it. Saying so here is the whole fix
  // — the hook decides what is safe, and nothing about DateField is special.
  const field = useFormField({ role: "button" });

  const parse = (iso: DateValue) => (iso ? fromIsoDay(iso) : null);
  const single = range ? null : parse(props.value);
  const from = range ? parse(props.value.from) : null;
  const to = range ? parse(props.value.to) : null;
  const selected = single ?? from;

  const [open, setOpen] = React.useState(false);
  // Two months from `sm`, where there is room for both; one below it.
  const wide = useMediaQuery("(min-width: 40rem)");
  const defaults = useDefaultRangePresets();
  const presets = range ? (props.presets ?? defaults) : [];

  const { min, max, isDisabled: refuses, dayMark, weekend } = props;
  const options: CalendarOptions = { min, max, isDisabled: refuses, dayMark, weekend };
  const grid: CalendarProps = range
    ? { ...options, mode: "range", value: props.value, onValueChange: props.onValueChange }
    : { ...options, value: props.value, onValueChange: props.onValueChange };

  const isInvalid = invalid ?? Boolean(field["aria-invalid"]);
  const isDisabled = disabled ?? Boolean(field.disabled);
  const clearable = !isDisabled && Boolean(range ? from || to : selected);
  const trigger = React.useRef<HTMLButtonElement>(null);

  /** What the trigger shows: the chosen day or range, or the placeholder. */
  const reading = range
    ? from
      ? to
        ? formatDayRange(from, to, { locale })
        : `${formatDay(from, { locale })} — …`
      : (placeholder ?? t("choose-range"))
    : selected
      ? formatDay(selected, { locale, weekday: props.weekday })
      : (placeholder ?? t("choose"));

  // Named by its label and then by what it shows; `trigger-name.ts` has why.
  const { labelledBy, ownLabelId, readingId } = useTriggerName(ariaLabel, reading);

  return (
    <Popover open={open && !isDisabled} onOpenChange={setOpen}>
      {/* The box is drawn around the trigger and the clear button, not on
          the trigger, so the two are siblings. A clear control inside
          the trigger is an interactive element inside an interactive one: no
          keyboard reaches it and no screen reader can name it apart. The
          popover is anchored to the box, so it lines up with the whole field. */}
      <PopoverAnchor asChild>
        <div
          className={cn(
            FIELD_GROUP,
            "h-11 gap-0 px-0",
            isInvalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
            className,
          )}
        >
          <PopoverTrigger asChild>
            <button
              ref={trigger}
              type="button"
              aria-labelledby={labelledBy}
              {...field}
              disabled={isDisabled}
              className={cn(
                // Its own: a row, and **no** `text-foreground` — the span
                // below carries the colour, because a trigger showing a
                // placeholder and one showing a chosen date are not the same
                // reading.
                "flex h-full min-w-0 flex-1 items-center justify-between gap-2 text-start outline-hidden",
                "disabled:cursor-not-allowed disabled:opacity-50",
                clearable ? "ps-4 pe-2" : "px-4",
              )}
            >
              {/* `truncate` rather than wrap: the button is a fixed control
                  height, so a label that needs two lines bursts out of it
                  instead of pushing it taller. Ellipsis is the graceful end of
                  that; keeping the label short is `formatDateRange`'s job. */}
              {ariaLabel && (
                <span id={ownLabelId} hidden>
                  {ariaLabel}
                </span>
              )}
              <span
                id={readingId}
                className={cn("truncate", selected ? "text-foreground" : "text-foreground-subtle")}
              >
                {reading}
              </span>
              <svg
                aria-hidden="true"
                className="text-foreground-subtle h-4 w-4 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
              >
                <rect
                  x="3"
                  y="4.5"
                  width="14"
                  height="13"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <path
                  d="M3 8.5h14M7 2.5v3M13 2.5v3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </PopoverTrigger>

          {/* Absent rather than disabled when there is nothing to clear, or
              when the field cannot be changed: a control that exists only to
              mutate is not drawn where it would do nothing (`schema-forms`). */}
          {clearable && (
            <button
              type="button"
              aria-label={range ? t("clear-range") : t("clear-date")}
              onClick={() => {
                if (range) props.onValueChange({ from: null, to: null });
                else props.onValueChange(null);
                // The button goes as its value does, so focus goes back to
                // the field rather than to the page.
                trigger.current?.focus();
              }}
              // 24px at a mouse and a finger's reach at a touch.
              className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control tap-area me-2.5 flex size-(--target-min) shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-1"
            >
              <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 12 12" fill="none">
                <path
                  d="M3 3l6 6M9 3l-6 6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        className="w-auto p-3"
        label={range ? t("choose-range") : t("choose")}
      >
        {range && presets.length > 0 && (
          <PresetRow
            presets={presets}
            value={props.value}
            bounds={{ min: props.min, max: props.max }}
            onChoose={(span) => {
              props.onValueChange(span);
              setOpen(false);
            }}
          />
        )}
        {/* Mounted only while open, so the grid opens on the value's month
            (or today's) and a half-finished range starts again every visit. */}
        <Calendar {...grid} months={range && wide ? 2 : 1} footer onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * The quick ranges, computed from today as the shared clock reads it — so
 * they are only ever drawn once there is one, which a popover always has, and
 * the catalogue's pinned clock reaches them too.
 */
function PresetRow({
  presets,
  value,
  bounds,
  onChoose,
}: {
  presets: RangePreset[];
  value: DateRangeValue;
  bounds: { min?: string; max?: string };
  onChoose: (span: DaySpan) => void;
}) {
  const t = useTranslations("datepicker");
  const locale = useLocale();
  const now = useNow();
  if (now === null) return null;
  const today = isoDayIn(now);
  const calendar = calendarFor(locale);
  return (
    <div role="group" aria-label={t("presets")} className="mb-3 flex flex-wrap gap-1.5">
      {presets.map((preset) => {
        const span = clampSpan(preset.range(today, calendar), bounds);
        const current = Boolean(span && value.from === span.from && value.to === span.to);
        return (
          <button
            key={preset.id}
            type="button"
            disabled={!span}
            aria-pressed={current}
            onClick={() => span && onChoose(span)}
            className={cn(
              // 24px at any density, and a finger's width under a coarse pointer
              //: the type alone drew these at 21.
              "text-theme-xs rounded-control inline-flex min-h-(--target-min) items-center px-2.5 font-medium ring-1 transition-colors ring-inset pointer-coarse:min-h-(--tap-target)",
              "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
              current
                ? "bg-primary-subtle text-primary-strong ring-primary"
                : "text-foreground-muted ring-border-strong hover:bg-surface-raised hover:text-foreground",
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
