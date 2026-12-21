"use client";
import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import * as React from "react";

import { FieldServicesProvider, type FieldServices } from "@/components/fields/services";
import { Alert } from "@/components/ui/alert";
import { SchemaForm, type SchemaFormProps } from "@/components/ui/schema-form";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";

import type { FieldBinding, FieldBindings, FieldChoice } from "./binding";
import { fieldMetadata, registerPageFields } from "./fields";
import { resourceOf, usePage } from "./PageProvider";
import { fillPath, type PageField } from "./schema";

registerPageFields();

/** One titled group of fields. Without a title they stand on their own. */
export interface FormGroup {
  id: string;
  title?: string;
  description?: string;
  fields: readonly PageField[];
}

/** Options are asked for a page at a time, and this is the largest one. */
const CHOICES = 100;

/** The options of every field that reads them from an operation, by field id. */
function useChoices(groups: readonly FormGroup[], bindings: FieldBindings, about: unknown) {
  const { config, params, reading } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const asked = groups
    .flatMap((group) => group.fields)
    .flatMap((field) => {
      const choices = bindings[field.id]?.choices;
      return choices?.operation.list && !choices.search ? [{ id: field.id, choices }] : [];
    });

  const answers = useQueries({
    queries: asked.map(({ choices: { operation, params: own } }) => {
      const query = emptyListQuery(Math.min(CHOICES, operation.list?.maxPageSize ?? CHOICES));
      const path = fillPath(operation.path, own?.(params) ?? params);
      return {
        queryKey: queryKeys.list(root, `${resourceOf(config, operation)}#${path}`, query),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.list<unknown>(path, operation.list!, query, signal),
      };
    }),
  });

  const byField: Record<string, FieldChoice[]> = {};
  asked.forEach(({ id, choices }, index) => {
    byField[id] = (answers[index]?.data?.items ?? []).flatMap(
      (row) => choices.choice(row as never, params, about as never, reading) ?? [],
    );
  });
  return { byField, failed: answers.some((answer) => answer.isError) };
}

/** The rows of a field that searches, before and after anything is typed. */
const SEARCHED = 20;

/** Answers the fields whose options are searched for, by field id. */
function useSearch(
  groups: readonly FormGroup[],
  bindings: FieldBindings,
  about: unknown,
): FieldServices {
  const { params, reading } = usePage();
  const api = useApi();
  return {
    search: async ({ resource, query, signal }) => {
      const field = groups.flatMap((group) => group.fields).find(({ id }) => id === resource);
      const choices = field && bindings[field.id]?.choices;
      if (!choices) return [];
      const words = query.trim();
      const source = words ? choices : choices.search?.first;
      if (!source) return [];
      const { operation, params: own } = source;
      const always = "query" in source ? source.query?.(params) : undefined;
      const { items } = await api.list<unknown>(
        fillPath(operation.path, own?.(params) ?? params),
        operation.list!,
        { ...emptyListQuery(SEARCHED), ...always, ...(words && { search: words }) },
        signal,
      );
      return items.flatMap(
        (row) => choices.choice(row as never, params, about as never, reading) ?? [],
      );
    },
  };
}

/**
 * A refusal, with each thing it says put on the field it is about. What no field
 * here answers to keeps its own name, and the form says it above the fields.
 */
export function placeRefusal(
  error: AppError,
  pathOf: ReadonlyMap<string, string>,
  bindings: readonly FieldBinding[],
): AppError {
  const known = (name: string) =>
    pathOf.get(name) ??
    // One cell of a repeater: the field that holds the rows says it.
    pathOf.get(/^[^.[]+(?=[.[])/.exec(name)?.[0] ?? "") ??
    pathOf.get(bindings.find((binding) => binding.errors?.includes(name))?.name ?? "");

  const entries = Object.entries(error.fields ?? {});
  if (entries.length > 0) {
    const fields = entries.map(([name, message]) => [known(name) ?? name, message]);
    return { ...error, fields: Object.fromEntries(fields) as Record<string, string> };
  }
  const path = error.key ? known(error.key) : undefined;
  return path ? { ...error, fields: { [path]: error.message } } : error;
}

export function PageForm({
  groups,
  bindings,
  initial,
  about,
  editing = false,
  submitLabel,
  successMessage,
  cancel,
  saveBar,
  onSubmit,
}: {
  groups: readonly FormGroup[];
  bindings: FieldBindings;
  initial?: FormValues;
  /** The record the form is about. */
  about?: unknown;
  editing?: boolean;
  submitLabel: string;
  successMessage: string;
  cancel?: React.ReactNode;
  /** For a form that is the page: its buttons stay in view at the foot. */
  saveBar?: SchemaFormProps["saveBar"];
  /** The values flat, by request property, whatever the sections were. */
  onSubmit: (values: FormValues) => Promise<void>;
}) {
  const { t, reading } = usePage();
  const tPages = useTranslations("pages");
  const { byField, failed } = useChoices(groups, bindings, about);
  const services = useSearch(groups, bindings, about);

  const pathOf = new Map<string, string>();
  const drawn: FieldBinding[] = [];
  const fields = groups.flatMap((group): FieldMetadata[] => {
    const own = group.fields.flatMap((field) => {
      const binding = bindings[field.id];
      if (!binding) return [];
      drawn.push(binding);
      pathOf.set(binding.name, group.title ? `${group.id}.${binding.name}` : binding.name);
      return fieldMetadata(field, binding, {
        t,
        editing,
        choices: byField[field.id],
        chosen: binding.choices?.search?.chosen?.(about as never, reading),
        reading,
        about,
        describe: (label, description) => tPages("option", { label, description }),
      });
    });
    if (!group.title) return own;
    return [
      {
        key: group.id,
        type: "GROUP",
        label: group.title,
        help: group.description,
        required: false,
        fields: own,
      },
    ];
  });

  const nested = (flat: FormValues = {}): FormValues => {
    const out: FormValues = { ...flat };
    for (const group of groups) if (group.title) out[group.id] = flat;
    return out;
  };
  const flattened = (values: FormValues): FormValues =>
    Object.assign(
      {},
      ...groups.map((group) => (group.title ? values[group.id] : values)),
    ) as FormValues;

  const submit = async (values: FormValues) => {
    try {
      await onSubmit(flattened(values));
    } catch (error) {
      throw isAppError(error) ? placeRefusal(error, pathOf, drawn) : error;
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {failed && (
        <Alert
          variant="warning"
          title={tPages("choices-failed")}
          message={tPages("choices-failed-body")}
        />
      )}
      <FieldServicesProvider services={services}>
        <SchemaForm
          fields={fields}
          defaultValues={nested(initial)}
          submitLabel={submitLabel}
          successMessage={successMessage}
          cancel={cancel}
          saveBar={saveBar}
          onSubmit={submit}
        />
      </FieldServicesProvider>
    </div>
  );
}
