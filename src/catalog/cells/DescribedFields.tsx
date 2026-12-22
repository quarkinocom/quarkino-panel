import { registerBasicFields, registerComplexFields } from "@/components/fields";
import { SchemaForm } from "@/components/ui/schema-form";
import {
  describedFields,
  describedValues,
  humanised,
  type DescribedField,
} from "@/lib/pages/described-fields";
import { registerPageFields } from "@/lib/pages/fields";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/** What a server might declare of a connection's settings. Names only: no words come with them. */
const DECLARED: DescribedField[] = [
  { name: "endpoint", kind: "text", type: "string", required: true },
  { name: "port", kind: "number", type: "number", required: true, min: 1, max: 65535 },
  { name: "accessKey", kind: "secret", type: "string", required: true, secret: true },
  {
    name: "regionCode",
    kind: "text",
    type: "string",
    pattern: "^[A-Z]{2}$",
    patternMessageKey: "sample.region_code",
  },
  { name: "tier", kind: "select", type: "string", options: ["basic", "priority"] },
  { name: "sandbox", kind: "boolean", type: "boolean" },
  { name: "callbackUrl", kind: "text", type: "string", systemOwned: true },
];

const STORED = { endpoint: "api.example.test", port: 443, regionCode: "EU", tier: "basic" };

function DescribedFieldsCell({ state, t }: RenderArgs) {
  registerBasicFields();
  registerComplexFields();
  registerPageFields();
  const filled = is(state, "filled", "invalid");
  // A stored value the shape no longer takes, which is said once the form is sent.
  const stored = is(state, "invalid") ? { ...STORED, regionCode: "eu" } : STORED;
  const fields = describedFields(
    DECLARED,
    {
      label: ({ name }) => humanised(name),
      shape: () => t("described-shape"),
      kept: t("described-kept"),
    },
    filled ? { stored, holds: (name) => name === "accessKey" } : {},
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
