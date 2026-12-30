"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { FieldServicesProvider, type FieldServices } from "@/components/fields/services";
import { Alert } from "@/components/ui/alert";
import { SchemaForm, type SchemaFormProps } from "@/components/ui/schema-form";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import { RefusedInside } from "@/lib/forms/refused-inside";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";

import type { FieldBinding, FieldBindings, FieldChoice } from "./binding";
import { useChoices } from "./choices";
import { fieldMetadata, registerPageFields } from "./fields";
import { usePage } from "./PageProvider";
import { RefusalProvider } from "./refusal";
import { fillPath, type PageField } from "./schema";

registerPageFields();

/** One titled group of fields. Without a title they stand on their own. */
export interface FormGroup {
  id: string;
  title?: string;
  description?: string;
  fields: readonly PageField[];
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
      const first = words ? undefined : choices.search?.first;
      if (!words && !first && !choices.query) return [];
      const { operation, params: own } = first ?? choices;
      const always = first ? first.query?.(params) : choices.query?.(params, about as never);
      const { items } = await api.list<unknown>(
        fillPath(operation.path, own?.(params, about as never) ?? params),
        operation.list!,
        { ...emptyListQuery(SEARCHED), ...always, ...(words && { search: words }) },
        signal,
      );
      return items.flatMap(
        (row) => choices.choice(row as never, params, about as never, reading, {}) ?? [],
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
  const inside = (name: string, whole: string) =>
    name === whole || name.startsWith(`${whole}.`) || name.startsWith(`${whole}[`);
  const known = (name: string) =>
    pathOf.get(name) ??
    // One cell of a repeater: the field that holds the rows says it.
    pathOf.get(/^[^.[]+(?=[.[])/.exec(name)?.[0] ?? "") ??
    pathOf.get(
      bindings.find((binding) => binding.errors?.some((whole) => inside(name, whole)))?.name ?? "",
    );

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
  says,
  onSubmit,
}: {
  groups: readonly FormGroup[];
  bindings: FieldBindings;
  initial?: FormValues;
  /** The record the form is about. */
  about?: unknown;
  editing?: boolean;
  submitLabel: string;
  /** Asked for once the write has worked, where only its answer has the words. */
  successMessage: string | (() => string);
  cancel?: React.ReactNode;
  /** For a form that is the page: its buttons stay in view at the foot. */
  saveBar?: SchemaFormProps["saveBar"];
  /** What it says of what it holds now, above its fields: where a date typed so far leads, say. */
  says?: (values: FormValues) => React.ReactNode;
  /** The values flat, by request property, whatever the sections were. */
  onSubmit: (values: FormValues) => Promise<void>;
}) {
  const { t, reading, leaving, offered } = usePage();
  const flattened = (values: FormValues): FormValues =>
    Object.assign(
      {},
      ...groups.map((group) => (group.title ? values[group.id] : values)),
    ) as FormValues;
  const tPages = useTranslations("pages");
  const asked = groups
    .flatMap((group) => group.fields)
    .flatMap(({ id }) => {
      const choices = bindings[id]?.choices;
      return choices && !choices.search ? [{ id, choices }] : [];
    });
  // The form holds its values itself. They are followed here only where a field
  // comes and goes with them, its control reads them, or it offers what
  // another field's pick has.
  const follows =
    says !== undefined ||
    Object.values(bindings).some((binding) => binding.when || binding.held || binding.follows);
  const [typed, setTyped] = React.useState<FormValues | null>(null);
  // What the form was opened with beside its fields: where an address was, say,
  // for a field that comes once it is another.
  const names = new Set(Object.values(bindings).map(({ name }) => name));
  const beside = Object.fromEntries(
    Object.entries(initial ?? {}).filter(([key]) => !names.has(key)),
  );
  const now = typed ? { ...beside, ...flattened(typed) } : (initial ?? {});
  const { byId, failed } = useChoices(asked, about, now);
  const services = useSearch(groups, bindings, about);

  // By property, the options a refusal was about: each says so until the next save.
  const [refusedOptions, setRefusedOptions] = React.useState<
    Readonly<Record<string, readonly string[]>>
  >({});
  const marked = (binding: FieldBinding, choices: readonly FieldChoice[] | undefined) =>
    choices?.map((choice) =>
      refusedOptions[binding.name]?.includes(choice.value)
        ? {
            ...choice,
            label: reading.words(binding.refusedOptions!.words, { name: choice.label }),
          }
        : choice,
    );

  /** Not this role's to read, and its field says so: nothing of it is sent. */
  const unread = (binding: FieldBinding) =>
    binding.unread && binding.choices && !offered(binding.choices.operation)
      ? binding.unread
      : undefined;
  const pathOf = new Map<string, string>();
  const drawn: FieldBinding[] = [];
  const fields = groups.flatMap((group): FieldMetadata[] => {
    const own = group.fields.flatMap((field) => {
      const binding = bindings[field.id];
      if (!binding || binding.when?.(now) === false) return [];
      drawn.push(binding);
      pathOf.set(binding.name, group.title ? `${group.id}.${binding.name}` : binding.name);
      return fieldMetadata(field, binding, {
        t,
        editing,
        choices: marked(binding, byId[field.id]),
        unread: unread(binding),
        chosen: binding.choices?.search?.chosen?.(about as never, reading),
        reading,
        about,
        values: now,
        describe: (label, description) => tPages("option", { label, description }),
      });
    });
    if (!group.title || own.length === 0) return own;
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
  const [inside, setInside] = React.useState<Readonly<Record<string, string>>>({});
  const [refusal, setRefusal] = React.useState<AppError | null>(null);
  const submit = async (values: FormValues) => {
    setInside({});
    setRefusal(null);
    setRefusedOptions({});
    try {
      const own = flattened(values);
      for (const binding of drawn) if (unread(binding)) delete own[binding.name];
      await onSubmit(own);
    } catch (error) {
      if (isAppError(error) && error.fields) setInside(error.fields);
      if (isAppError(error)) {
        setRefusal(error);
        setRefusedOptions(
          Object.fromEntries(
            drawn.flatMap(({ name, refusedOptions: about }) => {
              const values = about?.of(error) ?? [];
              return values.length > 0 ? [[name, values]] : [];
            }),
          ),
        );
      }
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
      {says?.(now)}
      <RefusedInside.Provider value={inside}>
        <RefusalProvider value={refusal}>
          <FieldServicesProvider services={services}>
            <SchemaForm
              fields={fields}
              defaultValues={nested(initial)}
              submitLabel={submitLabel}
              successMessage={successMessage}
              cancel={cancel}
              saveBar={saveBar}
              // A form that is the page opens on what was wrong, as the design
              // draws it: the field names at the top, each one a link to its field.
              errorSummary={saveBar !== undefined}
              // Held still once the page is sent away, until it has gone.
              disabled={leaving}
              // Later, because the form says it while it is being drawn.
              onChange={follows ? (values) => queueMicrotask(() => setTyped(values)) : undefined}
              onSubmit={submit}
            />
          </FieldServicesProvider>
        </RefusalProvider>
      </RefusedInside.Provider>
    </div>
  );
}
