import { getProfileField } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";

export type Field = Row<"listProfileFields", "fields">;

export const idOf = ({ id = "" }: Field) => id;
export const nameOf = ({ label, key }: Field) => label ?? key ?? "";
/** Unsaid is active. */
export const active = ({ isActive }: Field) => isActive !== false;

export const thisField: RecordSource<Field> = {
  operation: getProfileField,
  pick: (answer: Answer<"getProfileField">) => answer.field,
};
