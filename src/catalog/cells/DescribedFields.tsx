import {
  sampleDescribedFields as DECLARED,
  sampleDescribedValues as STORED,
} from "@/catalog/fixtures";
import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { SchemaForm } from "@/components/ui/schema-form";
import { describedFields, describedValues, humanised } from "@/lib/pages/described-fields";
import { registerPageFields } from "@/lib/pages/fields";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function DescribedFieldsCell({ state, t }: RenderArgs) {
  registerBasicFields();
  registerComplexFields();
  registerPageFields();
  const filled = is(state, "filled", "invalid");
  // A stored value the shape no longer takes, which is said once the form is sent.
  const stored = is(state, "invalid") ? { ...STORED, region_code: "eu" } : STORED;
  const fields = describedFields(
    DECLARED,
    {
      label: ({ name }) => humanised(name),
      shape: () => t("described-shape"),
      kept: t("described-kept"),
    },
    filled ? { stored, holds: (name) => name === "access_key" } : {},
  );
  return (
    <SchemaForm
      fields={fields}
      defaultValues={filled ? describedValues(DECLARED, stored) : undefined}
      disabled={is(state, "disabled")}
      submitLabel={t("save")}
      successMessage={t("saved")}
      onSubmit={async () => {}}
      className="w-full"
    />
  );
}

export const describedFieldsCell: CatalogRenderer = (args) => <DescribedFieldsCell {...args} />;
