import {
  listContentTypes,
  listPeople,
  listTaxClasses,
  listUsers,
  resolveTax,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { regionName } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type { Chip, FieldBinding, FieldBindings, Reading } from "@/lib/pages/binding";

import { userOption } from "../users/pick";
import { percent } from "./percent";
import { className, zoneName } from "./rates";

export type Resolved = Answer<"resolveTax">;
type TaxClass = Row<"listTaxClasses", "classes">;
type ContentType = Row<"listContentTypes", "contentTypes">;
type Person = Row<"listPeople", "people">;

const SUPPLIES = ["PHYSICAL", "DIGITAL", "SERVICE", "SERVICE_IN_PERSON"] as const;

/** The customers of the organisation acted in, where the accounts are the instance's own. */
const personOf: FieldBinding = {
  name: "userId",
  choices: {
    operation: listPeople,
    search: { first: { operation: listPeople } },
    choice: (person: Person) => {
      const name = [person.firstName, person.lastName].filter(Boolean).join(" ");
      return {
        value: person.id,
        label: [name, person.email].filter(Boolean).join(" · ") || person.id,
      };
    },
  },
};
const userOf: FieldBinding = {
  name: "userId",
  choices: {
    operation: listUsers,
    search: { first: { operation: listUsers } },
    choice: (user: Row<"listUsers", "users">) => userOption(user),
  },
};

export const checkFields = (ownPeople: boolean): FieldBindings => ({
  country: {
    name: "country",
    rules: { maxLength: 2, pattern: "^[A-Za-z]{2}$", patternMessage: "country-code" },
  },
  region: { name: "region" },
  post: { name: "postcode" },
  class: {
    name: "classKey",
    choices: {
      operation: listTaxClasses,
      pick: (answer: Answer<"listTaxClasses">) => answer.classes,
      choice: (one: TaxClass, _page, _about, reading) => ({
        value: one.key,
        label: className(one.key, one.name, reading),
      }),
    },
  },
  type: {
    name: "typeKey",
    choices: {
      operation: listContentTypes,
      choice: ({ key, name }: ContentType) => (key ? { value: key, label: name || key } : null),
    },
  },
  kind: {
    name: "supplyKind",
    options: ({ words }) => SUPPLIES.map((one) => ({ value: one, label: words(`supply.${one}`) })),
  },
  at: { name: "at" },
  user: ownPeople ? personOf : userOf,
});

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Only what was filled in: the server has its own answer for the rest. */
export const checkRequest = (values: FormValues) => {
  const asked = Object.entries(values).flatMap(([name, value]) => {
    const own = text(value);
    return own ? [[name, name === "country" ? own.toUpperCase() : own]] : [];
  });
  return {
    method: resolveTax.method,
    path: resolveTax.path,
    query: Object.fromEntries(asked) as Record<string, string>,
  };
};

const TREATMENTS = ["standard", "reverse_charge", "export", "exempt_customer", "domestic"] as const;

export const treatmentChip = ({ treatment }: Resolved, { words }: Reading): Chip => ({
  label: TREATMENTS.includes(treatment.kind)
    ? words(`treatment.${treatment.kind}`)
    : treatment.kind,
  tone: treatment.zeroRated ? "info" : "neutral",
});

/** The rate of the place, whether or not the treatment takes it off. */
export const rateOf = ({ rate, zoneKey }: Resolved, reading: Reading) => {
  if (!rate?.components) return null;
  const parts = rate.components
    .map(({ key, label, percent: share }) => `${label || key} ${percent(share, reading.locale)}`)
    .join(" + ");
  const where = zoneKey ? zoneName(zoneKey, undefined, reading) : null;
  return [rate.name, where, parts].filter(Boolean).join(" · ");
};

export const placeOf = ({ place }: Resolved, { locale }: Reading) =>
  [
    place.countryCode && regionName(place.countryCode, null, { locale }),
    place.regionCode,
    place.postcode,
  ]
    .filter(Boolean)
    .join(" · ") || null;

export const evidenceOf = ({ evidence }: Resolved, { words }: Reading) =>
  evidence
    ? words(evidence.satisfied ? "evidence-enough" : "evidence-short", {
        agreeing: evidence.agreeing,
        total: evidence.items.length,
      })
    : null;

export const pricesOf = ({ behavior }: Resolved, { words }: Reading) =>
  words(`behavior.${behavior}`);

export const buyerOf = ({ buyer }: Resolved, { words }: Reading) => {
  if (!buyer) return null;
  if (!buyer.isBusiness) return words("buyer-person");
  return words(
    buyer.vatIdValid && !buyer.vatIdUnverified ? "buyer-business-confirmed" : "buyer-business",
  );
};
