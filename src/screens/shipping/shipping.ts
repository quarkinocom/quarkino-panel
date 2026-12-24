import {
  createShippingCarrier,
  createShippingMethod,
  createShippingRate,
  createShippingZone,
  deleteShippingCarrier,
  deleteShippingMethod,
  deleteShippingRate,
  deleteShippingZone,
  getShippingMethodWindow,
  listCurrencies,
  listShippingCarriers,
  listShippingMethods,
  listShippingZones,
  updateShippingCarrier,
  updateShippingMethod,
  updateShippingRate,
  updateShippingZone,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { currencyName, formatList, META_SEPARATOR, minorUnitDigits } from "@/lib/format";
import type {
  Chip,
  ColumnBindings,
  FieldBindings,
  Reading,
  RecordSource,
  RowSource,
} from "@/lib/pages/binding";
import type { PageAction, PageCard, PageColumn } from "@/lib/pages/schema";

export type Method = Row<"listShippingMethods", "methods">;
export type Zone = Row<"listShippingZones", "zones">;
export type Rate = Row<"listShippingRates", "rates">;
export type Carrier = Row<"listShippingCarriers", "carriers">;
export type Slot = Row<"listShippingMethodSlots", "slots">;
export type Window = NonNullable<Answer<"getShippingMethodWindow">["window"]>;
export type Availability = Answer<"getShippingMethodAvailability">;
export type Over = NonNullable<Answer<"updateShippingSlot">["overSubscribed"]>;

/** No operation answers one method or one zone, so the list is asked for its id. */
export const oneMethod: RecordSource<Method> = {
  operation: listShippingMethods,
  query: ({ id }) => ({ ids: id! }),
  pick: (answer: Answer<"listShippingMethods">) => answer.methods[0],
};
export const oneZone: RecordSource<Zone> = {
  operation: listShippingZones,
  query: ({ id }) => ({ ids: id! }),
  pick: (answer: Answer<"listShippingZones">) => answer.zones[0],
};
/** `null` where the method has no calendar. */
export const itsWindow: RecordSource<Window | null> = {
  operation: getShippingMethodWindow,
  params: ({ id }) => ({ methodId: id! }),
  pick: (answer: Answer<"getShippingMethodWindow">) => answer.window ?? null,
};

export const kindOf = ({ deliveryType }: Method, { words }: Reading): Chip => ({
  label: words(deliveryType),
  tone: deliveryType === "HOME_DELIVERY" ? "info" : "neutral",
});

export const isOn = ({ enabled }: Pick<Method, "enabled">) => enabled;

export const state = ({ enabled }: Pick<Method, "enabled">, { words }: Reading): Chip =>
  enabled
    ? { label: words("is-on"), tone: "success" }
    : { label: words("is-off"), tone: "neutral" };

/** `09:00–12:00`, kept in that order whichever way the page reads. */
export const hoursOf = ({ startTime, endTime }: Pick<Slot, "startTime" | "endTime">) =>
  `⁦${startTime}–${endTime}⁩`;

export const slotName = (slot: Pick<Slot, "label" | "startTime" | "endTime">) =>
  slot.label?.trim() || hoursOf(slot);

export const quotable = ({ currencyQuotable }: Rate, { words }: Reading): Chip | null =>
  currencyQuotable === undefined
    ? null
    : currencyQuotable
      ? { label: words("quotable-yes"), tone: "success" }
      : { label: words("quotable-no"), tone: "danger" };

const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, one: unknown) =>
    one && typeof one === "object" && !Array.isArray(one)
      ? Object.fromEntries(Object.entries(one).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : one,
  );

/** Only what a form changed. A change of nothing still has to name something. */
export function changedOnly<T extends object>(before: T, after: T, always: keyof T): Partial<T> {
  const changed = Object.entries(after).filter(
    ([name, value]) => canonical(value) !== canonical(before[name as keyof T]),
  );
  return (
    changed.length > 0 ? Object.fromEntries(changed) : { [always]: before[always] }
  ) as Partial<T>;
}

/* ---- The four lists of the first page ----------------------------------- */

const EDIT = { label: "words.edit", icon: "edit" } as const;
const DELETE = { label: "words.delete", icon: "trash", tone: "danger" } as const;

/** One tab: a list, its search, and what adds to it. All words are keys of the screen. */
export interface HubList<T> {
  id: "methods" | "zones" | "rates" | "carriers";
  source: RowSource<T>;
  columns: readonly PageColumn[];
  card: PageCard;
  cells: ColumnBindings<T>;
  rowActions: readonly PageAction[];
  /** The view a row's name leads to. */
  open?: string;
  add?: PageAction;
  empty: string;
  search?: string;
}

const needsOf = (method: Method, { words }: Reading): Chip[] =>
  [
    method.requiresAddress && "address",
    method.requiresPickupLocation && "pickup-place",
    method.requiresSlot && "slot",
  ].flatMap((need) => (need ? [{ label: words(need), tone: "neutral" as const }] : []));

/** What the method names and the server no longer finds. */
const warningsOf = (method: Method, { words }: Reading): Chip[] =>
  [
    method.taxClassResolved === false && "tax-missing",
    method.formResolved === false && "form-missing",
    method.mediaAssetResolved === false && "picture-missing",
  ].flatMap((one) => (one ? [{ label: words(one), tone: "warning" as const }] : []));

const pricedBy = ({ chargesRate, rules }: Method, { words }: Reading) => {
  if (chargesRate === false) return words("no-charge");
  return rules?.length ? words("rules", { count: rules.length }) : words("zone-rates");
};

export const METHODS: HubList<Method> = {
  id: "methods",
  source: {
    operation: listShippingMethods,
    rowId: ({ id }) => id,
    rowName: ({ title }) => title,
    rowParams: ({ id }) => ({ id }),
  },
  columns: [
    { id: "m", label: "words.method", kind: "title" },
    { id: "t", label: "words.kind", kind: "chip" },
    { id: "p", label: "words.priced", kind: "text" },
    { id: "n", label: "words.needs", kind: "chips" },
    { id: "w", label: "words.warning", kind: "chips" },
    { id: "e", label: "words.on", kind: "toggle" },
  ],
  card: { title: "m", chips: ["t"], meta: ["p"], end: "e" },
  cells: {
    m: { value: ({ key, title }) => ({ title, subtitle: key }), sort: "title" },
    t: { value: kindOf },
    p: { value: pricedBy },
    n: { value: needsOf },
    w: { value: warningsOf },
    // Switched at once, either way, with an undo in its toast.
    e: { value: isOn, toggle: { on: "switch-on", off: "switch-off" } },
  },
  rowActions: [
    { id: "edit", ...EDIT, operation: updateShippingMethod, to: "view:methodForm" },
    {
      id: "switch-off",
      label: "words.switch-off",
      icon: "pause",
      operation: updateShippingMethod,
      toast: "words.switched-off",
    },
    {
      id: "switch-on",
      label: "words.switch-on",
      icon: "play",
      operation: updateShippingMethod,
      toast: "words.switched-on",
    },
    { id: "delete-method", ...DELETE, operation: deleteShippingMethod, to: "dialog:deleteMethod" },
  ],
  open: "view:method",
  add: {
    id: "new-method",
    label: "words.new-method",
    icon: "plus",
    operation: createShippingMethod,
    to: "view:methodForm",
  },
  empty: "no-methods",
  search: "search-methods",
};

const placesOf = (zone: Zone, { words }: Reading): string =>
  [
    ["countries", zone.countryCodes],
    ["regions", zone.regionCodes],
    ["divisions", zone.divisionIds],
    ["patterns", zone.postcodePatterns],
  ]
    .flatMap(([key, places]) =>
      places?.length ? [words(key as string, { count: places.length })] : [],
    )
    .concat(zone.matchesUnion ? [words("union")] : [])
    .join(META_SEPARATOR) || words("no-place");

export const serves = ({ matchable }: Zone, { words }: Reading): Chip | null =>
  matchable === undefined
    ? null
    : matchable
      ? { label: words("serves-yes"), tone: "success" }
      : { label: words("serves-no"), tone: "warning" };

export const ZONES: HubList<Zone> = {
  id: "zones",
  source: {
    operation: listShippingZones,
    rowId: ({ id }) => id,
    rowName: ({ name }) => name,
    rowParams: ({ id }) => ({ id }),
  },
  columns: [
    { id: "z", label: "words.zone", kind: "title" },
    { id: "p", label: "words.places", kind: "text" },
    { id: "o", label: "words.order", kind: "num" },
    { id: "m", label: "words.serves", kind: "chip" },
  ],
  card: { title: "z", sub: "p", chips: ["m"] },
  cells: {
    z: { value: ({ name }) => name, sort: "name" },
    p: { value: placesOf },
    o: { value: ({ sortOrder }) => sortOrder, sort: "sortOrder" },
    m: { value: serves },
  },
  rowActions: [
    { id: "edit-zone", ...EDIT, operation: updateShippingZone, to: "view:zoneForm" },
    { id: "delete-zone", ...DELETE, operation: deleteShippingZone, to: "dialog:deleteZone" },
  ],
  add: {
    id: "new-zone",
    label: "words.new-zone",
    icon: "plus",
    operation: createShippingZone,
    to: "dialog:newZone",
  },
  empty: "no-zones",
  search: "search-zones",
};

/** What a rate is called, once the names behind its two ids are read. */
export interface Names {
  method: (id: string) => string;
  zone: (id: string) => string;
}
export const rateName = ({ methodId, zoneId }: Rate, names: Names, { words }: Reading) =>
  words("rate-of", { method: names.method(methodId), zone: names.zone(zoneId) });

export const RATE_ACTIONS: readonly PageAction[] = [
  {
    id: "change-fee",
    label: "words.change-fee",
    icon: "edit",
    operation: updateShippingRate,
    to: "dialog:rate",
  },
  { id: "delete-rate", ...DELETE, operation: deleteShippingRate, to: "dialog:deleteRate" },
];

/** The rates, which name their method and their zone by id alone. */
export const ratesWith = (source: RowSource<Rate>, names: Names): HubList<Rate> => ({
  id: "rates",
  source: { ...source, rowName: (rate, reading) => rateName(rate, names, reading) },
  columns: [
    { id: "m", label: "words.method", kind: "title" },
    { id: "z", label: "words.zone", kind: "text" },
    { id: "a", label: "words.fee", kind: "money" },
    { id: "c", label: "words.currency", kind: "code" },
    { id: "q", label: "words.quotable", kind: "chip" },
  ],
  card: { title: "m", sub: "z", chips: ["q"], end: "a" },
  cells: {
    m: { value: ({ methodId }) => names.method(methodId) },
    z: { value: ({ zoneId }) => names.zone(zoneId) },
    a: {
      value: ({ amountMinor, currencyCode }, { money }) => money(amountMinor, currencyCode),
      sort: "amount",
    },
    c: { value: ({ currencyCode }) => currencyCode },
    q: { value: quotable },
  },
  rowActions: RATE_ACTIONS,
  add: {
    id: "new-rate",
    label: "words.new-rate",
    icon: "plus",
    operation: createShippingRate,
    to: "dialog:newRate",
  },
  empty: "no-rates",
});

export const CARRIERS: HubList<Carrier> = {
  id: "carriers",
  source: {
    operation: listShippingCarriers,
    rowId: ({ id }) => id,
    rowName: ({ name }) => name,
    rowParams: ({ id }) => ({ id }),
  },
  columns: [
    { id: "n", label: "words.carrier", kind: "title" },
    { id: "p", label: "words.connection", kind: "code" },
    { id: "s", label: "words.secrets", kind: "chips" },
    { id: "e", label: "words.on", kind: "chip" },
  ],
  card: { title: "n", sub: "p", chips: ["e"] },
  cells: {
    n: { value: ({ key, name }) => ({ title: name, subtitle: key }), sort: "name" },
    p: { value: ({ providerKey }) => providerKey },
    s: {
      value: ({ credentialFields }) =>
        credentialFields.map((label) => ({ label, tone: "neutral" as const })),
    },
    e: { value: state },
  },
  rowActions: [
    { id: "edit", ...EDIT, operation: updateShippingCarrier, to: "view:carrierForm" },
    {
      id: "delete-carrier",
      ...DELETE,
      operation: deleteShippingCarrier,
      to: "dialog:deleteCarrier",
    },
  ],
  open: "view:carrier",
  add: {
    id: "new-carrier",
    label: "words.new-carrier",
    icon: "plus",
    operation: createShippingCarrier,
    to: "view:carrierForm",
  },
  empty: "no-carriers",
  search: "search-carriers",
};

/* ---- Fields two dialogs share ------------------------------------------- */

const CLOCK = "^([01][0-9]|2[0-3]):[0-5][0-9]$";

/** The days of the week as a slot numbers them, ISO 8601: Monday is 1, Sunday 7. */
export const ISO_WEEKDAYS = {
  monday: "1",
  tuesday: "2",
  wednesday: "3",
  thursday: "4",
  friday: "5",
  saturday: "6",
  sunday: "7",
} as const;

/** The days a slot is offered on, as the request has them: none is every day. */
export const weekdaysOf = (value: unknown): number[] =>
  [...new Set(list(value).map(Number))]
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
    .sort((a, b) => a - b);

/** The days a slot is offered on, in words, from the first day of the week. */
export function slotDays({ weekdays }: Pick<Slot, "weekdays">, { words, locale }: Reading): string {
  const days = weekdaysOf(weekdays?.map(String));
  if (days.length === 0 || days.length === 7) return words("every-day");
  // Saturday starts the week the panel shows, as the dialogs list the days.
  const order = (day: number) => (day + 1) % 7;
  return formatList(
    days.sort((a, b) => order(a) - order(b)).map((day) => words(`iso-day.${day}`)),
    { locale },
  );
}

export const slotFields: FieldBindings = {
  label: { name: "label", rules: { maxLength: 80 } },
  cap: { name: "capacity", rules: { min: 1, max: 100_000 } },
  from: { name: "startTime", rules: { pattern: CLOCK }, control: "PAGE_TIME" },
  to: { name: "endTime", rules: { pattern: CLOCK }, control: "PAGE_TIME" },
  days: { name: "weekdays", values: ISO_WEEKDAYS },
  on: { name: "enabled" },
};

/** The days of the week as a window numbers them, Sunday first. */
export const WEEKDAYS = {
  sunday: "0",
  monday: "1",
  tuesday: "2",
  wednesday: "3",
  thursday: "4",
  friday: "5",
  saturday: "6",
} as const;

export const windowFields: FieldBindings = {
  lead: { name: "leadDays", rules: { min: 0, max: 365 } },
  adv: { name: "maxAdvanceDays", rules: { min: 1, max: 365 } },
  closed: { name: "closedWeekdays", values: WEEKDAYS },
  hol: { name: "holidays" },
  cut: { name: "cutoffTime", rules: { pattern: CLOCK }, control: "PAGE_TIME" },
  tz: { name: "timezone", rules: { maxLength: 64 } },
};

export const newRateFields: FieldBindings = {
  method: {
    name: "methodId",
    choices: {
      operation: listShippingMethods,
      choice: ({ id, title }: Method) => ({ value: id, label: title }),
    },
  },
  zone: {
    name: "zoneId",
    choices: {
      operation: listShippingZones,
      choice: ({ id, name }: Zone) => ({ value: id, label: name }),
    },
  },
  amount: { name: "amountMinor" },
  cur: {
    name: "currencyCode",
    choices: {
      operation: listCurrencies,
      // One whose smallest unit the panel would count otherwise is not offered:
      // its fee would be saved ten or a hundred times too large.
      choice: (
        { code, isActive, minorUnit, name }: Row<"listCurrencies", "currencies">,
        _page: unknown,
        _about: unknown,
        reading: Reading,
      ) =>
        isActive !== false && minorUnitDigits(code) === minorUnit
          ? { value: code, label: `${currencyName(code, name, reading)} (${code})` }
          : null,
    },
  },
};

/** A day of the calendar as the contract writes one, and one that exists. */
export const isDay = (value: string) => {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  return at !== null && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(value);
};

export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
export const number = (value: unknown) => (typeof value === "number" ? value : null);
export const list = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap((one) => (typeof one === "string" && one.trim() ? [one.trim()] : []))
    : [];
