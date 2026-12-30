import type { Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings } from "@/lib/pages/binding";

export type Exporter = Row<"listExporters", "exporters">;

export const chosen = (values: FormValues): string[] =>
  Array.isArray(values.personal) ? values.personal.map(String) : [];

/** What the file is asked with. Its personal columns are the exporter's own, and need a reason. */
export const exportFields = ({ columns = [], mayIncludePersonal }: Exporter): FieldBindings => ({
  fmt: { name: "format", values: { csv: "csv", xlsx: "xlsx" } },
  ...(mayIncludePersonal
    ? ({
        personal: {
          name: "personal",
          options: () =>
            columns.flatMap(({ key, label, personal }) =>
              personal && key ? [{ value: key, label: label ?? key }] : [],
            ),
        },
        reason: {
          name: "reason",
          required: true,
          rules: { minLength: 3, maxLength: 500 },
          when: (values) => chosen(values).length > 0,
        },
      } satisfies FieldBindings)
    : {}),
});

/** Every plain column, and the personal ones that were chosen. */
export const columnsFor = ({ columns = [] }: Exporter, personal: readonly string[]): string[] =>
  columns.flatMap((one) =>
    one.key && (!one.personal || personal.includes(one.key)) ? [one.key] : [],
  );
