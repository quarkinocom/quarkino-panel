"use client";
import { useLocale } from "next-intl";
import * as React from "react";

import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { registerExtendedFields } from "@/components/fields/extended";
import { asList, asText, configNumber, textConfigOf } from "@/components/fields/options";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { TagsInput } from "@/components/ui/tags-input";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";
import { defaultTimeZone } from "@/i18n/config";
import { clockIn, formatDateTime, isoDayIn } from "@/lib/format";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";

import type { FieldBinding, FieldChoice, Reading } from "./binding";
import { FIELD_TYPES } from "./field-types";
import type { PageText } from "./PageProvider";
import {
  isRows,
  MoneyField,
  RowsField,
  validateRows,
  type RowsConfig,
  type RowValue,
} from "./rows-field";
import type { PageField } from "./schema";

/**
 * The controls a page's form has and a schema form's registry does not,
 * and the step from a config's field to the registry's.
 */

function LatinField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <Input
      type="text"
      dir="ltr"
      spellCheck={false}
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "off")}
    />
  );
}

function PasswordField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <PasswordInput
      value={asText(value)}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "current-password")}
    />
  );
}

/** Free words, one at a time. `config.max` is how many. */
function TagsField({ field, value, onChange, disabled }: FieldControlProps<string[]>) {
  return (
    <TagsInput
      value={asList(value)}
      onValueChange={onChange}
      max={configNumber(field, "max")}
      placeholder={asText(field.config?.placeholder) || undefined}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}

/** Text a machine reads: left to right, and in letters of one width. */
function CodeField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <Textarea
      dir="ltr"
      spellCheck={false}
      className="font-mono"
      rows={configNumber(field, "rows") ?? 6}
      autoGrow
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "off")}
    />
  );
}

/** `config.language: "json"` is the one language there is a rule for: it has to parse. */
export function validateCode(value: string, field: Pick<FieldMetadata, "config">) {
  if (field.config?.language !== "json") return null;
  try {
    JSON.parse(value);
    return null;
  } catch {
    return { key: "pattern" };
  }
}

/** Minutes the clock of `zone` is ahead of UTC at that instant. */
function offsetMinutes(at: Date, zone: string): number {
  const { hour, minute } = clockIn(at, zone);
  const local = Date.parse(`${isoDayIn(at, zone)}T00:00:00Z`) + (hour * 60 + minute) * 60_000;
  return Math.round((local - at.getTime()) / 60_000);
}

/** `HH:mm` on the panel's clock, which is what a time picker holds. */
function clockText(at: Date): string {
  const { hour, minute } = clockIn(at);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** A day and a time on the panel's clock, as the instant they name. */
export function instantOf(day: string, time: string, zone = defaultTimeZone): string {
  const guess = new Date(`${day}T${time}:00Z`);
  // Twice, because the offset at the guess and at the answer differ across a
  // change of clocks.
  const first = new Date(guess.getTime() - offsetMinutes(guess, zone) * 60_000);
  return new Date(guess.getTime() - offsetMinutes(first, zone) * 60_000).toISOString();
}

/** A time of day, `HH:mm` on a 24-hour clock, read in the reader's own clock. */
function TimeField({ field, value, onChange, disabled }: FieldControlProps<string | null>) {
  return (
    <TimePicker
      value={typeof value === "string" && value ? value : null}
      onValueChange={onChange}
      disabled={disabled}
      readOnly={field.readOnly}
      placeholder={asText(field.config?.placeholder) || undefined}
    />
  );
}

function DateTimeField({ field, value, onChange, disabled }: FieldControlProps<string | null>) {
  const locale = useLocale();
  if (field.readOnly) {
    return <Input readOnly value={value ? formatDateTime(value, { locale }) : ""} />;
  }
  const at = value ? new Date(value) : null;
  const day = at ? isoDayIn(at) : null;
  const time = at ? clockText(at) : null;
  const placeholder = asText(field.config?.placeholder) || undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <DatePicker
          value={day}
          disabled={disabled}
          placeholder={placeholder}
          onValueChange={(next) => onChange(next ? instantOf(next, time ?? "00:00") : null)}
        />
      </div>
      {day && (
        <TimePicker
          aria-label={field.label}
          value={time}
          disabled={disabled}
          onValueChange={(next) => onChange(instantOf(day, next ?? "00:00"))}
        />
      )}
    </div>
  );
}

let registered = false;

/** Every control a page's form can draw. Safe to call on each render. */
export function registerPageFields(): void {
  registerBasicFields();
  registerComplexFields();
  registerExtendedFields();
  if (registered) return;
  registered = true;
  const text = { empty: () => "", parse: (raw: unknown) => asText(raw) };
  registerField<string>("PAGE_LATIN", { control: LatinField, ...text }, { replace: true });
  registerField<string>("PAGE_PASSWORD", { control: PasswordField, ...text }, { replace: true });
  registerField<string>(
    "PAGE_CODE",
    { control: CodeField, ...text, validate: validateCode },
    { replace: true },
  );
  registerField<string[]>(
    "PAGE_TAGS",
    {
      control: TagsField,
      empty: () => [],
      parse: (raw) => asList(raw),
      isEmpty: (value) => !Array.isArray(value) || value.length === 0,
    },
    { replace: true },
  );
  registerField<number | null>(
    "PAGE_MONEY",
    {
      control: MoneyField,
      empty: () => null,
      parse: (raw) => (typeof raw === "number" ? raw : null),
    },
    { replace: true },
  );
  registerField<RowValue[]>(
    "PAGE_ROWS",
    {
      control: RowsField,
      empty: () => [],
      parse: (raw) => (isRows(raw) ? raw : []),
      validate: validateRows,
      isEmpty: (value) => !isRows(value) || value.length === 0,
    },
    { replace: true },
  );
  registerField<string | null>(
    "PAGE_TIME",
    {
      control: TimeField,
      empty: () => null,
      parse: (raw) => (typeof raw === "string" && raw ? raw : null),
    },
    { replace: true },
  );
  registerField<string | null>(
    "PAGE_DATETIME",
    {
      control: DateTimeField,
      empty: () => null,
      parse: (raw) => (typeof raw === "string" && raw ? raw : null),
    },
    { replace: true },
  );
}

/** A config's field and its binding, as the schema form reads one. */
export function fieldMetadata(
  field: PageField,
  binding: FieldBinding,
  {
    t,
    editing,
    choices,
    chosen,
    reading,
    about,
    describe,
  }: {
    t: PageText;
    editing: boolean;
    /** Read from the server, for a field that names a source. */
    choices?: readonly FieldChoice[];
    /** For a field that searches: what it opens on. */
    chosen?: FieldChoice | null;
    reading: Reading;
    /** The record the form is about. */
    about?: unknown;
    /** Puts an option's description beside its label. */
    describe: (label: string, description: string) => string;
  },
): FieldMetadata {
  const own = field.options?.map((option) => ({
    value: binding.values?.[option.id] ?? option.id,
    label: option.description ? describe(t(option.label), t(option.description)) : t(option.label),
  }));
  const rows: RowsConfig | undefined = field.columns && {
    columns: field.columns.flatMap(({ id, label }) => {
      const cell = binding.columns?.[id];
      if (!cell) return [];
      const { options, kind = "text", ...rest } = cell;
      return [{ ...rest, kind, header: t(label), options: options?.(reading, about as never) }];
    }),
    newRow: binding.newRow ?? {},
    add: field.add && t(field.add),
    min: binding.rules?.min,
    max: binding.rules?.max,
  };
  if (binding.choices?.search) {
    return {
      key: binding.name,
      type: "REFERENCE",
      label: t(field.label),
      help: field.help ? t(field.help) : undefined,
      required: binding.required ?? field.required ?? false,
      width: field.width,
      config: {
        resource: field.id,
        multiple: field.kind === "multiselect",
        selectedLabels: chosen ? { [chosen.value]: chosen.label } : undefined,
      },
    };
  }
  return {
    key: binding.name,
    type:
      binding.control ??
      (field.kind === "text" && field.ltr ? "PAGE_LATIN" : FIELD_TYPES[field.kind]),
    label: t(field.label),
    help: field.help ? t(field.help) : undefined,
    required: binding.required ?? field.required ?? false,
    width: field.width,
    readOnly: field.kind === "readonly" || (editing && binding.createOnly) || undefined,
    config: {
      ...binding.rules,
      options: choices
        ? [...(binding.values ? (own ?? []) : []), ...choices]
        : (binding.options?.(reading) ?? own),
      placeholder: field.placeholder ? t(field.placeholder) : undefined,
      autocomplete: binding.autocomplete,
      prefix: field.prefix,
      rows,
      ...binding.config?.(reading, about as never),
    },
  };
}
