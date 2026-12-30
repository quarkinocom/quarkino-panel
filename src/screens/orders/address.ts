import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBinding, FieldBindings } from "@/lib/pages/binding";
import type { PageField } from "@/lib/pages/schema";
import { toLatinDigits } from "@/lib/format";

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
  {
    id: "second",
    kind: "text",
    label: "words.address.second",
    help: "words.address.second-help",
    ltr: true,
    width: "half",
  },
  {
    id: "latitude",
    kind: "text",
    label: "words.address.latitude",
    help: "words.address.latitude-help",
    ltr: true,
    width: "half",
  },
  {
    id: "longitude",
    kind: "text",
    label: "words.address.longitude",
    help: "words.address.longitude-help",
    ltr: true,
    width: "half",
  },
];

/** Up to 180 either way, in either digits. The server says which half is out of bounds. */
const DEGREES = "^[-+]?[0-9۰-۹]{1,3}([.٫][0-9۰-۹]{1,12})?$";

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
  second: part("secondPhone", { maxLength: 32 }),
  latitude: part("latitude", { pattern: DEGREES, patternMessage: "address.degrees" }),
  longitude: part("longitude", { pattern: DEGREES, patternMessage: "address.degrees" }),
};

/** Degrees as they are typed or read out of a number: nothing is no point. */
const degrees = (value: unknown): number | null => {
  const written = toLatinDigits(text(value)).replace("٫", ".");
  return written === "" ? null : Number(written);
};

/** What a form opens on: the point's two numbers are written, as they are typed. */
export const heldAddress = (address: Partial<SentAddress> | null | undefined): FormValues => ({
  ...address,
  latitude: address?.latitude?.toString() ?? "",
  longitude: address?.longitude?.toString() ?? "",
});

/** The place in the list of places, while the town it names is still the one written. */
const placeOf = (from: FormValues, before: Partial<SentAddress> | null | undefined) =>
  before?.divisionId &&
  (["city", "province", "countryCode"] as const).every(
    (name) => text(from[name]).toUpperCase() === text(before[name]).toUpperCase(),
  )
    ? before.divisionId
    : null;

/**
 * An address as it is sent: whole, because it replaces the whole. What the form
 * does not draw comes from the address as it was, or correcting a postcode
 * would rub it out.
 */
export const sentAddress = (
  from: FormValues,
  before: Partial<SentAddress> | null | undefined,
): SentAddress => ({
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
  divisionId: placeOf(from, before),
  secondPhone: text(from.secondPhone) || null,
  latitude: degrees(from.latitude),
  longitude: degrees(from.longitude),
});
