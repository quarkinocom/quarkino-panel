import type { Answer, Row } from "@/lib/api/shapes";

export type Form = NonNullable<Answer<"getForm">["form"]>;
export type Listed = Row<"listForms", "forms">;
export type Question = NonNullable<Form["fields"]>[number];
export type Bank = Row<"listFormFields", "fields">;
export type BankField = NonNullable<Answer<"getFormField">["field"]>;

/** The leads list, filtered to this form by the key its filter asks with. */
export const leadsHref = (slug: string) =>
  `/engagement/submissions?${new URLSearchParams({ "f.formSlug": slug })}`;

export const TYPES = [
  "TEXT",
  "TEXTAREA",
  "EMAIL",
  "PHONE",
  "NUMBER",
  "SELECT",
  "MULTISELECT",
  "CHECKBOX",
  "RADIO",
  "DATE",
  "FILE",
] as const;
export type FieldType = (typeof TYPES)[number];

/** The types that are answered from a list of options. */
export const CHOICE_TYPES: readonly string[] = ["SELECT", "MULTISELECT", "RADIO"];

export const ordered = (questions: readonly Question[] = []) =>
  [...questions].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
