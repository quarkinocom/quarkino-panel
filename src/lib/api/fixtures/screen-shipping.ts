import {
  addShippingMethodSlot,
  createGiftPackagingOption,
  createShippingCarrier,
  createShippingMethod,
  createShippingRate,
  createShippingZone,
  deleteGiftPackagingOption,
  deleteShippingCarrier,
  deleteShippingMethod,
  deleteShippingMethodWindow,
  deleteShippingRate,
  deleteShippingSlot,
  deleteShippingZone,
  getGiftPackagingOption,
  getShippingCarrier,
  getShippingDescriptors,
  getShippingMethod,
  getShippingMethodAvailability,
  getShippingMethodWindow,
  getShippingZone,
  listCountries,
  listCountryProvinces,
  listGiftPackagingOptions,
  listShippingCarriers,
  listShippingMethods,
  listShippingMethodSlots,
  listShippingRates,
  listShippingZones,
  setShippingMethodWindow,
  updateGiftPackagingOption,
  updateShippingCarrier,
  updateShippingMethod,
  updateShippingRate,
  updateShippingSlot,
  updateShippingZone,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import type { RawResponse } from "../transport.ts";
import { ok, paged, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";

type Method = Row<"listShippingMethods", "methods">;
type Zone = Row<"listShippingZones", "zones">;
type Rate = Row<"listShippingRates", "rates">;
type Carrier = Row<"listShippingCarriers", "carriers">;
type Slot = Row<"listShippingMethodSlots", "slots">;
type Gift = Answer<"listGiftPackagingOptions">["options"][number];
type Window = NonNullable<Answer<"getShippingMethodWindow">["window"]>;

const method = (
  id: string,
  title: string,
  sortOrder: number,
  own: Partial<Method> = {},
): Method => ({
  id,
  key: id.replace("mth_", ""),
  title,
  sortOrder,
  courier: null,
  deliveryType: "HOME_DELIVERY",
  description: null,
  enabled: true,
  requiresAddress: true,
  requiresPickupLocation: false,
  requiresSlot: false,
  producesShipment: true,
  chargesRate: true,
  rules: [],
  taxClassKey: null,
  taxClassResolved: true,
  formId: null,
  formResolved: true,
  mediaAssetId: null,
  mediaAssetResolved: true,
  maxOffers: null,
  ...own,
});

const seedMethods = (): Method[] => [
  method("mth_courier", "Store courier", 0, {
    courier: "City couriers",
    requiresSlot: true,
    taxClassKey: "standard",
    rules: [
      { type: "destination", config: { countries: ["IR"], regions: ["IR-23"] } },
      { type: "flat", config: { amountMinor: 1250, currency: "EUR" } },
    ],
  }),
  method("mth_post", "Standard post", 10, {
    rules: [
      {
        type: "tiered_by_weight",
        config: { tiers: [{ upToGrams: 2000, amountMinor: 70_000 }, { amountMinor: 120_000 }] },
      },
    ],
  }),
  method("mth_pickup", "Pickup at the shop", 20, {
    deliveryType: "PRIVATE_PICKUP",
    requiresAddress: false,
    requiresPickupLocation: true,
    producesShipment: false,
    chargesRate: false,
  }),
  method("mth_digital", "Digital gift card", 30, {
    deliveryType: "DIGITAL",
    enabled: false,
    requiresAddress: false,
    producesShipment: false,
    chargesRate: false,
    taxClassKey: "gone",
    taxClassResolved: false,
  }),
];

/** The instance's active currencies, which a wrapping is priced in. */
const CURRENCIES = ["IRT", "USD", "EUR"];
const gift = (id: string, name: string, position: number, own: Partial<Gift> = {}): Gift => {
  const prices = own.prices ?? [];
  return {
    id,
    key: id.replace("gft_", ""),
    name,
    nameKey: null,
    imageAssetId: null,
    position,
    isActive: true,
    createdAt: "2026-10-01T08:00:00.000Z",
    updatedAt: "2026-10-01T08:00:00.000Z",
    ...own,
    prices,
    missingCurrencies: CURRENCIES.filter(
      (code) => !prices.some(({ currencyCode }) => currencyCode === code),
    ),
  };
};
const seedGifts = (): Gift[] => [
  gift("gft_yalda", "Yalda box", 0, {
    prices: [
      { currencyCode: "IRT", amountMinor: 85_000 },
      { currencyCode: "EUR", amountMinor: 250 },
    ],
  }),
  gift("gft_plain", "Plain paper", 10, {
    isActive: false,
    prices: [{ currencyCode: "IRT", amountMinor: 0 }],
  }),
];

/** What a method costs somewhere, and why nobody is offered it, as the server works both out. */
const standing = (one: Method, rates: readonly Rate[], zones: readonly Zone[]): Method => {
  const own = rates.filter(({ methodId }) => methodId === one.id);
  const lowest = new Map<string, number>();
  for (const { amountMinor, currencyCode } of own)
    lowest.set(currencyCode, Math.min(amountMinor, lowest.get(currencyCode) ?? Infinity));
  const ruled = (one.rules ?? []).some(({ type }) =>
    DESCRIPTORS.ruleTypes.some((known) => known.type === type && known.kind === "rate"),
  );
  const why = !one.enabled
    ? "disabled"
    : one.chargesRate === false || ruled
      ? null
      : zones.length === 0
        ? "no_zone"
        : own.length === 0
          ? "no_price"
          : null;
  return {
    ...one,
    pricedBy: one.chargesRate === false ? null : ruled ? "rules" : own.length > 0 ? "rates" : null,
    priceFrom: [...lowest].map(([currencyCode, amountMinor]) => ({ currencyCode, amountMinor })),
    rateCount: own.length,
    zoneCount: new Set(own.map(({ zoneId }) => zoneId)).size,
    offerable: why === null,
    notOfferedReason: why,
  };
};

/** The fee after each rule. The samples need no more than a flat fee and the rest unpriced. */
const preview = ({ rules = [] }: Method): Answer<"getShippingMethod">["rulesPreview"] => {
  let rated = false;
  return {
    sample: { quantity: 1, weightGrams: 1000, subtotalMinor: 100 },
    rules: rules.map(({ config, type }, index) => {
      const known = DESCRIPTORS.ruleTypes.find((one) => one.type === type);
      if (known?.kind !== "rate")
        return {
          index,
          type,
          kind: known?.kind ?? "unknown",
          feeAfterMinor: null,
          replacesRunningFee: false,
        };
      const {
        amountMinor,
        currency: own,
        tiers: bands,
      } = (config ?? {}) as {
        amountMinor?: number;
        currency?: string;
        tiers?: { amountMinor: number }[];
      };
      const after = rated;
      rated = true;
      return {
        index,
        type,
        kind: "rate" as const,
        feeAfterMinor: own ? null : (amountMinor ?? bands?.[0]?.amountMinor ?? null),
        replacesRunningFee: after,
      };
    }),
  };
};

const zone = (id: string, name: string, sortOrder: number, own: Partial<Zone>): Zone => ({
  id,
  key: id.replace(/^zon_/, ""),
  name,
  sortOrder,
  countryCodes: [],
  regionCodes: [],
  divisionIds: [],
  postcodePatterns: [],
  matchesUnion: false,
  matchable: true,
  ...own,
});

const seedZones = (): Zone[] => [
  zone("zon_tehran", "Tehran", 0, { divisionIds: ["div_1"], postcodePatterns: ["1*"] }),
  zone("zon_country", "Whole country", 20, { countryCodes: ["IR"] }),
  zone("zon_islands", "Islands", 5, { matchable: false }),
];

const rate = (
  id: string,
  methodId: string,
  zoneId: string,
  amountMinor: number,
  currencyCode = "IRT",
): Rate => ({
  id,
  methodId,
  zoneId,
  amountMinor,
  currencyCode,
  currencyQuotable: currencyCode === "IRT",
});

const seedRates = (): Rate[] => [
  rate("rat_1", "mth_courier", "zon_tehran", 45_000),
  rate("rat_2", "mth_courier", "zon_country", 90_000),
  rate("rat_3", "mth_post", "zon_islands", 1290, "EUR"),
];

const carrier = (id: string, name: string, own: Partial<Carrier> = {}): Carrier => ({
  id,
  key: id.replace("car_", ""),
  name,
  providerKey: "manual",
  enabled: true,
  sortOrder: 0,
  settings: {},
  credentialFields: [],
  ...own,
});

const seedCarriers = (): Carrier[] => [
  carrier("car_sample", "Sample carrier", {
    settings: { region: "north", sandbox: true },
    credentialFields: ["apiKey"],
  }),
  carrier("car_second", "Second carrier", { enabled: false, sortOrder: 1 }),
  carrier("car_parcel", "Parcel lockers", {
    providerKey: "parcel_example",
    sortOrder: 2,
    settings: { serviceLevel: "express", maxParcels: 3 },
  }),
  // Its region was set before the provider declared its settings.
  carrier("car_lockers_old", "Old lockers", {
    providerKey: "parcel_example",
    sortOrder: 3,
    settings: { serviceLevel: "standard", region: "north" },
  }),
];

/** What a field of a rule type is described with, as the server answers it. */
type RuleField = Answer<"getShippingDescriptors">["ruleTypes"][number]["fields"] extends
  readonly (infer F)[] | null
  ? F
  : never;
const ruleField = (
  type: string,
  key: string,
  label: string,
  own: Partial<RuleField> = {},
): RuleField => ({
  key,
  labelKey: `shipping.rule_field.${type}.${key}`,
  label,
  type: "integer",
  required: false,
  unit: null,
  currency: null,
  currencyKey: null,
  bound: null,
  source: null,
  suggested: null,
  list: null,
  options: null,
  minimum: null,
  maximum: null,
  fields: null,
  ...own,
});
const minor = { unit: "minor", currency: "order", currencyKey: "currency" } as const;
const grams = { unit: "grams" } as const;

type RuleType = Answer<"getShippingDescriptors">["ruleTypes"][number];
const described = (
  kind: RuleType["kind"],
  type: string,
  label: string,
  fields: RuleField[],
  atLeastOneOf: string[] = [],
): RuleType => ({
  type,
  kind,
  labelKey: `shipping.rule_type.${type}`,
  label,
  atLeastOneOf,
  fields,
});
const gate = (type: string, label: string, fields: RuleField[], oneOf?: string[]) =>
  described("gate", type, label, fields, oneOf);
const rateRule = (type: string, label: string, fields: RuleField[]) =>
  described("rate", type, label, fields);
const fee = (type: string) => ruleField(type, "amountMinor", "Fee", { ...minor, required: true });
/** A rate's own currency: absent, its amounts are in the order's. */
const currency = (type: string) =>
  ruleField(type, "currency", "Currency", { type: "string", source: "currencies" });
/** The bands of a tiered rate, each up to its bound, with its fee. */
const tiers = (type: string, bound: RuleField): RuleField =>
  ruleField(type, "tiers", "Tiers", {
    type: "list",
    required: true,
    fields: [
      bound,
      ...(bound.currencyKey
        ? [ruleField(type, "tiers.upToCurrency", "Currency of the bound", { type: "string" })]
        : []),
      ruleField(type, "tiers.amountMinor", "Fee", { ...minor, required: true }),
      ruleField(type, "tiers.currency", "Currency", { type: "string" }),
    ].map((one) => ({ ...one, key: one.key.replace("tiers.", ""), fields: null })),
  });

/** What the server's registries hold, as `GET /admin/shipping/descriptors` answers. */
export const DESCRIPTORS: Answer<"getShippingDescriptors"> = {
  lists: {
    productKinds: [
      { value: "PHYSICAL", label: "Physical goods" },
      { value: "DIGITAL", label: "Digital download" },
      { value: "SERVICE", label: "Service" },
      // A module's own kind.
      { value: "EVENT_TICKET", label: "Event ticket" },
    ],
    timeZones: ["UTC", "Asia/Dubai", "Asia/Tehran", "Europe/Berlin"],
  },
  ruleTypes: [
    gate(
      "destination",
      "Destination",
      [
        ruleField("destination", "countries", "Countries", { type: "string_list" }),
        ruleField("destination", "regions", "Regions", { type: "string_list" }),
      ],
      ["countries", "regions"],
    ),
    gate(
      "weight_range",
      "Weight range",
      [
        ruleField("weight_range", "minGrams", "Minimum weight", grams),
        ruleField("weight_range", "maxGrams", "Maximum weight", grams),
      ],
      ["minGrams", "maxGrams"],
    ),
    gate("dimension_limit", "Size limit", [
      ruleField("dimension_limit", "maxMm", "Longest side", { unit: "mm", required: true }),
    ]),
    gate(
      "order_value_range",
      "Order value range",
      [
        ruleField("order_value_range", "minMinor", "Minimum order value", minor),
        ruleField("order_value_range", "maxMinor", "Maximum order value", minor),
        currency("order_value_range"),
      ],
      ["minMinor", "maxMinor"],
    ),
    gate(
      "item_count",
      "Item count",
      [
        ruleField("item_count", "min", "Fewest items", { unit: "items" }),
        ruleField("item_count", "max", "Most items", { unit: "items" }),
      ],
      ["min", "max"],
    ),
    ...(["category_allow", "category_deny"] as const).map((type) =>
      gate(type, type === "category_allow" ? "Only these collections" : "Not these collections", [
        ruleField(type, "collections", "Collections", {
          type: "string_list",
          list: "entries",
          required: true,
        }),
      ]),
    ),
    gate("product_kind", "Product kind", [
      ruleField("product_kind", "kinds", "Kinds", {
        type: "string_list",
        list: "productKinds",
        required: true,
      }),
    ]),
    gate("customer_group", "Customer group", [
      ruleField("customer_group", "groups", "Groups", { type: "string_list", required: true }),
    ]),
    rateRule("flat", "Flat fee", [fee("flat"), currency("flat")]),
    rateRule("tiered_by_price", "Tiers by order value", [
      tiers(
        "tiered_by_price",
        ruleField("tiered_by_price", "tiers.upToMinor", "Up to", {
          ...minor,
          currencyKey: "upToCurrency",
          bound: "up_to",
        }),
      ),
    ]),
    rateRule("tiered_by_weight", "Tiers by weight", [
      tiers("tiered_by_weight", ruleField("tiered_by_weight", "tiers.upToGrams", "Up to", grams)),
    ]),
    rateRule("per_item", "Per item", [fee("per_item"), currency("per_item")]),
    rateRule("per_kg", "Per kilogram", [fee("per_kg"), currency("per_kg")]),
    rateRule("free_over_threshold", "Free over an amount", [
      ruleField("free_over_threshold", "thresholdMinor", "Threshold", { ...minor, required: true }),
      currency("free_over_threshold"),
    ]),
    rateRule("handling_fee", "Handling fee", [fee("handling_fee"), currency("handling_fee")]),
    rateRule("percent_of_subtotal", "Share of the order value", [
      ruleField("percent_of_subtotal", "basisPoints", "Share", {
        unit: "basis_points",
        required: true,
      }),
    ]),
    rateRule("provider_quote", "Carrier quote", [
      ruleField("provider_quote", "carrierKey", "Carrier", { type: "string", required: true }),
    ]),
    rateRule("volumetric_weight", "Volumetric weight", [
      ruleField("volumetric_weight", "amountMinorPerKg", "Fee per kilogram", {
        unit: "minor_per_kg",
        currency: "order",
        currencyKey: "currency",
        required: true,
      }),
      ruleField("volumetric_weight", "divisor", "Divisor", { required: true, minimum: 1 }),
      currency("volumetric_weight"),
    ]),
    rateRule("fragile_surcharge", "Fragile surcharge", [
      fee("fragile_surcharge"),
      currency("fragile_surcharge"),
    ]),
    // A module's own: drawn from what it declares, words and all.
    rateRule("pallet_surcharge", "Pallet surcharge", [
      ruleField("pallet_surcharge", "amountMinor", "Fee per pallet", {
        ...minor,
        currencyKey: null,
        required: true,
      }),
      ruleField("pallet_surcharge", "pallets", "Pallets", { unit: "items", maximum: 40 }),
      ruleField("pallet_surcharge", "lift", "Tail lift", { type: "boolean" }),
    ]),
    // A module's own that declares nothing: it is kept as it came.
    { ...rateRule("lottery", "Lucky draw", []), fields: null },
  ],
  carrierProviders: [
    {
      key: "manual",
      labelKey: "shipping.provider.manual",
      label: "Manual",
      credentialFields: [],
      configFields: null,
    },
    {
      key: "parcel_example",
      labelKey: "parcel_example.provider",
      label: "Parcel lockers",
      credentialFields: [
        { key: "apiKey", labelKey: "parcel_example.api_key", label: "API key", required: true },
      ],
      configFields: [
        {
          name: "serviceLevel",
          labelKey: "parcel_example.service_level",
          type: "string",
          kind: "select",
          required: true,
          options: ["standard", "express"],
        },
        {
          name: "maxParcels",
          labelKey: "parcel_example.max_parcels",
          type: "number",
          kind: "number",
          required: false,
          min: 1,
          max: 20,
        },
        {
          name: "lockerPrefix",
          labelKey: "parcel_example.locker_prefix",
          type: "string",
          kind: "text",
          required: false,
          pattern: "^[A-Z]{2}$",
          patternMessageKey: "parcel_example.locker_prefix_pattern",
        },
      ],
    },
  ],
};

/**
 * A carrier's settings against what its provider declares: a key it does not
 * name is refused, unless the carrier already held it, which an edit takes and
 * drops.
 */
const settingsFit = (
  providerKey: string | undefined,
  settings: Carrier["settings"],
  stored?: Carrier["settings"],
): RawResponse | null => {
  const declared = DESCRIPTORS.carrierProviders.find(
    ({ key }) => key === providerKey,
  )?.configFields;
  if (!declared || !settings) return null;
  const names = new Set(declared.map(({ name }) => name));
  const unknown = Object.keys(settings).filter(
    (key) => !names.has(key) && !(stored && Object.hasOwn(stored, key)),
  );
  const missing = declared.filter(
    ({ name, required }) => required && [undefined, null, ""].includes(settings[name] as never),
  );
  return unknown.length === 0 && missing.length === 0
    ? null
    : {
        ok: false,
        status: 422,
        body: {
          error: {
            code: "VALIDATION_ERROR",
            key: "validation.failed",
            message: "A setting does not fit what its provider declares.",
            details: {
              fields: Object.fromEntries([
                ...unknown.map((key) => [`settings.${key}`, "This setting is not declared."]),
                ...missing.map(({ name }) => [`settings.${name}`, "This setting is required."]),
              ]),
            },
          },
        },
      };
};

const slot = (
  id: string,
  label: string,
  startTime: string,
  endTime: string,
  capacity: number,
): Slot => ({
  id,
  methodId: "mth_courier",
  label,
  startTime,
  endTime,
  capacity,
  enabled: true,
  sortOrder: 0,
});

/** The places a zone or a destination rule is picked from. */
const COUNTRIES: Answer<"listCountries">["countries"] = [
  { code: "IR", name: "Iran", isEu: false, region: "Asia" },
  { code: "AE", name: "United Arab Emirates", isEu: false, region: "Asia" },
  { code: "DE", name: "Germany", isEu: true, region: "Europe" },
];
const PROVINCES: Record<string, Answer<"listCountryProvinces">["provinces"]> = {
  IR: [
    { id: "div_1", code: "IR-23", name: "Tehran" },
    { id: "div_2", code: "IR-10", name: "Isfahan" },
    { id: "div_3", code: "IR-07", name: "Fars" },
  ],
  AE: [{ id: "div_4", code: "AE-DU", name: "Dubai" }],
};

/** Seats taken on each bookable day, by slot. */
const BOOKED: Record<string, Record<string, number>> = {
  "2026-12-23": { slt_morning: 3, slt_afternoon: 0 },
  "2026-12-24": { slt_morning: 10, slt_afternoon: 5 },
  "2026-12-26": { slt_morning: 4, slt_afternoon: 4 },
};

/** These days are all still to come, so what is booked in them is waited for. */
const isBooked = (id: string) => Object.values(BOOKED).some((taken) => (taken[id] ?? 0) > 0);

export function shippingAnswers(): FixtureAnswer[] {
  let methods = seedMethods();
  let zones = seedZones();
  let rates = seedRates();
  let carriers = seedCarriers();
  let gifts = seedGifts();
  let slots = [
    { ...slot("slt_morning", "Morning", "09:00", "12:00", 10), weekdays: [6, 7, 1, 2, 3] },
    slot("slt_afternoon", "Afternoon", "16:00", "20:00", 8),
    { ...slot("slt_evening", "Evening", "20:00", "22:00", 5), enabled: false },
  ];
  const windows: Record<string, Window> = {
    mth_courier: {
      leadDays: 2,
      maxAdvanceDays: 14,
      closedWeekdays: [5],
      cutoffTime: "14:00",
      holidays: ["2027-03-21"],
      timezone: "Asia/Tehran",
    },
  };
  let made = 0;

  const missing = () => refuse(404, "NOT_FOUND", "shipping.not_found", "Not found.");
  const conflict = (key: string, message: string) => refuse(409, "CONFLICT", key, message);
  const unprocessable = (key: string, message: string) =>
    refuse(422, "UNPROCESSABLE_ENTITY", key, message);

  /** The rows asked for by their ids, where any are. */
  const page = <T extends { id: string }>(
    itemsKey: string,
    rows: readonly T[],
    request: FixtureRequest,
  ): RawResponse => {
    const ids = request.query.ids?.split(",");
    return paged(itemsKey, ids ? rows.filter(({ id }) => ids.includes(id)) : rows, request);
  };
  const bySortOrder = (request: FixtureRequest): FixtureRequest => ({
    ...request,
    query: { ...request.query, sort: request.query.sort ?? "sortOrder" },
  });
  const known = (id: string | undefined) => methods.some((one) => one.id === id);

  /** What a write of these places answers when there is none among them. */
  const noPlace = (one: Zone) =>
    !one.matchesUnion &&
    [one.countryCodes, one.regionCodes, one.divisionIds, one.postcodePatterns].every(
      (places) => !places?.length,
    )
      ? unprocessable("shipping.zone_matches_nothing", "Give the zone at least one place.")
      : null;

  const secretInSettings = (settings: Carrier["settings"]) =>
    Object.keys(settings ?? {}).some((key) => /key|secret|token|password/i.test(key))
      ? unprocessable(
          "validation.credential_in_plaintext_settings",
          "A setting looks like a secret.",
        )
      : null;

  return [
    [
      listShippingMethods,
      (request) =>
        page(
          "methods",
          methods.map((one) => standing(one, rates, zones)),
          bySortOrder(request),
        ),
    ],
    [
      getShippingMethod,
      ({ params }) => {
        const found = methods.find(({ id }) => id === params.id);
        if (!found) return missing();
        const own = slots.filter(({ methodId }) => methodId === found.id);
        return ok({
          method: standing(found, rates, zones),
          rulesPreview: preview(found),
          uses: {
            rates: rates.filter(({ methodId }) => methodId === found.id).length,
            slots: own.length,
            upcomingBookings: Object.values(BOOKED).reduce(
              (sum, taken) => own.reduce((all, { id }) => all + (taken[id] ?? 0), sum),
              0,
            ),
          },
        } satisfies Answer<"getShippingMethod">);
      },
    ],
    [
      getShippingZone,
      ({ params }) => {
        const found = zones.find(({ id }) => id === params.id);
        return found
          ? ok({
              zone: found,
              uses: { rates: rates.filter(({ zoneId }) => zoneId === found.id).length },
            } satisfies Answer<"getShippingZone">)
          : missing();
      },
    ],
    [listGiftPackagingOptions, () => ok({ options: gifts })],
    [
      getGiftPackagingOption,
      ({ params }) => {
        const option = gifts.find(({ id }) => id === params.id);
        return option ? ok({ option }) : missing();
      },
    ],
    [
      createGiftPackagingOption,
      ({ body }) => {
        const { name, key, position, ...own } = body as Partial<Gift> & Pick<Gift, "name" | "key">;
        if (gifts.some((one) => one.key === key))
          return conflict("gift_packaging.key_taken", "Another wrapping has this key.");
        const option = gift(`gft_new_${++made}`, name, position ?? 0, { key, ...own });
        gifts = [...gifts, option];
        return ok({ option }, 201);
      },
    ],
    [
      updateGiftPackagingOption,
      ({ params, body }) => {
        const found = gifts.find(({ id }) => id === params.id);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Gift>) };
        const option = gift(next.id, next.name, next.position, next);
        gifts = gifts.map((one) => (one === found ? option : one));
        return ok({ option });
      },
    ],
    [
      deleteGiftPackagingOption,
      ({ params }) => {
        const option = gifts.find(({ id }) => id === params.id);
        if (!option) return missing();
        gifts = gifts.filter((one) => one !== option);
        return ok({ option });
      },
    ],
    [getShippingDescriptors, () => ok(DESCRIPTORS)],
    [
      createShippingMethod,
      ({ body }) => {
        const own = body as Partial<Method> & Pick<Method, "key" | "title">;
        if (methods.some(({ key }) => key === own.key))
          return conflict("shipping.method_key_exists", "Another method has this key.");
        const next = method(`mth_new_${++made}`, own.title, own.sortOrder ?? 0, own);
        methods = [...methods, next];
        return ok({ method: next }, 201);
      },
    ],
    [
      updateShippingMethod,
      ({ params, body }) => {
        const found = methods.find(({ id }) => id === params.id);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Method>) };
        methods = methods.map((one) => (one === found ? next : one));
        return ok({ method: next });
      },
    ],
    [
      deleteShippingMethod,
      ({ params }) => {
        if (!known(params.id)) return missing();
        if (slots.some(({ id, methodId }) => methodId === params.id && isBooked(id)))
          return conflict("shipping.method_booked", "A delivery is still booked on this method.");
        methods = methods.filter(({ id }) => id !== params.id);
        rates = rates.filter(({ methodId }) => methodId !== params.id);
        return ok(null, 204);
      },
    ],
    [listShippingZones, (request) => page("zones", zones, bySortOrder(request))],
    [
      createShippingZone,
      ({ body }) => {
        const own = body as Partial<Zone> & Pick<Zone, "name">;
        if (own.key && zones.some(({ key }) => key === own.key))
          return conflict("shipping.zone_key_exists", "Another zone has this key.");
        const next = zone(`zon_new_${++made}`, own.name, own.sortOrder ?? 0, own);
        const refused = noPlace(next);
        if (refused) return refused;
        zones = [...zones, next];
        return ok({ zone: next }, 201);
      },
    ],
    [
      updateShippingZone,
      ({ params, body }) => {
        const found = zones.find(({ id }) => id === params.id);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Zone>) };
        const refused = noPlace(next);
        if (refused) return refused;
        const served = { ...next, matchable: true };
        zones = zones.map((one) => (one === found ? served : one));
        return ok({ zone: served });
      },
    ],
    [
      deleteShippingZone,
      ({ params }) => {
        if (!zones.some(({ id }) => id === params.id)) return missing();
        zones = zones.filter(({ id }) => id !== params.id);
        rates = rates.filter(({ zoneId }) => zoneId !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listShippingRates,
      (request) =>
        page(
          "rates",
          rates.filter(
            ({ methodId, zoneId }) =>
              (!request.query.methodId || request.query.methodId === methodId) &&
              (!request.query.zoneId || request.query.zoneId === zoneId),
          ),
          {
            ...request,
            query: {
              ...request.query,
              sort: request.query.sort?.replace("amount", "amountMinor") ?? "id",
            },
          },
        ),
    ],
    [
      createShippingRate,
      ({ body }) => {
        const own = body as Pick<Rate, "methodId" | "zoneId" | "amountMinor"> & Partial<Rate>;
        if (!known(own.methodId) || !zones.some(({ id }) => id === own.zoneId)) return missing();
        if (rates.some((one) => one.methodId === own.methodId && one.zoneId === own.zoneId))
          return conflict("shipping.rate_exists", "This method already has a rate in this zone.");
        const next = rate(
          `rat_new_${++made}`,
          own.methodId,
          own.zoneId,
          own.amountMinor,
          own.currencyCode,
        );
        rates = [...rates, next];
        return ok({ rate: next }, 201);
      },
    ],
    [
      updateShippingRate,
      ({ params, body }) => {
        const found = rates.find(({ id }) => id === params.id);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Rate>) };
        rates = rates.map((one) => (one === found ? next : one));
        return ok({ rate: next });
      },
    ],
    [
      deleteShippingRate,
      ({ params }) => {
        if (!rates.some(({ id }) => id === params.id)) return missing();
        rates = rates.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listShippingCarriers,
      (request) => {
        const answer = page("carriers", carriers, bySortOrder(request));
        return {
          ...answer,
          body: { ...(answer.body as object), providers: ["manual", "parcel_example"] },
        };
      },
    ],
    [
      createShippingCarrier,
      ({ body }) => {
        const own = body as Partial<Carrier> & Pick<Carrier, "key" | "name">;
        const refused =
          secretInSettings(own.settings) ?? settingsFit(own.providerKey ?? "manual", own.settings);
        if (refused) return refused;
        if (carriers.some(({ key }) => key === own.key))
          return conflict("shipping.carrier_key_exists", "Another carrier has this key.");
        const next = carrier(`car_new_${++made}`, own.name, own);
        carriers = [...carriers, next];
        return ok({ carrier: next }, 201);
      },
    ],
    [
      getShippingCarrier,
      ({ params }) => {
        const found = carriers.find(({ id }) => id === params.id);
        return found ? ok({ carrier: found }) : missing();
      },
    ],
    [
      updateShippingCarrier,
      ({ params, body }) => {
        const found = carriers.find(({ id }) => id === params.id);
        if (!found) return missing();
        const { credentials = {}, ...own } = body as Partial<Carrier> & {
          credentials?: Record<string, string | null>;
        };
        const refused =
          secretInSettings(own.settings) ??
          settingsFit(own.providerKey ?? found.providerKey, own.settings, found.settings);
        if (refused) return refused;
        // What the provider does not declare is let go.
        const declared = DESCRIPTORS.carrierProviders.find(
          ({ key }) => key === (own.providerKey ?? found.providerKey),
        )?.configFields;
        if (declared && own.settings) {
          own.settings = Object.fromEntries(
            Object.entries(own.settings).filter(([key]) =>
              declared.some(({ name }) => name === key),
            ),
          );
        }
        // `null` takes one away, an empty text leaves it, and what is not named stays.
        const fields = new Set(found.credentialFields);
        for (const [name, secret] of Object.entries(credentials)) {
          if (secret === null) fields.delete(name);
          else if (secret !== "") fields.add(name);
        }
        const next = { ...found, ...own, credentialFields: [...fields] };
        carriers = carriers.map((one) => (one === found ? next : one));
        return ok({ carrier: next });
      },
    ],
    [
      deleteShippingCarrier,
      ({ params }) => {
        if (!carriers.some(({ id }) => id === params.id)) return missing();
        carriers = carriers.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listShippingMethodSlots,
      (request) =>
        page(
          "slots",
          slots.filter(({ methodId }) => methodId === request.params.methodId),
          request,
        ),
    ],
    [
      addShippingMethodSlot,
      ({ params, body }) => {
        if (!known(params.methodId)) return missing();
        const own = body as Pick<Slot, "capacity" | "startTime" | "endTime"> & Partial<Slot>;
        if (own.endTime <= own.startTime)
          return unprocessable("shipping.slot_ends_before_start", "A slot ends after it starts.");
        const next: Slot = {
          label: null,
          enabled: true,
          sortOrder: 0,
          ...own,
          id: `slt_new_${++made}`,
          methodId: params.methodId!,
        };
        slots = [...slots, next];
        return ok({ slot: next }, 201);
      },
    ],
    [
      updateShippingSlot,
      ({ params, body }) => {
        const found = slots.find(({ id }) => id === params.slotId);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Slot>) };
        slots = slots.map((one) => (one === found ? next : one));
        const overSubscribed = Object.entries(BOOKED).flatMap(([date, taken]) => {
          const booked = taken[next.id] ?? 0;
          return booked > next.capacity && booked <= found.capacity
            ? [{ date, booked, capacity: next.capacity }]
            : [];
        });
        return ok({ slot: next, ...(overSubscribed.length > 0 ? { overSubscribed } : {}) });
      },
    ],
    [
      deleteShippingSlot,
      ({ params }) => {
        if (!slots.some(({ id }) => id === params.slotId)) return missing();
        if (isBooked(params.slotId!))
          return conflict("shipping.slot_booked", "A delivery is still booked in this slot.");
        slots = slots.filter(({ id }) => id !== params.slotId);
        return ok(null, 204);
      },
    ],
    [
      getShippingMethodWindow,
      ({ params }) =>
        known(params.methodId) ? ok({ window: windows[params.methodId!] ?? null }) : missing(),
    ],
    [
      setShippingMethodWindow,
      ({ params, body }) => {
        if (!known(params.methodId)) return missing();
        const next: Window = {
          leadDays: 0,
          maxAdvanceDays: 14,
          timezone: "UTC",
          closedWeekdays: [],
          holidays: [],
          cutoffTime: null,
          ...(body as Partial<Window>),
        };
        windows[params.methodId!] = next;
        return ok({ window: next });
      },
    ],
    [
      deleteShippingMethodWindow,
      ({ params }) => {
        if (!windows[params.methodId!]) return missing();
        delete windows[params.methodId!];
        return ok(null, 204);
      },
    ],
    [
      getShippingMethodAvailability,
      ({ params }) => {
        if (!known(params.methodId)) return missing();
        const window = windows[params.methodId!];
        const own = slots.filter(({ methodId }) => methodId === params.methodId);
        const answer: Answer<"getShippingMethodAvailability"> = {
          windowConfigured: window !== undefined,
          timezone: window?.timezone ?? null,
          days: window
            ? Object.entries(BOOKED).map(([date, taken]) => ({
                date,
                slots: own.map(({ id, label = null, startTime, endTime, capacity, enabled }) => {
                  const booked = taken[id] ?? 0;
                  return {
                    slotId: id,
                    label,
                    startTime,
                    endTime,
                    capacity,
                    enabled,
                    booked,
                    remaining: capacity - booked,
                  };
                }),
              }))
            : [],
        };
        return ok(answer);
      },
    ],
    [listCountries, () => ok({ countries: COUNTRIES })],
    [
      listCountryProvinces,
      ({ params }) =>
        COUNTRIES.some(({ code }) => code === params.code?.toUpperCase())
          ? ok({ provinces: PROVINCES[params.code!.toUpperCase()] ?? [] })
          : missing(),
    ],
    // What the method's form offers of the taxes and of the forms, and no more of either.
  ];
}
