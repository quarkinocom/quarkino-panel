import * as React from "react";
import { registerDemoFields } from "@/catalog/field-extension";
import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { registerExtendedFields } from "@/components/fields/extended";
import { sampleFieldErrors, sampleFieldMetadata, sampleFieldValues } from "@/catalog/fixtures";
import { SchemaForm } from "@/components/ui/schema-form";
import type { FieldMetadata } from "@/lib/forms/types";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `SchemaForm` in the catalogue, rendered from metadata and from types the
 * base does not ship.
 *
 * The demo types come from `field-extension.tsx`, which registers them from
 * outside `src/lib/forms/` — so this cell also demonstrates that a fork adds a
 * type and no base file changes. The base's own types are registered here too,
 * as every host of a form does: the shell does not.
 */
function SchemaFormCell({ state, t }: RenderArgs) {
  registerBasicFields();
  registerComplexFields();
  registerExtendedFields();
  registerDemoFields();

  const fields = React.useMemo<FieldMetadata[]>(
    () =>
      (is(state, "minimal")
        ? sampleFieldMetadata.slice(0, 2)
        : sampleFieldMetadata) as unknown as FieldMetadata[],
    [state],
  );

  return (
    <SchemaForm
      fields={fields}
      defaultValues={is(state, "filled") ? sampleFieldValues : undefined}
      disabled={is(state, "disabled")}
      submitLabel={t("save")}
      successMessage={t("saved")}
      onSubmit={async () => {
        // The invalid state shows what a *server* rejection looks like: the
        // adapter has already flattened it to the dotted paths the client
        // rules use, so one renderer puts both under the same input.
        if (is(state, "invalid")) {
          throw {
            code: "VALIDATION_FAILED",
            message: t("field-error"),
            status: 422,
            fields: sampleFieldErrors,
          };
        }
      }}
      className="w-full"
    />
  );
}

export const schemaFormCell: CatalogRenderer = (args) => <SchemaFormCell {...args} />;
