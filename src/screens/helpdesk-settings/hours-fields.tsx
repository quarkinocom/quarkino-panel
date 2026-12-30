"use client";
import { Plus, X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  FormField,
  FormFieldBoundary,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { FieldControlProps } from "@/lib/forms/registry";
import { usePage } from "@/lib/pages/PageProvider";
import { useRefusal } from "@/lib/pages/refusal";

import {
  dateProblems,
  DAYS,
  isDates,
  isWeek,
  isWeekEmpty,
  placeOf,
  weekProblems,
  type DateHours,
  type Week,
} from "./hours";

/** Where the server's last refusal points, until the next save. */
function useRefusedPlace() {
  const params = useRefusal()?.details?.fieldParams as
    { officeHours?: { at?: unknown } } | undefined;
  return placeOf(params?.officeHours?.at);
}

/** A field whose control is several: the group takes the field's label, help and error. */
function Group({ children }: { children: React.ReactNode }) {
  const wiring = useFormField({ role: "group" });
  const labelId = useFormFieldLabelId();
  return (
    <div
      id={wiring.id}
      role="group"
      tabIndex={-1}
      aria-labelledby={labelId}
      aria-describedby={wiring["aria-describedby"]}
      className="flex flex-col gap-3 focus:outline-none"
    >
      <FormFieldBoundary>{children}</FormFieldBoundary>
    </div>
  );
}

/** A Saturday, from which the days are named in the reader's language. */
const SATURDAY = Date.UTC(2024, 0, 6);
const DAY_MS = 86_400_000;

export function WeekField({ value, onChange, disabled, field }: FieldControlProps<Week>) {
  const { words, locale } = usePage().reading;
  const week = isWeek(value) ? value : {};
  const problems = weekProblems(week);
  const refused = useRefusedPlace().day;
  const open = isWeekEmpty(week);
  const named = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  return (
    <Group>
      {DAYS.map((day, at) => {
        const problem = problems[day] ?? (day === refused ? "server-refused-row" : undefined);
        return (
          <FormField
            key={day}
            label={named.format(SATURDAY + at * DAY_MS)}
            error={problem && words(problem)}
          >
            <Input
              dir="ltr"
              autoComplete="off"
              value={week[day] ?? ""}
              placeholder={words(open ? "always-open" : "closed")}
              disabled={disabled}
              readOnly={field.readOnly}
              onChange={(event) => onChange({ ...week, [day]: event.target.value })}
            />
          </FormField>
        );
      })}
    </Group>
  );
}

export function DatesField({ value, onChange, disabled, field }: FieldControlProps<DateHours[]>) {
  const { words } = usePage().reading;
  const dates = isDates(value) ? value : [];
  const problems = dateProblems(dates);
  const refused = useRefusedPlace().date;
  const set = (at: number, next: Partial<DateHours>) =>
    onChange(dates.map((one, index) => (index === at ? { ...one, ...next } : one)));
  return (
    <Group>
      {dates.map((one, at) => {
        const problem = problems[at] ?? (at === refused ? "server-refused-row" : null);
        const position = at + 1;
        // A date just added is not wrong yet: the form says so when it is saved.
        const shown = problem === "date-missing" && !one.hours ? null : problem;
        const onDate = shown === "date-missing" || shown === "date-twice";
        return (
          <div key={at} className="flex items-start gap-2">
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
              <FormField
                label={words("date", { position })}
                error={shown && onDate ? words(shown) : undefined}
              >
                <DatePicker
                  value={one.date}
                  disabled={disabled || field.readOnly}
                  onValueChange={(date) => set(at, { date })}
                />
              </FormField>
              <FormField
                label={words("date-hours", { position })}
                error={shown && !onDate ? words(shown) : undefined}
              >
                <Input
                  dir="ltr"
                  autoComplete="off"
                  value={one.hours}
                  placeholder={words("closed")}
                  disabled={disabled}
                  readOnly={field.readOnly}
                  onChange={(event) => set(at, { hours: event.target.value })}
                />
              </FormField>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-7"
              disabled={disabled || field.readOnly}
              aria-label={words("date-remove", { position })}
              onClick={() => onChange(dates.filter((_, index) => index !== at))}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={disabled || field.readOnly}
        onClick={() => onChange([...dates, { date: null, hours: "" }])}
      >
        <Plus aria-hidden="true" />
        {(field.config?.rows as { add?: string } | undefined)?.add}
      </Button>
    </Group>
  );
}
