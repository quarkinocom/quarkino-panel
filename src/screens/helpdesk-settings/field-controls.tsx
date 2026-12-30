"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import { registerField } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";

import {
  dateProblems,
  isDates,
  isWeek,
  isWeekEmpty,
  weekProblems,
  type DateHours,
  type Week,
} from "./hours";

/** The registry's names for the screen's own controls. */
export const WEEK = "HELPDESK_WEEK";
export const DATES = "HELPDESK_DATES";

/** A control's height, until the control arrives. */
function ControlPlaceholder() {
  return <Skeleton className="rounded-control h-11 w-full" />;
}

const WeekField = dynamic(() => import("./hours-fields").then((module) => module.WeekField), {
  loading: ControlPlaceholder,
  ssr: false,
});
const DatesField = dynamic(() => import("./hours-fields").then((module) => module.DatesField), {
  loading: ControlPlaceholder,
  ssr: false,
});

/** The sentence of a problem, which the binding hands over in the reader's language. */
const said = (field: Pick<FieldMetadata, "config">, problem: string | null | undefined) => {
  const words = field.config?.problems as Readonly<Record<string, string>> | undefined;
  return problem ? { key: "pattern-shape", values: { shape: words?.[problem] ?? problem } } : null;
};

registerField<Week>(
  WEEK,
  {
    control: WeekField,
    empty: () => ({}),
    parse: (raw) => (isWeek(raw) ? raw : {}),
    isEmpty: isWeekEmpty,
    validate: (value, field) => said(field, Object.values(weekProblems(value))[0]),
  },
  // A reload while developing runs this module again.
  { replace: true },
);

registerField<DateHours[]>(
  DATES,
  {
    control: DatesField,
    empty: () => [],
    parse: (raw) => (isDates(raw) ? raw : []),
    isEmpty: (value) => value.length === 0,
    validate: (value, field) => said(field, dateProblems(value).find(Boolean)),
  },
  { replace: true },
);
