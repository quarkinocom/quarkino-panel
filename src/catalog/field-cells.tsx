"use client";

import * as React from "react";

import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { registerExtendedFields } from "@/components/fields/extended";
import { FieldServicesProvider, type FieldServices } from "@/components/fields/services";
import { FormField } from "@/components/ui/form-field";
import { getField } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";
import {
  sampleAssets,
  sampleComplexMetadata,
  sampleOverflowMetadata,
  sampleOverflowValues,
  sampleRichText,
  sampleTaxonomy,
  sampleTypeMetadata,
  sampleTypeValues,
  sampleUploadRefusal,
} from "@/catalog/fixtures";
import type { RenderArgs } from "@/catalog/render";

/**
 * One registered field type, in every state a form control has.
 *
 * Shared rather than hand-built per type, for the reason `component-catalog`
 * gives: an entry that builds its own grid covers whichever states its author
 * remembered. Twelve hand-built cells would have covered twelve different sets.
 */
export function FieldCell({ type, state, t }: RenderArgs & { type: string }) {
  registerBasicFields();
  registerComplexFields();
  registerExtendedFields();

  const entry = getField(type);
  const meta = sampleTypeMetadata[type] ?? sampleComplexMetadata[type] ?? {};

  const field = React.useMemo<FieldMetadata>(
    () => ({
      key: type.toLowerCase(),
      type,
      // A long label is half of what overflow tests: the control can wrap its
      // value perfectly and still be pushed sideways by the label above it.
      label: state === "overflow" ? t("long-label") : String(meta.label ?? type),
      help: state === "default" ? ((meta.help as string | undefined) ?? null) : null,
      required: state === "required" || state === "invalid",
      readOnly: state === "read-only",
      config: {
        ...((meta.config as Record<string, unknown> | undefined) ?? {}),
        // A chooser overflows on its option labels, not on its value.
        ...(state === "overflow" ? (sampleOverflowMetadata[type] ?? {}) : {}),
      },
    }),
    [type, meta.label, meta.help, meta.config, state, t],
  );

  // `read-only` carries a value too. For most types that is a nicety; for
  // RICHTEXT it is the *rendering* case — the one `security-review` is
  // actually about — and an empty one would show nothing of the sanitiser.
  const [value, setValue] = React.useState<unknown>(() => {
    if (state === "overflow") {
      return sampleOverflowValues[type] ?? overflowValue(type) ?? sampleTypeValues[type];
    }
    return state === "filled" || state === "invalid" || state === "read-only"
      ? (sampleTypeValues[type] ?? complexValue(type))
      : entry?.empty?.(field);
  });

  if (!entry?.control) return null;
  const Control = entry.control as React.ComponentType<{
    field: FieldMetadata;
    value: unknown;
    onChange: (next: unknown) => void;
    onBlur: () => void;
    path: string;
    disabled?: boolean;
  }>;

  return (
    <FieldServicesProvider services={CATALOG_SERVICES}>
      <FormField
        label={field.label}
        description={field.help ?? undefined}
        // A real message rather than a red border alone: `FormField` is what
        // makes the two arrive together.
        error={state === "invalid" ? t("field-error") : undefined}
        required={field.required}
        disabled={state === "disabled"}
        // The two are separate here as they now are in `SchemaForm` — which is
        // where they were not, and where every read-only field arrived
        // disabled. This cell was the one place that had it right, which is why
        // no gate could see the renderer was wrong.
        readOnly={field.readOnly}
        className="w-full"
      >
        <Control
          field={field}
          value={value}
          path={field.key}
          disabled={state === "disabled"}
          onChange={setValue}
          onBlur={() => {}}
        />
      </FormField>
    </FieldServicesProvider>
  );
}

/**
 * The overflow value for the types whose value is a subsystem.
 *
 * Each of these overflows by *count* rather than by length — a gallery with
 * more assets than the strip can show, a taxonomy with more terms than the
 * chips fit — which is why a long string would have proved nothing here.
 */
function overflowValue(type: string): unknown {
  switch (type) {
    case "RICHTEXT":
      return `${sampleRichText}${sampleRichText}${sampleRichText}`;
    case "GALLERY":
    case "ALBUM":
      return sampleAssets;
    case "IMAGE":
    case "VIDEO":
    case "FILE":
      return sampleAssets[0];
    case "REFERENCE":
      return "rec_0002";
    case "TAXONOMY":
      // Every leaf selected: the chip strip overflows on count, which is the
      // only way a taxonomy is ever too big.
      return sampleTaxonomy.flatMap((group) => (group.children ?? [group]).map((term) => term.id));
    default:
      return undefined;
  }
}

/** A filled value for the types whose value is a subsystem rather than a string. */
function complexValue(type: string): unknown {
  switch (type) {
    case "RICHTEXT":
      return sampleRichText;
    case "IMAGE":
    case "VIDEO":
    case "FILE":
      return sampleAssets[0];
    case "GALLERY":
    case "ALBUM":
      return sampleAssets;
    case "REFERENCE":
      return "rec_0002";
    case "TAXONOMY":
      return ["t1a", "t3"];
    default:
      return undefined;
  }
}

/**
 * The three services the complex types need, stubbed.
 *
 * A real caller wires these to its own endpoints — the base names none. The
 * upload stub reports progress in steps so the per-file progress and the
 * partial-failure path are both visible: a file whose name contains `fail` is
 * refused by the "server", because the happy path is the one a media field is
 * never wrong about.
 */
const CATALOG_SERVICES: FieldServices = {
  upload: async (file, { onProgress }) => {
    for (const step of [0.25, 0.6, 1]) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      onProgress?.(step);
    }
    if (file.name.includes("fail")) throw { message: sampleUploadRefusal };
    return {
      id: `asset_${file.name}`,
      kind: file.type.startsWith("image/")
        ? "IMAGE"
        : file.type.startsWith("video/")
          ? "VIDEO"
          : "RAW",
      mimeType: file.type,
      sizeBytes: file.size,
      originalName: file.name,
      url: "/images/grid-image/image-01.png",
    };
  },
  search: async ({ query, limit }) =>
    Array.from({ length: Math.min(limit, 6) }, (_, index) => ({
      value: `rec_${String(index + 1).padStart(4, "0")}`,
      label: `Record ${index + 1}${query ? ` · ${query}` : ""}`,
    })),
  taxonomy: async () => sampleTaxonomy,
};
