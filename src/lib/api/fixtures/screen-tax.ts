import {
  confirmCustomerVatId,
  getCustomerTaxProfile,
  setCustomerTaxProfile,
  createTaxClass,
  createTaxRate,
  createTaxZone,
  listTaxClasses,
  listTaxRates,
  listTaxZones,
  updateTaxClass,
  updateTaxRate,
  updateTaxZone,
  deleteTaxZone,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type TaxClass = Answer<"listTaxClasses">["classes"][number];
type Zone = Answer<"listTaxZones">["zones"][number];
type Rate = Answer<"listTaxRates">["rates"][number];
type Profile = Answer<"getCustomerTaxProfile">["profile"];

/** An invented customer's tax details: a business whose number is only well formed. */
const seedProfiles = (): Record<string, Profile> => ({
  usr_negar: {
    isBusiness: true,
    businessName: "Negar Design Studio",
    vatId: "DE••••4821",
    vatIdCountry: "DE",
    vatIdValid: true,
    vatIdConfirmed: false,
    vatIdValidationSource: "format",
    vatIdValidatedAt: "2026-12-19T09:00:00.000Z",
    vatIdConfirmationNote: null,
    vatIdRegisteredName: null,
    taxExempt: false,
    exemptionReference: null,
    exemptionValidUntil: null,
    exemptionNote: null,
  },
});

/** Invented classes, zones and rates: nothing here is a real tax. */
const seedClasses = (): TaxClass[] => [
  {
    id: "cls_standard",
    key: "standard",
    name: "Standard",
    kind: "STANDARD",
    isDefault: true,
    isActive: true,
    sortOrder: 0,
  },
  {
    id: "cls_reduced",
    key: "reduced",
    name: "Reduced",
    kind: "REDUCED",
    isDefault: false,
    isActive: true,
    sortOrder: 1,
  },
];

const seedZones = (): Zone[] => [
  {
    id: "zon_home",
    key: "home",
    name: "Home",
    countryCodes: ["IR"],
    priority: 0,
    isDefault: false,
  },
  {
    id: "zon_world",
    key: "world",
    name: "Rest of the world",
    countryCodes: [],
    priority: 0,
    isDefault: true,
  },
  {
    id: "zon_special",
    key: "special",
    name: "Special zone",
    countryCodes: [],
    postcodePrefixes: ["11", "12"],
    priority: 5,
    isDefault: true,
  },
  // Made and never used: no rate names it, so it can go.
  {
    id: "zon_free_port",
    key: "free_port",
    name: "Free port",
    countryCodes: ["IR"],
    postcodePrefixes: ["79"],
    priority: 10,
    isDefault: false,
  },
];

const seedRates = (): Rate[] => [
  {
    id: "rat_2026",
    name: "VAT 2026",
    taxClassKey: "standard",
    taxZoneKey: "home",
    components: [
      { key: "vat", label: "Value added tax", percent: 6, kind: "ADD_ON", compound: false },
      { key: "duty", label: "Duty", percent: 4, kind: "ADD_ON", compound: false },
    ],
    effectivePercent: 10,
    isActive: true,
    priority: 0,
    validFrom: "2026-03-21T00:00:00.000Z",
    validTo: "2027-01-01T00:00:00.000Z",
  },
  {
    id: "rat_reduced",
    name: "Reduced rate",
    taxClassKey: "reduced",
    taxZoneKey: "home",
    components: [{ key: "vat", percent: 5 }],
    effectivePercent: 5,
    isActive: true,
    priority: 0,
    validFrom: "2026-03-21T00:00:00.000Z",
    validTo: null,
  },
  {
    id: "rat_mistake",
    name: "Entered by mistake",
    taxClassKey: "reduced",
    taxZoneKey: "world",
    components: [{ key: "vat", percent: 7 }],
    effectivePercent: 7,
    isActive: false,
    priority: 0,
    validFrom: "2026-09-23T00:00:00.000Z",
    validTo: null,
  },
];

const sum = (parts: Rate["components"]) => parts.reduce((total, part) => total + part.percent, 0);
const FAR = "9999-01-01T00:00:00.000Z";
const NEAR = "0001-01-01T00:00:00.000Z";

export function taxAnswers(): FixtureAnswer[] {
  let classes = seedClasses();
  let zones = seedZones();
  let rates = seedRates();
  let made = 0;
  const profiles = seedProfiles();
  const nobody = () => refuse(404, "NOT_FOUND", "user.not_found", "There is no such user.");
  const missing = (what: string) =>
    refuse(404, "NOT_FOUND", `tax.${what}_not_found`, `There is no such ${what}.`);
  const exists = () => refuse(409, "CONFLICT", "tax.key_taken", "This key exists.");
  const receipt = (id: string, key: string, name: string) => ({ id, key, name });

  return [
    [
      getCustomerTaxProfile,
      ({ params }) => {
        if (!params.userId?.startsWith("usr_")) return nobody();
        return ok({
          profile: profiles[params.userId] ?? {
            isBusiness: false,
            vatId: null,
            vatIdConfirmed: false,
            taxExempt: false,
          },
        });
      },
    ],
    [
      setCustomerTaxProfile,
      ({ params, body }) => {
        const own = profiles[params.userId!] ?? {
          isBusiness: false,
          vatId: null,
          vatIdConfirmed: false,
          taxExempt: false,
        };
        const rest = { ...(body as Partial<Profile> & { revalidate?: boolean }) };
        delete rest.revalidate;
        // A number saved again is no longer confirmed.
        const next: Profile = { ...own, ...rest, ...(rest.vatId ? { vatIdConfirmed: false } : {}) };
        profiles[params.userId!] = next;
        return ok({ profile: next });
      },
    ],
    [
      confirmCustomerVatId,
      ({ params, body }) => {
        const own = profiles[params.userId!];
        if (!own?.vatId)
          return refuse(409, "CONFLICT", "tax.vat_id_missing", "There is no number to confirm.");
        const { valid, note } = body as { valid: boolean; note?: string | null };
        profiles[params.userId!] = {
          ...own,
          vatIdConfirmed: valid,
          vatIdValid: valid,
          vatIdValidationSource: "manual",
          vatIdConfirmationNote: note ?? null,
        };
        return ok({ profile: profiles[params.userId!] });
      },
    ],
    [listTaxClasses, (request) => paged("classes", classes, request)],
    [
      createTaxClass,
      (request) => {
        const body = request.body as Partial<TaxClass>;
        if (classes.some((one) => one.key === body.key)) return exists();
        made += 1;
        const one: TaxClass = {
          id: `cls_new_${made}`,
          key: String(body.key),
          name: String(body.name),
          kind: body.kind ?? "STANDARD",
          isDefault: body.isDefault === true,
          isActive: true,
          sortOrder: body.sortOrder ?? 0,
        };
        classes = [
          ...classes.map((old) => (one.isDefault ? { ...old, isDefault: false } : old)),
          one,
        ];
        return ok(receipt(one.id, one.key, one.name), 201);
      },
    ],
    [
      updateTaxClass,
      ({ params, body }) => {
        const found = classes.find((one) => one.id === params.id);
        if (!found) return missing("class");
        const next = { ...found, ...(body as Partial<TaxClass>) };
        classes = classes.map((one) =>
          one.id === found.id ? next : next.isDefault ? { ...one, isDefault: false } : one,
        );
        return ok(receipt(next.id, next.key, next.name));
      },
    ],
    [listTaxZones, (request) => paged("zones", zones, request)],
    [
      createTaxZone,
      (request) => {
        const body = request.body as Partial<Zone>;
        if (zones.some((one) => one.key === body.key)) return exists();
        made += 1;
        const zone: Zone = {
          id: `zon_new_${made}`,
          key: String(body.key),
          name: String(body.name),
          countryCodes: body.countryCodes ?? [],
          priority: body.priority ?? 0,
          isDefault: body.isDefault === true,
        };
        zones = [...zones, zone];
        return ok(receipt(zone.id, zone.key, zone.name), 201);
      },
    ],
    [
      updateTaxZone,
      ({ params, body }) => {
        const found = zones.find((one) => one.id === params.id);
        if (!found) return missing("zone");
        const next = { ...found, ...(body as Partial<Zone>) };
        zones = zones.map((one) => (one.id === found.id ? next : one));
        return ok(receipt(next.id, next.key, next.name));
      },
    ],
    [
      deleteTaxZone,
      ({ params }) => {
        const found = zones.find((one) => one.id === params.id);
        if (!found) return missing("zone");
        if (found.isDefault)
          return refuse(
            409,
            "CONFLICT",
            "tax.default_zone_required",
            "The default zone cannot be deleted.",
          );
        if (rates.some((rate) => rate.taxZoneKey === found.key))
          return refuse(409, "CONFLICT", "tax.still_referenced", "1 rate still names this zone.");
        zones = zones.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
    [
      listTaxRates,
      (request) => {
        const { classKey, zoneKey } = request.query;
        const kept = rates.filter(
          (rate) =>
            (!classKey || rate.taxClassKey === classKey) &&
            (!zoneKey || rate.taxZoneKey === zoneKey),
        );
        return paged("rates", kept, request);
      },
    ],
    [
      createTaxRate,
      (request) => {
        const body = request.body as Partial<Rate>;
        const from = body.validFrom ?? NEAR;
        const to = body.validTo ?? FAR;
        const overlaps = rates.some(
          (rate) =>
            rate.isActive !== false &&
            rate.taxClassKey === body.taxClassKey &&
            rate.taxZoneKey === body.taxZoneKey &&
            (rate.validFrom ?? NEAR) < to &&
            from < (rate.validTo ?? FAR),
        );
        if (overlaps)
          return refuse(409, "CONFLICT", "tax.rate_overlap", "It overlaps another rate.");
        made += 1;
        const rate: Rate = {
          id: `rat_new_${made}`,
          name: String(body.name),
          taxClassKey: String(body.taxClassKey),
          taxZoneKey: String(body.taxZoneKey),
          components: body.components ?? [],
          effectivePercent: sum(body.components ?? []),
          isActive: body.isActive !== false,
          priority: body.priority ?? 0,
          validFrom: body.validFrom ?? "2026-12-21T00:00:00.000Z",
          validTo: body.validTo ?? null,
        };
        rates = [...rates, rate];
        return ok(receipt(rate.id, rate.id, rate.name), 201);
      },
    ],
    [
      updateTaxRate,
      ({ params, body }) => {
        const found = rates.find((one) => one.id === params.id);
        if (!found) return missing("rate");
        const next: Rate = { ...found, ...(body as Partial<Rate>) };
        next.effectivePercent = sum(next.components);
        rates = rates.map((one) => (one.id === found.id ? next : one));
        return ok(receipt(next.id, next.id, next.name));
      },
    ],
  ];
}
