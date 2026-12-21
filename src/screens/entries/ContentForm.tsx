"use client";
import * as React from "react";

import { FieldServicesProvider } from "@/components/fields/services";
import { SchemaForm, type SchemaFormProps } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError } from "@/lib/api/app-error";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import { registerPageFields } from "@/lib/pages/fields";

import { controlOf, dataOf, heldIn, placed, visibleIn, type TypeField } from "./content";
import { useContentServices } from "./useContentServices";
import { useKnown } from "./useKnown";

registerPageFields();

const NO_DATA = {};

export interface ContentFormProps extends Pick<
  SchemaFormProps,
  "submitLabel" | "successMessage" | "cancel" | "saveBar"
> {
  /** The fields of the type. */
  fields: readonly TypeField[];
  /** What is stored in them. */
  data?: Readonly<Record<string, unknown>>;
  /** What the group of them is called. */
  legend: string;
  before?: readonly FieldMetadata[];
  after?: readonly FieldMetadata[];
  /** The values of the fields around them. */
  values?: FormValues;
  /** Where a refusal belongs that names no field, by its key. */
  refusals?: Readonly<Record<string, string>>;
  /** `data` is `undefined` where nothing in it was changed. */
  onSubmit: (values: FormValues, data: Record<string, unknown> | undefined) => Promise<void>;
}

/** The fields of a content type, between the ones every record of its kind has. */
export function ContentForm({
  fields,
  data = NO_DATA,
  legend,
  before = [],
  after = [],
  values = {},
  refusals = {},
  onSubmit,
  ...form
}: ContentFormProps) {
  const services = useContentServices();
  const read = useKnown(fields, data);
  // As it was when the form opened. A file sent meanwhile reads the page again,
  // and what the form compares with must not change under it.
  const [known, setKnown] = React.useState(read);
  if (read && !known) setKnown(read);
  const [typed, setTyped] = React.useState<FormValues | null>(null);
  if (!known) return <SkeletonText lines={6} />;

  const held = heldIn(fields, data, known);
  const shown = visibleIn(fields, (typed?.data as FormValues | undefined) ?? held);
  const controls = shown.map((field) => controlOf(field, known));

  return (
    <FieldServicesProvider services={services}>
      <SchemaForm
        {...form}
        fields={[
          ...before,
          ...(controls.length > 0
            ? [{ key: "data", type: "GROUP", label: legend, required: false, fields: controls }]
            : []),
          ...after,
        ]}
        defaultValues={{ ...values, data: held }}
        // Later, because the form says it while it is being drawn.
        onChange={(next) => queueMicrotask(() => setTyped(next))}
        onSubmit={async (sent) => {
          const own = { ...held, ...(sent.data as FormValues | undefined) };
          try {
            await onSubmit(sent, dataOf(fields, own, data, known));
          } catch (error) {
            if (!isAppError(error)) throw error;
            const at = error.key ? refusals[error.key] : undefined;
            if (at) throw { ...error, fields: { [at]: error.message } };
            throw error.fields ? { ...error, fields: placed(error.fields, fields) } : error;
          }
        }}
      />
    </FieldServicesProvider>
  );
}
