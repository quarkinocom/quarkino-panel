"use client";
import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { SchemaForm } from "@/components/ui/schema-form";
import { TRANSPORT_ERROR, isAppError, type AppError } from "@/lib/api/app-error";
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
  const { config, params } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const asked = groups
    .flatMap((group) => group.fields)
    .flatMap((field) => {
      const choices = bindings[field.id]?.choices;
      return choices?.operation.list ? [{ id: field.id, choices }] : [];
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
      (row) => choices.choice(row as never, params, about as never) ?? [],
    );
  });
  return { byField, failed: answers.some((answer) => answer.isError) };
}

/** Where a refusal belongs on this form, field by field. */
export function placeRefusal(
  error: AppError,
  pathOf: ReadonlyMap<string, string>,
  bindings: readonly FieldBinding[],
): { fields: Record<string, string>; whole: boolean } {
  const known = (name: string) =>
    pathOf.get(name) ??
    pathOf.get(bindings.find((binding) => binding.errors?.includes(name))?.name ?? "");

  const fields: Record<string, string> = {};
  let whole = false;
  const entries = Object.entries(error.fields ?? {});
  for (const [name, message] of entries) {
    const path = known(name);
    if (path) fields[path] = message;
    else whole = true;
  }
  if (entries.length === 0) {
    const path = error.key ? known(error.key) : undefined;
    if (path) fields[path] = error.message;
    else whole = true;
  }
  return { fields, whole };
}

/** The path no field has: a refusal of the form as a whole. */
const WHOLE_FORM = "_form";

export function PageForm({
  groups,
  bindings,
  initial,
  about,
  editing = false,
  submitLabel,
  successMessage,
  cancel,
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
  /** The values flat, by request property, whatever the sections were. */
  onSubmit: (values: FormValues) => Promise<void>;
}) {
  const { t } = usePage();
  const tPages = useTranslations("pages");
  const [failure, setFailure] = React.useState<AppError | null>(null);
  const { byField, failed } = useChoices(groups, bindings, about);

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
    setFailure(null);
    try {
      await onSubmit(flattened(values));
    } catch (cause) {
      const error = isAppError(cause)
        ? cause
        : { code: TRANSPORT_ERROR.UNKNOWN, message: tPages("not-saved-body"), status: 0 };
      const placed = placeRefusal(error, pathOf, drawn);
      if (placed.whole) setFailure(error);
      // The schema form reads a refusal's fields and throws one without any
      // on, unhandled. This one was said above the form instead.
      throw {
        ...error,
        fields: placed.whole ? { ...placed.fields, [WHOLE_FORM]: error.message } : placed.fields,
      };
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {failure && (
        <div role="alert">
          <Alert
            variant="danger"
            title={tPages("not-saved")}
            message={failure.message || tPages("not-saved-body")}
          />
        </div>
      )}
      {failed && (
        <Alert
          variant="warning"
          title={tPages("choices-failed")}
          message={tPages("choices-failed-body")}
        />
      )}
      <SchemaForm
        fields={fields}
        defaultValues={nested(initial)}
        submitLabel={submitLabel}
        successMessage={successMessage}
        cancel={cancel}
        onSubmit={submit}
      />
    </div>
  );
}
