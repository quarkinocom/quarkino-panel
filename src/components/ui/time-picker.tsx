"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { flushSync } from "react-dom";

import { checkedFieldProps } from "@/components/ui/checked-field";
import {
  FIELD_EDGE_REST,
  FIELD_GROUP,
  FIELD_GROUP_EDGE_INVALID,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTriggerName } from "@/components/ui/trigger-name";
import {
  clampTime,
  displayHour,
  enterDigit,
  fromDisplayHour,
  hourOptions,
  isHourAllowed,
  isTimeAllowed,
  meridiemOf,
  minuteOptions,
  nearestMinuteOption,
  parseTime,
  roundToStep,
  serialiseTime,
  timeAsDate,
  type HourCycle,
  type Meridiem,
  type TimeBounds,
  type TimeParts,
  type TimeValue,
} from "@/components/ui/time-picker-value";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import {
  clockIn,
  dayPeriodLeads,
  dayPeriodName,
  formatNumber,
  formatTime,
  hourCycleFor,
  toLatinDigits,
} from "@/lib/format";

export type { TimeBounds, TimeValue };

export interface TimePickerProps {
  /** `HH:mm` on a 24-hour clock, or null. Controlled. */
  value: TimeValue;
  onValueChange: (value: TimeValue) => void;

  /**
   * How the time is entered.
   *
   * `picker` opens the panel's own columns. `input` is typed: an hour and a
   * minute segment (and a day period on a twelve-hour locale), in the panel's
   * digits, with the arrow keys stepping each one.
   *
   * `input` was the platform's own `<input type="time">` until recently, and that
   * is the reason it is not any more: a native time field is drawn by the
   * **browser** in the **browser's** locale, so a Persian panel in an English
   * browser wrote `2:30 PM` in that mode, and Persian digits could not be
   * typed at all. Both modes now read in the panel's locale.
   */
  mode?: "picker" | "input";

  /**
   * The earliest and latest time that may be chosen, `HH:mm`, inclusive. A
   * `min` later than `max` is a window across midnight. A row outside them is
   * refused in the columns, and a typed value outside them is invalid, with
   * the range said under the field.
   */
  min?: string;
  max?: string;

  /**
   * The value is shown and not collected. The reading is drawn into a
   * read-only `Input`, so it keeps its tab stop and stays copyable, and
   * nothing that changes it is drawn: no columns, no *Now*, no clear.
   */
  readOnly?: boolean;

  /**
   * Minute granularity of the column, in minutes. Must divide 60.
   *
   * Five by default, because the column is a way of *reaching* a time rather
   * than the only way to say one: sixty rows is a scroll for every value, and
   * an operator who needs 09:37 has `input`. It does not constrain the value —
   * a time already off the step is shown, kept, and highlights its nearest row.
   * *Now* is rounded to it.
   */
  minuteStep?: number;

  /** Shown on the trigger while there is no value. Never an accessible name. */
  placeholder?: string;
  /**
   * A name for callers that render this outside a `FormField` — a filter bar, a
   * toolbar. A `placeholder` is not a name: it is the text shown while the
   * control is empty, and it goes away exactly when somebody needs it.
   */
  "aria-label"?: string;

  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * A time of day, in whichever clock the locale writes.
 *
 * **The value is `HH:mm` on a 24-hour clock in both modes and every locale**,
 * which is `DatePicker`'s rule one control over: the clock is a presentation,
 * and storing the presentation is how one instant becomes two records. Here the
 * cost of getting it wrong is sharper than a date's — a twelve-hour error still
 * parses.
 *
 * ## What it replaced
 *
 * `/form-elements` drew this by hand: an `<Input type="time">` and a `TimeIcon`
 * as flex siblings, so the glyph sat *outside* the field. It was `aria-hidden`
 * and carried no handler, and it could not have carried one — `globals.css`
 * hides `::-webkit-calendar-picker-indicator` for `input[type="time"]`, so the
 * platform's own way in had been removed and a decoration put beside the box in
 * its place. Two components' worth of behaviour, drawn as one picture of a
 * control.
 *
 * ## No registry entry, deliberately
 *
 * `schema-forms` registers a control per field type, and **neither backend has
 * a `TIME` type** — both spec enums stop at `DATE`. Registering one would mean
 * a control no server can ask for, which is a defect written on purpose:
 * a declared axis nothing renders. A fork whose backend grows one registers it
 * there, which is what the registry is for.
 */
export function TimePicker({
  value,
  onValueChange,
  mode = "picker",
  minuteStep = 5,
  min,
  max,
  readOnly,
  placeholder,
  "aria-label": ariaLabel,
  disabled,
  invalid,
  className,
}: TimePickerProps) {
  const locale = useLocale();
  const t = useTranslations("timepicker");
  const cycle = hourCycleFor(locale);
  const statusId = React.useId();
  // Read for its description and its invalid flag, which the status line joins;
  // nothing is spread from it. The element around both modes is a group.
  const field = useFormField({ role: "group" });
  const parts = parseTime(value);
  const bounds: TimeBounds = { min, max };
  const bounded = Boolean(parseTime(min) || parseTime(max));

  // Outside the bounds is a wrong value, said the way a checked identifier
  // says it: the edge turns, and a polite line under the field gives
  // the range in the reader's own clock.
  const say = (time: string | undefined) => {
    const at = parseTime(time);
    return at ? formatTime(timeAsDate(at), { locale, timeZone: "UTC" }) : "";
  };
  const checked = checkedFieldProps({
    complete: bounded && parts !== null,
    valid: parts === null || isTimeAllowed(parts, bounds),
    failure:
      parseTime(min) && parseTime(max)
        ? t("out-of-range", { from: say(min), to: say(max) })
        : parseTime(min)
          ? t("not-before", { from: say(min) })
          : t("not-after", { to: say(max) }),
    statusId,
    describedBy: field["aria-describedby"],
  });
  // Or, not `??`: a caller's `invalid={false}` says nothing about the bounds.
  const isInvalid = (invalid ?? Boolean(field["aria-invalid"])) || checked.input.invalid;
  const isReadOnly = Boolean(readOnly);
  // The status line's id only once there is a status line to name.
  const describedBy = bounded ? checked.input["aria-describedby"] : field["aria-describedby"];

  const control = isReadOnly ? (
    // Shape 3 through shape 1 (`schema-forms`): the value, in a read-only
    // field, rather than a picker nothing may use.
    <Input
      readOnly
      aria-label={ariaLabel}
      value={parts ? formatTime(timeAsDate(parts), { locale, timeZone: "UTC" }) : ""}
      className={className}
    />
  ) : mode === "input" ? (
    <TypedTime
      value={value}
      onValueChange={onValueChange}
      cycle={cycle}
      ariaLabel={ariaLabel}
      disabled={disabled}
      invalid={isInvalid}
      describedBy={describedBy}
      className={className}
    />
  ) : (
    <PickerTime
      value={value}
      onValueChange={onValueChange}
      cycle={cycle}
      minuteStep={minuteStep}
      bounds={bounds}
      placeholder={placeholder ?? t("choose")}
      ariaLabel={ariaLabel}
      disabled={disabled}
      invalid={isInvalid}
      describedBy={describedBy}
      className={className}
    />
  );

  if (!bounded) return control;
  return (
    <div>
      {control}
      <p {...checked.status} />
    </div>
  );
}

/** The clear control both modes draw beside the value, inside the box. */
function ClearTime({ onClear, className }: { onClear: () => void; className?: string }) {
  const t = useTranslations("timepicker");
  return (
    <button
      type="button"
      aria-label={t("clear")}
      onClick={onClear}
      // 24px at a mouse and a finger's reach at a touch.
      className={cn(
        "text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control tap-area me-2.5 flex size-(--target-min) shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-1",
        className,
      )}
    >
      <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 12 12" fill="none">
        <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}

type Segment = "hour" | "minute" | "period";

interface Draft {
  /** The hour as the segment shows it: 0–23, or 1–12 on a twelve-hour clock. */
  hour: number | null;
  minute: number | null;
  period: Meridiem | null;
}

const draftOf = (value: TimeValue, cycle: HourCycle): Draft => {
  const parts = parseTime(value);
  if (!parts) return { hour: null, minute: null, period: null };
  return {
    hour: displayHour(parts.hour, cycle),
    minute: parts.minute,
    period: meridiemOf(parts.hour),
  };
};

const timeOf = (draft: Draft, cycle: HourCycle): TimeParts | null => {
  if (draft.hour === null || draft.minute === null) return null;
  if (cycle === 12 && draft.period === null) return null;
  return { hour: fromDisplayHour(draft.hour, draft.period ?? "am", cycle), minute: draft.minute };
};

/**
 * The typed mode: segments, in the panel's digits.
 *
 * ## The keyboard, decided before it was built
 *
 * | key | does |
 * |---|---|
 * | a digit, Latin, Persian or Arabic-Indic | fills the segment; a decisive first digit (a 3 in the hour) or a second one moves on |
 * | `:` or `.` | moves from the hour to the minute |
 * | ArrowUp / ArrowDown | one up or down, round the clock; from empty, the lowest or the highest |
 * | Home / End | the lowest or the highest |
 * | ArrowLeft / ArrowRight | the segment before or after |
 * | Tab | the next segment, then out, as the platform's own time field does |
 * | Backspace / Delete | empties the segment, and the field with it |
 * | the day period's first letter, or an arrow on it | sets it |
 *
 * **The segments are an LTR island**, `dir="ltr"`. A time is written hours
 * first in Persian too — `۱۴:۳۰` — so ArrowLeft is the earlier segment in
 * both directions and needs nothing from the reading direction.
 *
 * **Each segment is `contenteditable` with `inputMode="numeric"`**, and that
 * is not decoration. A focusable span opens no keyboard on a phone, so a typed
 * field built from spans cannot be typed on a phone at all. The edit is never
 * the browser's: `beforeinput` is cancelled, and the digit it carried is
 * applied here. It is read from that event rather than from `keydown` because
 * Android reports every key in `keydown` as `Unidentified`.
 *
 * **A spinbutton cannot be labelled by `<label for>`**, which only reaches a
 * form control, so each segment is named by the field's label and its own
 * unit: "Starts, Hours".
 */
function TypedTime({
  value,
  onValueChange,
  cycle,
  ariaLabel,
  disabled,
  invalid,
  describedBy,
  className,
}: {
  value: TimeValue;
  onValueChange: (value: TimeValue) => void;
  cycle: HourCycle;
  ariaLabel?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("timepicker");
  const field = useFormField({ role: "spinbutton" });
  const labelId = useFormFieldLabelId();
  const isDisabled = disabled ?? Boolean(field.disabled);
  const unitIds = { hour: React.useId(), minute: React.useId(), period: React.useId() };
  const ownLabelId = React.useId();
  // Each segment is named by the field and then by its unit: "Starts Hours".
  const nameOf = (segment: Segment) =>
    [ariaLabel ? ownLabelId : labelId, unitIds[segment]].filter(Boolean).join(" ");

  // The draft is what the segments show, which can be half a time. It follows
  // the value whenever the value changes from outside, in the one spelling of
  // derived state this repo's lint allows (`react-derived-state`).
  const [draft, setDraft] = React.useState(() => draftOf(value, cycle));
  const [seen, setSeen] = React.useState(value);
  if (value !== seen) {
    setSeen(value);
    setDraft(draftOf(value, cycle));
  }
  const [entry, setEntry] = React.useState<{ segment: Segment; buffer: string } | null>(null);
  const refs = React.useRef<Partial<Record<Segment, HTMLSpanElement | null>>>({});

  const order: Segment[] =
    cycle === 12
      ? dayPeriodLeads(locale)
        ? ["period", "hour", "minute"]
        : ["hour", "minute", "period"]
      : ["hour", "minute"];
  const ranges = {
    hour: cycle === 12 ? { low: 1, high: 12 } : { low: 0, high: 23 },
    minute: { low: 0, high: 59 },
  };

  const commit = (next: Draft) => {
    setDraft(next);
    const parts = timeOf(next, cycle);
    const serialised = parts ? serialiseTime(parts) : null;
    if (serialised !== value) {
      setSeen(serialised);
      onValueChange(serialised);
    }
  };
  const focus = (segment: Segment | undefined) => segment && refs.current[segment]?.focus();
  // Where the caret goes once this edit has rendered. Moving it *during* the
  // edit fires the segment's blur with the render before it, which would
  // write back the draft the edit had just replaced.
  const moveAfter = React.useRef<Segment | null>(null);
  React.useLayoutEffect(() => {
    if (!moveAfter.current) return;
    focus(moveAfter.current);
    moveAfter.current = null;
  });
  const neighbour = (segment: Segment, delta: number) => order[order.indexOf(segment) + delta];

  const type = (segment: Segment, text: string) => {
    if (segment === "period") {
      const letter = text.toLocaleLowerCase(locale);
      const half = (["am", "pm"] as const).find((candidate) =>
        dayPeriodName(candidate, { locale }).toLocaleLowerCase(locale).startsWith(letter),
      );
      if (half) {
        commit({ ...draft, period: half });
        moveAfter.current = neighbour(segment, 1) ?? null;
      }
      return;
    }
    if (text === ":" || text === ".") {
      if (segment === "hour") moveAfter.current = "minute";
      return;
    }
    const digit = Number(toLatinDigits(text));
    if (!/^[0-9]$/.test(toLatinDigits(text)) || Number.isNaN(digit)) return;
    const previous = entry?.segment === segment ? entry.buffer : "";
    const next = enterDigit(previous, digit, ranges[segment]);
    const drafted = { ...draft, [segment]: next.value };
    if (next.done) {
      setEntry(null);
      commit(drafted);
      moveAfter.current = neighbour(segment, 1) ?? null;
      return;
    }
    // A digit that could still be followed is drawn and not yet written:
    // typing 3 then 0 into the minutes would otherwise hand a form 14:03 on
    // its way to 14:30, and a form validates what it is handed. It is written
    // when the segment settles or loses focus.
    setEntry({ segment, buffer: next.buffer });
    setDraft(drafted);
  };

  const step = (segment: Segment, key: string) => {
    if (segment === "period") {
      commit({ ...draft, period: draft.period === "am" ? "pm" : "am" });
      return;
    }
    const { low, high } = ranges[segment];
    const current = draft[segment];
    const span = high - low + 1;
    const next =
      key === "Home"
        ? low
        : key === "End"
          ? high
          : current === null
            ? key === "ArrowUp"
              ? low
              : high
            : low + ((((current - low + (key === "ArrowUp" ? 1 : -1)) % span) + span) % span);
    commit({ ...draft, [segment]: next });
  };

  // The edit a segment's `beforeinput` applies, refreshed after every commit
  // so the listener below always reaches the current draft rather than the
  // one it was attached in.
  const edit = React.useRef<{ type: typeof type; empty: (segment: Segment) => void }>(null);
  React.useLayoutEffect(() => {
    edit.current = { type, empty: (segment) => commit({ ...draft, [segment]: null }) };
  });

  const layout = order.join();
  React.useEffect(() => {
    // `beforeinput` through the DOM, not React's `onBeforeInput`: React
    // synthesises that one from `keypress` and `textInput`, and neither
    // carries what a phone's keyboard sends. Each character is applied inside
    // `flushSync`, so the next one sees the draft the last one left.
    const removals = (layout.split(",") as Segment[]).map((segment) => {
      const node = refs.current[segment];
      const listener = (event: InputEvent) => {
        event.preventDefault();
        if (event.inputType.startsWith("delete")) {
          flushSync(() => edit.current?.empty(segment));
          return;
        }
        for (const character of event.data ?? "") {
          flushSync(() => edit.current?.type(segment, character));
        }
      };
      node?.addEventListener("beforeinput", listener);
      return () => node?.removeEventListener("beforeinput", listener);
    });
    return () => removals.forEach((remove) => remove());
  }, [layout]);

  const read = (segment: Segment) => {
    if (segment === "period") return draft.period ? dayPeriodName(draft.period, { locale }) : null;
    const shown = draft[segment];
    if (shown === null) return null;
    return formatNumber(shown, {
      locale,
      minimumIntegerDigits: segment === "minute" || cycle === 24 ? 2 : 1,
    });
  };
  const clearable = !isDisabled && (draft.hour !== null || draft.minute !== null);

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : labelId}
      className={cn(
        FIELD_GROUP,
        "h-11 cursor-text gap-0 px-0",
        invalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
        className,
      )}
      onPointerDown={(event) => {
        // The padding puts the caret in the first empty segment, as pressing
        // a plain input's padding does.
        if ((event.target as HTMLElement).closest("[data-segment], button") || isDisabled) return;
        event.preventDefault();
        focus(order.find((segment) => draft[segment] === null) ?? order[0]);
      }}
    >
      {ariaLabel && (
        <span id={ownLabelId} hidden>
          {ariaLabel}
        </span>
      )}
      {/* Its own width, not the row's: an LTR island that fills a
          right-to-left row starts its time at the row's far end. */}
      <div dir="ltr" className="flex min-w-0 items-center gap-0.5 px-4 tabular-nums">
        {order.map((segment, index) => {
          const shown = read(segment);
          const range = segment === "period" ? null : ranges[segment];
          const unit = t(
            segment === "hour" ? "hours" : segment === "minute" ? "minutes" : "day-period",
          );
          return (
            <React.Fragment key={segment}>
              {segment === "minute" && order[index - 1] === "hour" && (
                <span aria-hidden="true" className="text-foreground-subtle">
                  :
                </span>
              )}
              {segment === "period" && index > 0 && <span aria-hidden="true" className="w-1" />}
              <span id={unitIds[segment]} hidden>
                {unit}
              </span>
              <span
                ref={(node) => {
                  refs.current[segment] = node;
                }}
                data-segment={segment}
                role="spinbutton"
                tabIndex={isDisabled ? -1 : 0}
                contentEditable={!isDisabled}
                suppressContentEditableWarning
                inputMode={segment === "period" ? "text" : "numeric"}
                spellCheck={false}
                autoCorrect="off"
                // The first segment carries the field's id, which is what the
                // label's `for` names. A label cannot focus a span, so the name
                // is given by `aria-labelledby` as well.
                id={index === 0 ? field.id : undefined}
                aria-labelledby={nameOf(segment)}
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                aria-required={field["aria-required"]}
                aria-disabled={isDisabled || undefined}
                aria-valuemin={range?.low}
                aria-valuemax={range?.high}
                aria-valuenow={segment === "period" ? undefined : (draft[segment] ?? undefined)}
                aria-valuetext={shown ?? t("empty")}
                onBlur={() => {
                  if (entry) commit(draft);
                  setEntry(null);
                }}
                onKeyDown={(event) => {
                  const moves: Record<string, Segment | undefined> = {
                    ArrowLeft: neighbour(segment, -1),
                    ArrowRight: neighbour(segment, 1),
                  };
                  if (event.key in moves) {
                    event.preventDefault();
                    focus(moves[event.key]);
                  } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
                    event.preventDefault();
                    step(segment, event.key);
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                  }
                }}
                onPaste={(event) => {
                  event.preventDefault();
                  const pasted = parseTime(toLatinDigits(event.clipboardData.getData("text")));
                  if (pasted) commit(draftOf(serialiseTime(pasted), cycle));
                }}
                className={cn(
                  // 24px each: two digits alone are a 12px target.
                  "rounded-mark focus:bg-primary-subtle focus:text-foreground inline-flex min-h-(--target-min) min-w-(--target-min) items-center justify-center caret-transparent outline-hidden",
                  shown === null ? "text-foreground-subtle" : "text-foreground",
                  isDisabled && "opacity-50",
                )}
              >
                {shown ?? "--"}
              </span>
            </React.Fragment>
          );
        })}
      </div>
      {clearable && (
        <ClearTime
          className="ms-auto"
          onClear={() => {
            commit({ hour: null, minute: null, period: null });
            focus(order[0]);
          }}
        />
      )}
    </div>
  );
}

function PickerTime({
  value,
  onValueChange,
  cycle,
  minuteStep,
  bounds,
  placeholder,
  ariaLabel,
  disabled,
  invalid,
  describedBy,
  className,
}: {
  value: TimeValue;
  onValueChange: (value: TimeValue) => void;
  cycle: HourCycle;
  minuteStep: number;
  bounds: TimeBounds;
  placeholder: string;
  ariaLabel?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("timepicker");
  // A trigger is a button that opens a dialog, not a value-holding role, so
  // `aria-required` would be invalid on it — the hook is told the role and
  // decides. `DatePicker` says the same thing for the same reason.
  const field = useFormField({ role: "button" });
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);

  const parts = parseTime(value);
  const isDisabled = disabled ?? Boolean(field.disabled);
  const reading = parts ? formatTime(timeAsDate(parts), { locale, timeZone: "UTC" }) : placeholder;
  // Named by its label and then by what it shows; `trigger-name.ts` has why.
  const { labelledBy, ownLabelId, readingId } = useTriggerName(ariaLabel, reading);

  /**
   * The time a column edit is applied to.
   *
   * Midnight when there is nothing yet, so the first click in any column
   * commits a whole `HH:mm` rather than half of one. What is *highlighted* is
   * still `parts` — an empty picker shows no selection at all, because a
   * highlight on 00 would claim a value the field does not have.
   */
  const base = parts ?? { hour: 0, minute: 0 };

  // An edit that lands outside the bounds moves to the nearest allowed time
  // rather than writing one the field would then call wrong.
  const commit = (next: { hour?: number; minute?: number }) =>
    onValueChange(serialiseTime(clampTime({ ...base, ...next }, bounds)));

  return (
    <Popover open={open && !isDisabled} onOpenChange={setOpen}>
      {/* The box is drawn around the trigger and the clear button, so the two
          are siblings. */}
      <PopoverAnchor asChild>
        <div
          className={cn(
            FIELD_GROUP,
            "h-11 gap-0 px-0",
            invalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
            className,
          )}
        >
          <PopoverTrigger asChild>
            <button
              ref={trigger}
              type="button"
              aria-labelledby={labelledBy}
              {...field}
              // No `aria-invalid` of its own: a button cannot carry it. The
              // out-of-range line is in its description instead.
              aria-describedby={describedBy}
              disabled={isDisabled}
              className={cn(
                "flex h-full min-w-0 flex-1 items-center justify-between gap-2 text-start outline-hidden",
                "disabled:cursor-not-allowed disabled:opacity-50",
                parts && !isDisabled ? "ps-4 pe-2" : "px-4",
              )}
            >
              {/* No `text-foreground` on the button: the span carries the colour,
                  because a trigger showing a placeholder and one showing a chosen
                  time are not the same reading. */}
              {ariaLabel && (
                <span id={ownLabelId} hidden>
                  {ariaLabel}
                </span>
              )}
              <span
                id={readingId}
                className={cn("truncate", parts ? "text-foreground" : "text-foreground-subtle")}
              >
                {reading}
              </span>
              <svg
                aria-hidden="true"
                className="text-foreground-subtle h-4 w-4 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
              >
                <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.4" />
                <path
                  d="M10 5.75V10h3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </PopoverTrigger>
          {parts && !isDisabled && (
            <ClearTime
              onClear={() => {
                onValueChange(null);
                trigger.current?.focus();
              }}
            />
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent align="start" className="w-auto p-2" label={t("choose")}>
        {/*
          Three columns, and **Tab is what moves between them** — not the arrow
          keys. Each column is a single tab stop of its own (roving tabindex),
          so the whole panel is at most three stops; binding ArrowLeft and
          ArrowRight instead would have to agree with the reading direction, and
          `a11y-rtl` records that as the class of bug a logical property cannot
          fix because there is nothing physical to find.
        */}
        <div className="flex items-stretch gap-1">
          <Column
            label={t("hours")}
            options={hourOptions(cycle)}
            selected={parts ? displayHour(parts.hour, cycle) : null}
            refused={(shown) =>
              !isHourAllowed(fromDisplayHour(shown, meridiemOf(base.hour), cycle), bounds)
            }
            // Padded on a 24-hour clock and not on a twelve: `09:00` is how a
            // 24-hour clock writes it and `9:00` is how a twelve-hour one
            // does, and a column of two-digit hours beside a `9` is a column
            // that has stopped agreeing with the reading above it.
            render={(hour) =>
              formatNumber(hour, { locale, minimumIntegerDigits: cycle === 24 ? 2 : 1 })
            }
            onSelect={(shown) =>
              commit({ hour: fromDisplayHour(shown, meridiemOf(base.hour), cycle) })
            }
            open={open}
          />
          <Column
            label={t("minutes")}
            options={minuteOptions(minuteStep)}
            // The nearest row rather than an exact match: a value of 09:37 in a
            // five-minute column belongs *somewhere*, and showing nothing
            // selected would read as the field being empty.
            selected={parts ? nearestMinuteOption(parts.minute, minuteStep) : null}
            refused={(minute) => !isTimeAllowed({ hour: base.hour, minute }, bounds)}
            render={(minute) => formatNumber(minute, { locale, minimumIntegerDigits: 2 })}
            onSelect={(minute) => commit({ minute })}
            open={open}
          />
          {cycle === 12 && (
            <Column
              label={t("day-period")}
              options={["am", "pm"] as const}
              selected={parts ? meridiemOf(parts.hour) : null}
              refused={(half) =>
                !Array.from({ length: 12 }, (_, hour) => hour + (half === "pm" ? 12 : 0)).some(
                  (hour) => isHourAllowed(hour, bounds),
                )
              }
              render={(half) => dayPeriodName(half, { locale })}
              onSelect={(half) =>
                commit({ hour: fromDisplayHour(displayHour(base.hour, cycle), half, cycle) })
              }
              open={open}
            />
          )}
        </div>
        <NowButton
          step={minuteStep}
          bounds={bounds}
          onChoose={(now) => {
            onValueChange(serialiseTime(now));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/**
 * *Now*, rounded to the column's step and read off the configured zone's
 * clock (`clockIn`). Refused, rather than moved, when now is outside the
 * bounds: a *Now* that wrote 09:00 at 07:40 would be a button that lies.
 */
function NowButton({
  step,
  bounds,
  onChoose,
}: {
  step: number;
  bounds: TimeBounds;
  onChoose: (now: TimeParts) => void;
}) {
  const t = useTranslations("timepicker");
  const instant = useNow();
  const now = instant === null ? null : roundToStep(clockIn(instant), step);
  const allowed = now !== null && isTimeAllowed(now, bounds);
  return (
    <div className="border-border-strong mt-2 flex border-t pt-2">
      <button
        type="button"
        disabled={!allowed}
        onClick={() => now && allowed && onChoose(now)}
        className="text-theme-xs text-primary-strong hover:bg-primary-subtle focus-visible:outline-ring rounded-control inline-flex min-h-(--target-min) items-center px-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-(--tap-target)"
      >
        {t("now")}
      </button>
    </div>
  );
}

/**
 * One scrolling column.
 *
 * A `listbox` whose options are real `<button>`s, with a roving tabindex and
 * **selection following focus**: arrowing through a wheel that does not move
 * the value is a wheel that has to be confirmed, and neither of the two things
 * this imitates — a scroll wheel and a native time segment — asks for that.
 *
 * It scrolls itself, which is the `scrollable-region-focusable` shape
 * `DropdownMenu` and `Select` were measured against and cleared: the rule is
 * about a box no keyboard can reach, and every row in here takes focus.
 */
function Column<T extends string | number>({
  label,
  options,
  selected,
  refused,
  render,
  onSelect,
  open,
}: {
  label: string;
  options: readonly T[];
  selected: T | null;
  /** A row outside the bounds: drawn, struck through, and stepped over. */
  refused: (option: T) => boolean;
  render: (option: T) => React.ReactNode;
  onSelect: (option: T) => void;
  open: boolean;
}) {
  const listRef = React.useRef<HTMLDivElement>(null);
  const selectedIndex = selected === null ? -1 : options.indexOf(selected);
  /**
   * Where this column's single tab stop is.
   *
   * Seeded from the selection and moved by the handlers below — **not
   * synchronised back to it in an effect**, which is what the first version
   * did and what `react-hooks/set-state-in-effect` is an error for here. There
   * is nothing to synchronise: every path that changes this column's selection
   * runs through `move` or the click handler, both of which set it, and
   * `PopoverContent` unmounts when the panel closes, so the seed runs again on
   * the next open. An effect would only be re-deriving a value the component
   * already knows.
   */
  const [active, setActive] = React.useState(selectedIndex === -1 ? 0 : selectedIndex);

  // Bring the chosen row into view when the panel opens. `nearest` rather than
  // `center`, so a column whose value is already visible does not jump.
  React.useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    node?.scrollIntoView({ block: "nearest" });
  }, [open]);

  const move = (index: number, direction: number) => {
    let next = Math.max(0, Math.min(options.length - 1, index));
    // Step over refused rows in the direction of travel, and stay put when
    // there is no allowed row that way.
    while (options[next] !== undefined && refused(options[next]!)) {
      next += direction;
      if (next < 0 || next >= options.length) return;
    }
    const option = options[next];
    // Only an empty column has no option at the clamped index, and it has nothing to select.
    if (option === undefined) return;
    setActive(next);
    onSelect(option);
    listRef.current?.querySelectorAll<HTMLElement>("[role='option']")[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      // A fixed height rather than a cap: the three columns have different
      // lengths — 24, 12 and 2 — and a panel whose columns each end where their
      // content does reads as three unrelated lists.
      className="no-scrollbar h-56 w-16 overflow-y-auto"
      onKeyDown={(event) => {
        const keys: Record<string, [number, number]> = {
          ArrowDown: [active + 1, 1],
          ArrowUp: [active - 1, -1],
          Home: [0, 1],
          End: [options.length - 1, -1],
          PageDown: [active + 5, 1],
          PageUp: [active - 5, -1],
        };
        const target = keys[event.key];
        if (target === undefined) return;
        event.preventDefault();
        move(...target);
      }}
    >
      {options.map((option, index) => {
        const isSelected = option === selected;
        const isRefused = refused(option);
        return (
          <button
            key={String(option)}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-disabled={isRefused || undefined}
            data-selected={isSelected || undefined}
            tabIndex={index === active ? 0 : -1}
            onClick={() => {
              if (isRefused) return;
              setActive(index);
              onSelect(option);
            }}
            className={cn(
              "rounded-control focus-visible:outline-ring flex min-h-9 w-full items-center justify-center px-2 text-sm tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1",
              isSelected
                ? "bg-primary text-on-primary"
                : isRefused
                  ? // Struck through as well as quiet, as a refused day is.
                    "text-foreground-subtle cursor-not-allowed line-through"
                  : "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
            )}
          >
            {render(option)}
          </button>
        );
      })}
    </div>
  );
}
