import type { Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings } from "@/lib/pages/binding";

export type Exporter = Row<"listExporters", "exporters">;

const picked = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
export const chosen = ({ personal }: FormValues): string[] => picked(personal);

const columnsOf = ({ columns = [] }: Exporter, isPersonal: boolean) =>
  columns.flatMap(({ key, label, personal }) =>
    key && Boolean(personal) === isPersonal ? [{ value: key, label: label ?? key }] : [],
  );

/** Every plain column the server lists, which is what a file starts with. */
export const plainColumns = (exporter: Exporter): string[] =>
  columnsOf(exporter, false).map(({ value }) => value);

/** What the file is asked with. Its personal columns are the exporter's own, and need a reason. */
export const exportFields = (exporter: Exporter): FieldBindings => ({
  fmt: { name: "format", values: { csv: "csv", xlsx: "xlsx" } },
  cols: { name: "columns", options: () => columnsOf(exporter, false) },
  personal: {
    name: "personal",
    options: () => columnsOf(exporter, true),
    when: () => exporter.mayIncludePersonal === true,
  },
  reason: {
    name: "reason",
    required: true,
    rules: { minLength: 3, maxLength: 500 },
    when: (values) => exporter.mayIncludePersonal === true && chosen(values).length > 0,
  },
});

/** The columns the file is asked for, in the server's order. */
export const columnsFor = (exporter: Exporter, values: FormValues): string[] => {
  const asked = new Set([
    ...(Array.isArray(values.columns) ? picked(values.columns) : plainColumns(exporter)),
    ...(exporter.mayIncludePersonal ? chosen(values) : []),
  ]);
  return (exporter.columns ?? []).flatMap(({ key }) => (key && asked.has(key) ? [key] : []));
};
