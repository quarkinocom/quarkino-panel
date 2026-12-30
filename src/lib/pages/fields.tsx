"use client";
import dynamic from "next/dynamic";
import * as React from "react";

import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { registerExtendedFields } from "@/components/fields/extended";
import { asList, asText, configNumber, textConfigOf } from "@/components/fields/options";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordInput } from "@/components/ui/password-input";
import { TagsInput } from "@/components/ui/tags-input";
import { Textarea } from "@/components/ui/textarea";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";

import type { FieldBinding, FieldChoice, Reading } from "./binding";
import { instantOf } from "@/lib/instant";
import { FIELD_TYPES } from "./field-types";
import type { PageText } from "./PageProvider";
import { isRows, MoneyField, validateRows, type RowsConfig, type RowValue } from "./rows-field";
import type { PageField } from "./schema";

export { instantOf };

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
      addButton={field.config?.addButton === true}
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

/** A control's height, until the control arrives. */
function ControlPlaceholder() {
  return <Skeleton className="rounded-control h-11 w-full" />;
}

/** The time picker comes with these two, and few forms draw either. */
const TimeField = dynamic(() => import("./time-fields").then((module) => module.TimeField), {
  loading: ControlPlaceholder,
});
const DateTimeField = dynamic(
  () => import("./time-fields").then((module) => module.DateTimeField),
  { loading: ControlPlaceholder },
);

/** The rows of a repeater: what a form needs before they are drawn is in `rows-field`. */
const RowsField = dynamic(() => import("./RowsField").then((module) => module.RowsField), {
  loading: ControlPlaceholder,
  ssr: false,
});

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
    unread,
    chosen,
    reading,
    about,
    values = {},
    describe,
  }: {
    t: PageText;
    editing: boolean;
    /** Read from the server, for a field that names a source. */
    choices?: readonly FieldChoice[];
    /** Its choices are not this role's to read: how it says so. */
    unread?: FieldBinding["unread"];
    /** For a field that searches: what it opens on. */
    chosen?: FieldChoice | readonly FieldChoice[] | null;
    reading: Reading;
    /** The record the form is about. */
    about?: unknown;
    /** The form's values as they stand, by request property. */
    values?: FormValues;
    /** Puts an option's description beside its label. */
    describe: (label: string, description: string) => string;
  },
): FieldMetadata {
  const type =
    binding.control ??
    (field.kind === "text" && field.ltr ? "PAGE_LATIN" : FIELD_TYPES[field.kind]);
  // A radio card draws its hint under the label; every other control has room
  // for one line, so the hint goes beside the label there.
  const own = field.options?.map((option) => ({
    value: binding.values?.[option.id] ?? option.id,
    ...(type === "RADIO"
      ? {
          label: t(option.label),
          ...(option.description ? { description: t(option.description) } : {}),
        }
      : {
          label: option.description
            ? describe(t(option.label), t(option.description))
            : t(option.label),
        }),
  }));
  const held = binding.keepsOwn ? values[binding.name] : undefined;
  const withOwn = (options: readonly FieldChoice[]): readonly FieldChoice[] =>
    typeof held === "string" && held && !options.some(({ value }) => value === held)
      ? [...options, { value: held, label: held }]
      : options;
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
        selectedLabels: chosen
          ? Object.fromEntries([chosen].flat().map(({ label, value }) => [value, label]))
          : undefined,
      },
    };
  }
  const locked = unread
    ? reading.words(unread.help)
    : about
      ? binding.locked?.(about as never, reading)
      : null;
  // What it holds is named by its place, where its names are not told.
  const nameless = unread
    ? [values[binding.name] ?? []].flat().map((value, index) => ({
        value: String(value),
        label: reading.words(unread.name, { number: index + 1 }),
      }))
    : undefined;
  return {
    key: binding.name,
    type,
    label: t(field.label),
    help: locked ?? (field.help ? t(field.help) : undefined),
    required: binding.required ?? field.required ?? false,
    width: field.width,
    readOnly:
      field.kind === "readonly" ||
      (editing && binding.createOnly) ||
      Boolean(locked) ||
      binding.held?.(values) ||
      undefined,
    config: {
      ...binding.rules,
      // A value that misses the shape is told the shape: the field's own
      // sentence for it, or its help, before the generic one.
      patternMessage: binding.rules?.patternMessage
        ? reading.words(binding.rules.patternMessage)
        : binding.rules?.pattern && field.help
          ? t(field.help)
          : undefined,
      options:
        nameless ??
        (choices
          ? withOwn([...(binding.values ? (own ?? []) : []), ...choices])
          : (binding.options?.(reading) ?? own)),
      placeholder: field.placeholder ? t(field.placeholder) : undefined,
      autocomplete: binding.autocomplete,
      prefix: field.prefix,
      rows,
      ...binding.config?.(reading, about as never, values),
    },
  };
}
