"use client";
import { TriangleAlert } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { DatePicker } from "@/components/ui/date-picker";
import { FormField, FormFieldBoundary } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createExportPreset,
  getExportQuota,
  listExporters,
  listSavedViews,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { FieldChoice, PageParams, Reading } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { cn } from "@/lib/cn";

type Exporter = Row<"listExporters", "exporters">;
type Column = NonNullable<Exporter["columns"]>[number];

/** The columns of the list ticked in the form, drawn as boxes in a row. */
export const EXPORT_COLUMNS = "EXPORT_COLUMNS";
/** The filters the list chosen in the form declares, one control each. */
export const EXPORT_FILTERS = "EXPORT_FILTERS";
/** One of the saved views of the chosen list, whose filters the file is made with. */
export const EXPORT_VIEW = "EXPORT_VIEW";

const chosenList = (values: FormValues) =>
  typeof values.definitionKey === "string" ? values.definitionKey : "";

const allExporters = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) => answer.exporters ?? [],
};

/** Every list's columns, of which the form offers the chosen list's own. */
export const columnsOfChosen = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) =>
    (answer.exporters ?? []).flatMap((exporter) =>
      (exporter.columns ?? []).map((column) => ({ ...column, exporterKey: exporter.key })),
    ),
  choice: (
    column: Column & { exporterKey?: string },
    _page: PageParams,
    _about: never,
    { words }: Reading,
    values: FormValues,
  ): FieldChoice | null =>
    column.key && column.exporterKey && column.exporterKey === chosenList(values)
      ? {
          value: column.key,
          label: column.personal
            ? words("personal-column", { name: column.label ?? column.key })
            : (column.label ?? column.key),
        }
      : null,
};

interface Declared {
  key: string;
  /** What it is called, in the reader's language; its key where nobody named it. */
  label: string;
  help?: string;
  options?: readonly FieldChoice[];
  type: string;
  required: boolean;
}

/** A list's filters, read off the JSON schema it carries. */
export function declaredFilters(exporter: Exporter | undefined): Declared[] {
  const schema = exporter?.filterSchema;
  const required = new Set(schema?.required ?? []);
  return Object.entries(schema?.properties ?? {}).map(([key, property]) => ({
    key,
    label: property.label ?? key,
    help: property.description,
    options: property.options?.map(({ value, label }) => ({ value, label })),
    type:
      property &&
      typeof property === "object" &&
      "type" in property &&
      typeof property.type === "string"
        ? property.type
        : "string",
    required: required.has(key),
  }));
}

/** Every list's filters, of which the form offers the chosen list's own. */
export const filtersOfChosen = {
  ...allExporters,
  pick: (answer: Answer<"listExporters">) =>
    (answer.exporters ?? []).flatMap((exporter) =>
      declaredFilters(exporter).map((filter) => ({ ...filter, exporterKey: exporter.key })),
    ),
  choice: (
    filter: Declared & { exporterKey?: string },
    _page: PageParams,
    _about: never,
    _reading: Reading,
    values: FormValues,
  ): FieldChoice | null =>
    filter.exporterKey && filter.exporterKey === chosenList(values)
      ? { value: filter.key, label: filter.label }
      : null,
};

/** The filters as the request takes them: text, and only those that hold something. */
export function filtersToSend(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const kept = Object.entries(value as Record<string, unknown>).flatMap(([key, one]) =>
    typeof one === "string" && one.trim() !== "" ? [[key, one.trim()] as const] : [],
  );
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

const optionsOf = (field: FieldMetadata) => {
  const raw = field.config?.options;
  return Array.isArray(raw) ? (raw as FieldChoice[]) : [];
};
const prompt = (field: FieldMetadata) =>
  typeof field.config?.prompt === "string" ? field.config.prompt : "";

/**
 * Keeps what the form holds to what is offered, each time that changes: a new
 * list drops what was ticked or typed for the last one.
 */
function useKeptTo(
  offeredKeys: readonly string[],
  prune: (keep: ReadonlySet<string>) => void,
  list?: unknown,
) {
  const signature = offeredKeys.join("\u0000");
  const run = React.useEffectEvent((keys: string) =>
    prune(new Set(keys ? keys.split("\u0000") : [])),
  );
  React.useEffect(() => {
    run(signature);
  }, [signature, list]);
}

/** What the form holds when its columns are saved as a set. */
export interface TickedColumns {
  exporterKey: string;
  columnKeys: readonly string[];
  labels: readonly string[];
}

function ColumnsField({ field, value, onChange, disabled }: FieldControlProps<string[]>) {
  const { offered, reading, tools } = usePage();
  const options = optionsOf(field);
  const ticked = Array.isArray(value) ? value : [];
  useKeptTo(
    options.map(({ value: key }) => key),
    (keep) => {
      const kept = ticked.filter((key) => keep.has(key));
      if (kept.length !== ticked.length) onChange(kept);
    },
  );
  if (options.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{prompt(field)}</p>;
  }
  const list = field.config?.list;
  const save = () =>
    tools.open("presetSave", {
      exporterKey: String(list),
      columnKeys: ticked,
      labels: options.filter(({ value: key }) => ticked.includes(key)).map(({ label }) => label),
    } satisfies TickedColumns);
  return (
    <div className="flex flex-col items-start gap-3">
      <CheckboxGroup
        orientation="horizontal"
        options={options}
        value={ticked}
        disabled={disabled}
        readOnly={field.readOnly === true}
        onValueChange={(next) => onChange(next)}
      />
      {ticked.length > 0 && typeof list === "string" && offered(createExportPreset) && (
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={save}>
          {reading.words("save-columns")}
        </Button>
      )}
    </div>
  );
}

type View = Row<"listSavedViews", "views">;

/** The operator's saved views of the chosen list; a list that takes none says so. */
function ViewField({ field, value, onChange, disabled }: FieldControlProps<string>) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const exporters = useRecord<Exporter[]>(allExporters);
  const resource = exporters.record?.find(
    ({ key }) => key === field.config?.list,
  )?.savedViewResource;
  const views = useRecord<View[]>(
    resource && offered(listSavedViews)
      ? {
          operation: listSavedViews,
          query: () => ({ resource, pageSize: "100" }),
          pick: (answer: Answer<"listSavedViews">) => answer.views,
        }
      : undefined,
  );
  const known = views.record;
  useKeptTo(
    known?.map(({ id }) => id) ?? [],
    (keep) => {
      // A view of the list chosen before is not one of this list's.
      if (value && (!resource || known) && !keep.has(value)) onChange("");
    },
    resource ?? field.config?.list,
  );
  if (!resource) {
    return (
      <p className="text-theme-sm text-foreground-muted">
        {field.config?.list ? words("view-not-taken") : prompt(field)}
      </p>
    );
  }
  return (
    <NativeSelect
      value={value ?? ""}
      disabled={disabled || !known}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{words("no-view")}</option>
      {known?.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </NativeSelect>
  );
}

type Filters = Record<string, string>;

function FiltersField({ field, value, onChange, disabled }: FieldControlProps<Filters>) {
  const { reading } = usePage();
  const { words } = reading;
  const options = optionsOf(field);
  const held: Filters = value && typeof value === "object" ? value : {};
  const exporters = useRecord<Exporter[]>(allExporters);
  // Two lists may have a filter of one name with choices of their own.
  const list = exporters.record?.find(({ key }) => key === field.config?.list);
  const declared = new Map(declaredFilters(list).map((one) => [one.key, one]));
  useKeptTo(
    options.map(({ value: key }) => key),
    (keep) => {
      const kept = Object.entries(held).filter(([key, one]) => {
        const choices = declared.get(key)?.options;
        return keep.has(key) && (!choices || choices.some(({ value: choice }) => choice === one));
      });
      if (kept.length !== Object.keys(held).length) onChange(Object.fromEntries(kept));
    },
    list?.key,
  );

  if (options.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{prompt(field)}</p>;
  }
  const set = (key: string, next: string | null) => onChange({ ...held, [key]: next ?? "" });

  return (
    <FormFieldBoundary>
      <div className="grid gap-4 sm:grid-cols-2">
        {options.map(({ value: key, label }) => {
          const one = declared.get(key);
          const current = held[key] ?? "";
          const control =
            one?.type === "boolean" ? (
              <NativeSelect
                value={current}
                disabled={disabled}
                onChange={(event) => set(key, event.target.value)}
              >
                <option value="">{words("any")}</option>
                <option value="true">{words("yes")}</option>
                <option value="false">{words("no")}</option>
              </NativeSelect>
            ) : one?.options ? (
              <NativeSelect
                value={current}
                disabled={disabled}
                onChange={(event) => set(key, event.target.value)}
              >
                <option value="">{words("any")}</option>
                {one.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            ) : /(From|To)$/.test(key) ? (
              <DatePicker
                value={current || null}
                disabled={disabled}
                onValueChange={(next) => set(key, next)}
              />
            ) : (
              <Input
                dir="auto"
                value={current}
                disabled={disabled}
                onChange={(event) => set(key, event.target.value)}
              />
            );
          return (
            <FormField key={key} label={label} description={one?.help} required={one?.required}>
              {control}
            </FormField>
          );
        })}
      </div>
    </FormFieldBoundary>
  );
}

registerField<string[]>(
  EXPORT_COLUMNS,
  {
    control: ColumnsField,
    empty: () => [],
    parse: (raw) =>
      Array.isArray(raw) ? raw.filter((one): one is string => typeof one === "string") : [],
    isEmpty: (value) => !Array.isArray(value) || value.length === 0,
  },
  // A reload while developing runs this module again.
  { replace: true },
);

registerField<Filters>(
  EXPORT_FILTERS,
  {
    control: FiltersField,
    empty: () => ({}),
    parse: (raw) =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? Object.fromEntries(
            Object.entries(raw as Record<string, unknown>).map(([key, one]) => [key, String(one)]),
          )
        : {},
    isEmpty: (value) => filtersToSend(value) === undefined,
  },
  { replace: true },
);

registerField<string>(
  EXPORT_VIEW,
  {
    control: ViewField,
    empty: () => "",
    parse: (raw) => (typeof raw === "string" ? raw : ""),
  },
  { replace: true },
);

/* ---- Beside the form ------------------------------------------------------ */

/** The operator's quota, each figure a card the width of the column. */
export function Quota() {
  const { reading, tools } = usePage();
  const { words, locale } = reading;
  const read = useRecord<Answer<"getExportQuota">>({ operation: getExportQuota });
  if (read.error && !read.record) {
    return <ReadFailure error={read.error} onRetry={() => tools.refresh()} />;
  }
  if (!read.record) return <Skeleton className="h-20 w-full" />;
  const { rows, threshold, periodDays, requestLimit } = read.record;
  if (typeof rows !== "number" || typeof threshold !== "number") return null;
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardContent className="flex flex-col gap-1">
          <span className="text-theme-xs text-foreground-muted">
            {words("quota-rows", { days: periodDays ?? 30 })}
          </span>
          <span className="text-title-sm text-foreground font-semibold">
            {words("quota-of", {
              used: formatNumber(rows, { locale }),
              limit: formatNumber(threshold, { locale }),
            })}
          </span>
        </CardContent>
      </Card>
      {requestLimit && (
        <Card>
          <CardContent className="flex flex-col gap-1">
            <span className="text-theme-xs text-foreground-muted">{words("quota-hour")}</span>
            <span className="text-title-sm text-foreground font-semibold">
              {words("quota-at-most", { max: requestLimit.max })}
            </span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const NOTE_TONES = {
  info: { box: "border-info/30 bg-info-subtle", icon: "text-info-strong" },
  warning: { box: "border-warning/30 bg-warning-subtle", icon: "text-warning-strong" },
} as const;

/** A note beside the form, under a warning triangle whatever its tint. */
function Note({
  tone,
  title,
  body,
}: {
  tone: keyof typeof NOTE_TONES;
  title?: string;
  body: string;
}) {
  return (
    <div role="note" className={cn("rounded-panel border p-4", NOTE_TONES[tone].box)}>
      <div className="flex items-start gap-3">
        <TriangleAlert
          aria-hidden="true"
          className={cn("size-5 shrink-0", NOTE_TONES[tone].icon)}
        />
        <div className="flex flex-col gap-1">
          {title && <p className="text-foreground text-sm font-semibold">{title}</p>}
          <p className="text-foreground-muted leading-prose text-sm">{body}</p>
        </div>
      </div>
    </div>
  );
}

export function BeforeYouOpenIt() {
  const { t, reading } = usePage();
  return (
    <Note
      tone="info"
      title={reading.words("before-title")}
      body={t("views.new.side.before-you-open-it.body")}
    />
  );
}

export function EachPress() {
  const { t } = usePage();
  return <Note tone="warning" body={t("views.new.side.callout.body")} />;
}
