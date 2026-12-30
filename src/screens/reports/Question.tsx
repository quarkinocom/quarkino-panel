"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker, type DateRangeValue } from "@/components/ui/date-picker";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useNow } from "@/hooks/useNow";
import { lastDays } from "@/lib/calendar";
import { isoDayIn } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import {
  canCompare,
  COMPARISONS,
  DEFAULT,
  filterOption,
  filtersOf,
  filterWords,
  NOTHING_ASKED,
  type Ask,
  type Report,
  type ReportFilter,
} from "./reports";

function Choice({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

function FilterControl({
  filter: { key, kind, options, placeholder },
  value,
  onChange,
}: {
  filter: ReportFilter;
  value: string;
  onChange: (value: string) => void;
}) {
  const { words } = usePage().reading;
  if (kind === "choice" || kind === "flag") {
    const own =
      kind === "flag"
        ? [
            { value: "true", label: words("yes") },
            { value: "false", label: words("no") },
          ]
        : options.map((one) => ({ value: one, label: filterOption(key, one, { words }) }));
    return (
      <Choice
        value={value || DEFAULT}
        options={[{ value: DEFAULT, label: words("any") }, ...own]}
        onChange={(next) => onChange(next === DEFAULT ? "" : next)}
      />
    );
  }
  return (
    <Input
      dir="ltr"
      inputMode={kind === "number" ? "numeric" : undefined}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** What the report is asked. Nothing is sent before «Run»: a heavy question costs the shop. */
export function Question({
  report,
  ask,
  onAsk,
  refused,
}: {
  report: Report;
  ask: Ask;
  onAsk: (ask: Ask) => void;
  /** The server refused the window as asked: its start is after its end. */
  refused?: string;
}) {
  const { words } = usePage().reading;
  const [draft, setDraft] = React.useState(ask);
  // The server's answer to the window in the address, once it has refused it.
  // The refusal comes after the form is drawn, so it is taken up when it arrives.
  const [wrong, setWrong] = React.useState<string | undefined>(refused);
  const [heard, setHeard] = React.useState(refused);
  if (refused !== heard) {
    setHeard(refused);
    if (refused) setWrong(refused);
  }
  const change = (part: Partial<Ask>) => setDraft((current) => ({ ...current, ...part }));
  // The window opens on the report's own default, and a window always ends: a
  // start alone runs to today, so what is sent is the window that is shown.
  const now = useNow();
  const today = now === null ? null : isoDayIn(now);
  const fallback =
    today && !draft.from && !draft.to ? lastDays(today, report.defaultRangeDays ?? 30) : null;
  const window: DateRangeValue = {
    from: draft.from ?? fallback?.from ?? null,
    to: draft.to ?? fallback?.to ?? (draft.from ? today : null),
  };
  const granularities = report.granularities ?? [];

  return (
    <Card asChild>
      <form
        aria-label={words("question")}
        onSubmit={(event) => {
          event.preventDefault();
          const backwards = Boolean(window.from && window.to && window.from > window.to);
          setWrong(backwards ? words("order") : undefined);
          if (!backwards) {
            onAsk({
              ...draft,
              from: window.from ?? undefined,
              to: window.to ?? undefined,
              page: NOTHING_ASKED.page,
            });
          }
        }}
      >
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <FormField
              label={words("window")}
              description={words("window-help", { days: report.defaultRangeDays ?? 30 })}
              error={wrong}
            >
              <DatePicker
                mode="range"
                value={window}
                onValueChange={({ from, to }) => {
                  setWrong(undefined);
                  change({ from: from ?? undefined, to: to ?? undefined });
                }}
              />
            </FormField>
            {granularities.length > 1 && (
              <FormField label={words("group-by")}>
                <Choice
                  value={draft.granularity ?? DEFAULT}
                  options={[
                    { value: DEFAULT, label: words("report-default") },
                    ...granularities.map((one) => ({ value: one, label: words(one) })),
                  ]}
                  onChange={(next) =>
                    change({
                      granularity:
                        next === DEFAULT ? undefined : (next as NonNullable<Ask["granularity"]>),
                    })
                  }
                />
              </FormField>
            )}
            {canCompare(report) && (
              <FormField label={words("compare")}>
                <Choice
                  value={draft.compare}
                  options={COMPARISONS.map((one) => ({ value: one, label: words(one) }))}
                  onChange={(next) => change({ compare: next as Ask["compare"] })}
                />
              </FormField>
            )}
            <FormField label={words("months-of")} description={words("months-of-help")}>
              <Choice
                value={draft.calendar ?? DEFAULT}
                options={[
                  { value: DEFAULT, label: words("shop-calendar") },
                  { value: "persian", label: words("persian") },
                  { value: "gregory", label: words("gregory") },
                ]}
                onChange={(next) =>
                  change({
                    calendar: next === DEFAULT ? undefined : (next as NonNullable<Ask["calendar"]>),
                  })
                }
              />
            </FormField>
            {filtersOf(report).map((filter) => {
              const named = filterWords(filter, { words });
              return (
                <FormField
                  key={filter.key}
                  label={named.known ? named.label : <bdi dir="ltr">{named.label}</bdi>}
                  description={named.help && (named.known ? named.help : <bdi>{named.help}</bdi>)}
                  required={filter.required}
                >
                  <FilterControl
                    filter={filter}
                    value={draft.filters[filter.key] ?? ""}
                    onChange={(value) =>
                      change({ filters: { ...draft.filters, [filter.key]: value } })
                    }
                  />
                </FormField>
              );
            })}
          </div>
          <div className="flex justify-end">
            <Button type="submit">{words("run")}</Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}
