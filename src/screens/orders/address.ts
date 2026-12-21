import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBinding, FieldBindings } from "@/lib/pages/binding";
import type { PageField } from "@/lib/pages/schema";

import { text } from "./orders";

export type SentAddress = NonNullable<Body<"correctOrderAddress">["address"]>;

/** Every part the contract has of an address, for a placed order and for a draft. */
export const addressFields: readonly PageField[] = [
  { id: "first", kind: "text", label: "words.address.first", width: "half" },
  { id: "last", kind: "text", label: "words.address.last", width: "half" },
  { id: "phone", kind: "text", label: "words.address.phone", ltr: true, width: "half" },
  { id: "company", kind: "text", label: "words.address.company", width: "half" },
  { id: "street", kind: "text", label: "words.address.street", required: true },
  { id: "more", kind: "text", label: "words.address.more" },
  { id: "city", kind: "text", label: "words.address.city", required: true, width: "half" },
  { id: "province", kind: "text", label: "words.address.province", width: "half" },
  {
    id: "zip",
    kind: "text",
    label: "words.address.zip",
    required: true,
    ltr: true,
    width: "half",
  },
  {
    id: "country",
    kind: "text",
    label: "words.address.country",
    help: "words.address.country-help",
    required: true,
    ltr: true,
    width: "half",
  },
];

/** A refusal names a part of an address with the address before it. */
const part = (name: keyof SentAddress, rules: FieldBinding["rules"]): FieldBinding => ({
  name,
  rules,
  errors: [`address.${name}`],
});

export const addressBindings: FieldBindings = {
  first: part("firstName", { maxLength: 120 }),
  last: part("lastName", { maxLength: 120 }),
  phone: part("phone", { maxLength: 40 }),
  company: part("company", { maxLength: 200 }),
  street: part("address1", { maxLength: 250 }),
  more: part("address2", { maxLength: 250 }),
  city: part("city", { maxLength: 120 }),
  province: part("province", { maxLength: 120 }),
  zip: part("zip", { maxLength: 32 }),
  country: part("countryCode", { pattern: "^[A-Za-z]{2}$" }),
};

/** An address as it is sent: whole, with nothing in it that the contract has not. */
export const sentAddress = (from: FormValues): SentAddress => ({
  firstName: text(from.firstName) || null,
  lastName: text(from.lastName) || null,
  phone: text(from.phone) || null,
  company: text(from.company) || null,
  address1: text(from.address1),
  address2: text(from.address2) || null,
  city: text(from.city),
  province: text(from.province) || null,
  zip: text(from.zip),
  countryCode: text(from.countryCode).toUpperCase(),
});
