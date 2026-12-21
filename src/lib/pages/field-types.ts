import type { FieldKind } from "./schema.ts";

/** Which registered control each kind of field in a config is drawn with. */
export const FIELD_TYPES: Record<FieldKind, string> = {
  text: "TEXT",
  email: "EMAIL",
  password: "PAGE_PASSWORD",
  number: "NUMBER",
  textarea: "TEXTAREA",
  select: "SELECT",
  multiselect: "MULTISELECT",
  radio: "RADIO",
  checks: "MULTISELECT",
  toggle: "BOOLEAN",
  date: "DATE",
  datetime: "PAGE_DATETIME",
  readonly: "TEXT",
  tags: "PAGE_TAGS",
  range: "RANGE",
  keyvalue: "KEYVALUE",
  slug: "SLUG",
  translations: "TRANSLATIONS",
  color: "COLOR",
  richtext: "RICHTEXT",
  code: "PAGE_CODE",
  money: "PAGE_MONEY",
  repeater: "PAGE_ROWS",
};
