import * as React from "react";
import { sampleReferences } from "@/catalog/fixtures";
import { FormField } from "@/components/ui/form-field";
import { ReferencePicker } from "@/components/ui/reference-picker";
import { asField, is, type CatalogRenderer, type RenderArgs } from "../cell-kit";
import { matches } from "@/lib/search/normalise";

/** The record the filled states have chosen, and so the one `overflow` lengthens. */
const CHOSEN = "p1";

function ReferencePickerCell({ state, t }: RenderArgs) {
  // A chosen record whose display name leaves the trigger no room. The label
  // comes from the *server* here, so this is not a hypothetical width.
  const known = is(state, "overflow")
    ? sampleReferences.map((record) =>
        record.value === CHOSEN ? { ...record, label: t("long-record") } : record,
      )
    : sampleReferences;

  const [value, setValue] = React.useState<string | null>(
    is(state, "filled", "overflow", "read-only") ? CHOSEN : null,
  );

  return (
    // It renders through Combobox, which reads the association FormField sets
    // up — so wrapping it is what makes an error announce rather than colour.
    <FormField label={t("region")} {...asField(state, t)} className="max-w-sm">
      <ReferencePicker
        fetcher={async ({ query }) =>
          is(state, "empty") ? [] : known.filter((record) => matches(record.label, query))
        }
        selected={known}
        value={value}
        disabled={is(state, "disabled")}
        onValueChange={setValue}
        className="w-full"
      />
    </FormField>
  );
}

export const referencePickerCell: CatalogRenderer = (args) => <ReferencePickerCell {...args} />;
