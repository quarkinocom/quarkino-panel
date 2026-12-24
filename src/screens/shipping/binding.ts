import {
  getShippingCarrier,
  listCountries,
  listForms,
  listMedia,
  listShippingCarriers,
  listShippingMethodSlots,
  listTaxClasses,
  updateShippingCarrier,
  updateShippingMethod,
  updateShippingZone,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { shippedName } from "@/lib/pages/shipped";
import {
  formatDay,
  majorToMinorUnits,
  META_SEPARATOR,
  minorToMajorUnits,
  regionName,
} from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  FormBinding,
  FormDialogBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { SHIPPED_CLASSES } from "../tax/shipped";
import { rulesOf } from "./rules";
import { REGIONS, RULES, SETTINGS } from "./field-controls";
import { settingRows, settingsOf } from "./settings";
import {
  changedOnly,
  hoursOf,
  isOn,
  itsWindow,
  kindOf,
  list,
  number,
  oneMethod,
  oneZone,
  serves,
  slotFields,
  slotDays,
  slotName,
  state,
  text,
  type Carrier,
  type Method,
  type Rate,
  type Slot,
  weekdaysOf,
  type Window,
  type Zone,
} from "./shipping";
import {
  CarrierSecrets,
  CarrierSettings,
  DeleteCarrierDialog,
  DeleteZoneDialog,
  Hub,
  MethodRates,
  MethodRules,
  NewRateDialog,
  RuleTypes,
  SeatsLeft,
  SecretsDialog,
  SlotDialog,
  WindowDialog,
} from "./lazy";

const KEY = "^[a-z0-9][a-z0-9_-]*$";
const key = { name: "key", rules: { maxLength: 60, pattern: KEY } };

const slots: TableBlockBinding<Slot> = {
  kind: "table",
  operation: listShippingMethodSlots,
  params: ({ id }) => ({ methodId: id! }),
  rowId: ({ id }) => id,
  rowName: slotName,
  empty: "no-slots",
  columns: {
    l: {
      value: (slot, reading) => ({ title: slotName(slot), subtitle: slotDays(slot, reading) }),
      sort: "sortOrder",
    },
    h: { value: hoursOf, sort: "startTime" },
    c: { value: ({ capacity }) => capacity },
    e: { value: ({ enabled }) => enabled },
  },
};

const method: RecordBinding<Method> = {
  kind: "record",
  source: oneMethod,
  title: ({ title }) => title,
  subtitle: ({ courier, key: own }) => [own, courier].filter(Boolean).join(META_SEPARATOR),
  chips: (one, reading) => [
    state(one, reading),
    ...(one.requiresSlot ? [{ label: reading.words("needs-slot"), tone: "info" as const }] : []),
  ],
  blocks: {
    "overview.settings": {
      kind: "fields",
      rows: {
        key: { value: ({ key: own }: Method) => own },
        kind: { value: kindOf },
        "needs-an-address": { value: ({ requiresAddress }: Method) => requiresAddress },
        "needs-a-slot": { value: ({ requiresSlot }: Method) => requiresSlot },
        "makes-a-parcel": { value: ({ producesShipment }: Method) => producesShipment },
        "charges-a-fee": { value: ({ chargesRate }: Method) => chargesRate },
        "tax-class-of-the-fee": { value: ({ taxClassKey }: Method) => taxClassKey },
        "checkout-form": { value: ({ formId }: Method) => formId },
        "most-offers": { value: ({ maxOffers }: Method) => maxOffers },
      },
    },
    "overview.rules": { kind: "custom", Component: MethodRules },
    "rates.fee-in-each-zone": { kind: "custom", Component: MethodRates },
    "calendar-and-slots.bookable-days": {
      kind: "fields",
      source: itsWindow,
      rows: {
        notice: {
          value: (window: Window | null, { words }: Reading) =>
            window && words("days", { count: window.leadDays }),
        },
        "up-to": {
          value: (window: Window | null, { words }: Reading) =>
            window && words("days-ahead", { count: window.maxAdvanceDays }),
        },
        "closed-on": {
          value: (window: Window | null, { words }: Reading) =>
            window?.closedWeekdays?.map((day) => words(`weekday.${day}`)).join(META_SEPARATOR),
        },
        "cut-off": { value: (window: Window | null) => window?.cutoffTime },
        "time-zone": { value: (window: Window | null) => window?.timezone },
        holidays: {
          value: (window: Window | null, { locale }: Reading) =>
            window?.holidays?.map((day) => formatDay(day, { locale })).join(META_SEPARATOR),
        },
      },
    },
    "calendar-and-slots.slots": slots,
    "next-days.seats-left-per-slot": { kind: "custom", Component: SeatsLeft },
  },
};

const methodValues = (one: Method): FormValues => ({
  title: one.title,
  key: one.key,
  courier: one.courier ?? "",
  deliveryType: one.deliveryType,
  description: one.description ?? "",
  requiresAddress: one.requiresAddress ?? false,
  requiresPickupLocation: one.requiresPickupLocation ?? false,
  requiresSlot: one.requiresSlot ?? false,
  producesShipment: one.producesShipment ?? false,
  chargesRate: one.chargesRate ?? false,
  rules: one.rules ?? [],
  taxClassKey: one.taxClassKey ?? null,
  formId: one.formId ?? null,
  mediaAssetId: one.mediaAssetId ?? null,
  maxOffers: one.maxOffers ?? null,
  sortOrder: one.sortOrder,
  enabled: one.enabled,
});

const methodBody = (values: FormValues): Body<"createShippingMethod"> => ({
  title: text(values.title),
  key: text(values.key),
  courier: text(values.courier) || null,
  deliveryType: text(values.deliveryType) as Method["deliveryType"],
  description: text(values.description) || null,
  requiresAddress: values.requiresAddress === true,
  requiresPickupLocation: values.requiresPickupLocation === true,
  requiresSlot: values.requiresSlot === true,
  producesShipment: values.producesShipment === true,
  chargesRate: values.chargesRate === true,
  rules: rulesOf(values.rules).map((rule) => ({ ...rule })),
  taxClassKey: text(values.taxClassKey) || null,
  formId: text(values.formId) || null,
  mediaAssetId: text(values.mediaAssetId) || null,
  maxOffers: number(values.maxOffers),
  ...(number(values.sortOrder) === null ? {} : { sortOrder: number(values.sortOrder)! }),
  enabled: values.enabled === true,
});

const pictures = { filters: { kind: "IMAGE" } };

const methodForm: FormBinding<Method> = {
  kind: "form",
  fields: {
    title: { name: "title", rules: { maxLength: 120 } },
    key,
    courier: { name: "courier", rules: { maxLength: 120 } },
    kind: {
      name: "deliveryType",
      values: { "home-delivery": "HOME_DELIVERY", pickup: "PRIVATE_PICKUP", digital: "DIGITAL" },
    },
    desc: { name: "description", rules: { maxLength: 500 } },
    addr: { name: "requiresAddress" },
    pickup: { name: "requiresPickupLocation" },
    slot: { name: "requiresSlot" },
    ship: { name: "producesShipment" },
    charge: { name: "chargesRate" },
    rules: { name: "rules", control: RULES },
    tax: {
      name: "taxClassKey",
      choices: {
        operation: listTaxClasses,
        choice: (
          { key, name }: Row<"listTaxClasses", "classes">,
          _page: unknown,
          _about: unknown,
          { words }: Reading,
        ) => ({
          value: key,
          label: shippedName(words, "class-name", SHIPPED_CLASSES, key, name),
        }),
      },
    },
    form: {
      name: "formId",
      choices: {
        operation: listForms,
        choice: (one: Row<"listForms", "forms">) =>
          one.id ? { value: one.id, label: one.title ?? one.slug ?? one.id } : null,
      },
    },
    pic: {
      name: "mediaAssetId",
      choices: {
        operation: listMedia,
        choice: (one: Row<"listMedia", "assets">) =>
          // A search looks through every kind of file.
          one.kind === "IMAGE" ? { value: one.id, label: one.originalName } : null,
        search: {
          first: { operation: listMedia, query: () => pictures },
          chosen: (one: Method | undefined, { words }) =>
            one?.mediaAssetId ? { value: one.mediaAssetId, label: words("current-picture") } : null,
        },
      },
    },
    max: { name: "maxOffers", rules: { min: 1, max: 50 } },
    order: { name: "sortOrder" },
    on: { name: "enabled" },
  },
  // Off, so that nobody is offered it before it has a price.
  initial: {
    deliveryType: "HOME_DELIVERY",
    requiresAddress: true,
    producesShipment: true,
    chargesRate: true,
    rules: [],
    enabled: false,
  },
  blocks: { "rule-types": { kind: "custom", Component: RuleTypes } },
  request: (values) => ({ body: methodBody(values) }),
  after: ({ method: made }: Answer<"createShippingMethod">, tools) =>
    made ? tools.go("method", { id: made.id }) : tools.go("hub"),
  edit: {
    source: oneMethod,
    operation: updateShippingMethod,
    name: ({ title }) => title,
    initial: methodValues,
    request: (values, _page, one) => ({
      params: { id: one.id },
      body: changedOnly(
        methodBody(methodValues(one)),
        methodBody(values),
        "title",
      ) satisfies Body<"updateShippingMethod">,
    }),
    title: "edit-method",
    submit: "save",
    toast: "method-saved",
  },
};

const zoneValues = (zone: Zone): FormValues => ({
  name: zone.name,
  sortOrder: zone.sortOrder,
  countryCodes: zone.countryCodes,
  regionCodes: zone.regionCodes ?? [],
  postcodePatterns: zone.postcodePatterns ?? [],
  matchesUnion: zone.matchesUnion,
});

const zoneBody = (values: FormValues): Body<"createShippingZone"> => ({
  name: text(values.name),
  ...(number(values.sortOrder) === null ? {} : { sortOrder: number(values.sortOrder)! }),
  countryCodes: list(values.countryCodes).map((code) => code.toUpperCase()),
  regionCodes: list(values.regionCodes),
  postcodePatterns: list(values.postcodePatterns),
  matchesUnion: values.matchesUnion === true,
});

const zoneFields = {
  name: { name: "name", rules: { maxLength: 120 } },
  order: { name: "sortOrder" },
  countries: {
    name: "countryCodes",
    choices: {
      operation: listCountries,
      pick: (answer: Answer<"listCountries">) => answer.countries,
      choice: (
        { code, name }: Row<"listCountries", "countries">,
        _page: unknown,
        _about: unknown,
        reading: Reading,
      ) => ({ value: code, label: regionName(code, name, reading) }),
    },
  },
  post: { name: "postcodePatterns" },
};

const zoneForm: FormBinding<Zone> = {
  kind: "form",
  fields: {
    ...zoneFields,
    regions: { name: "regionCodes", control: REGIONS },
    union: { name: "matchesUnion" },
  },
  edit: {
    source: oneZone,
    operation: updateShippingZone,
    name: ({ name }) => name,
    initial: zoneValues,
    request: (values, _page, zone) => ({
      params: { id: zone.id },
      body: changedOnly(
        zoneBody(zoneValues(zone)),
        zoneBody(values),
        "name",
      ) satisfies Body<"updateShippingZone">,
    }),
  },
  blocks: {
    "this-zone": { kind: "fields", source: oneZone, rows: { status: { value: serves } } },
  },
};

const oneCarrier = {
  operation: getShippingCarrier,
  pick: (answer: Answer<"getShippingCarrier">) => answer.carrier,
};

const carrier: RecordBinding<Carrier> = {
  kind: "record",
  source: oneCarrier,
  title: ({ name }) => name,
  subtitle: ({ key: own, providerKey }, { words }) =>
    [
      own,
      words("carrier-connection", { name: words("carrier-provider", { key: providerKey }) }),
    ].join(META_SEPARATOR),
  chips: (one, reading) => [state(one, reading)],
  blocks: {
    "overview.account": {
      kind: "fields",
      rows: {
        key: { value: ({ key: own }: Carrier) => own },
        connection: {
          value: ({ providerKey }: Carrier, { words }: Reading) =>
            words("carrier-provider", { key: providerKey }),
        },
        order: { value: ({ sortOrder }: Carrier) => sortOrder },
        on: { value: ({ enabled }: Carrier) => enabled },
      },
    },
    "overview.settings-in-the-clear": { kind: "custom", Component: CarrierSettings },
    "overview.secrets": { kind: "custom", Component: CarrierSecrets },
  },
};

const carrierValues = (one: Carrier): FormValues => ({
  name: one.name,
  key: one.key,
  providerKey: one.providerKey,
  sortOrder: one.sortOrder ?? null,
  enabled: one.enabled,
  settings: settingRows(one.settings),
});

const carrierBody = (values: FormValues): Body<"createShippingCarrier"> => ({
  name: text(values.name),
  key: text(values.key),
  ...(text(values.providerKey) ? { providerKey: text(values.providerKey) } : {}),
  ...(number(values.sortOrder) === null ? {} : { sortOrder: number(values.sortOrder)! }),
  enabled: values.enabled === true,
  settings: settingsOf(values.settings),
});

const carrierForm: FormBinding<Carrier> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    key,
    provider: {
      name: "providerKey",
      choices: {
        operation: listShippingCarriers,
        pick: (answer: Answer<"listShippingCarriers">) => answer.providers,
        choice: (provider: string, _page: unknown, _about: unknown, { words }: Reading) => ({
          value: provider,
          label: words("carrier-provider", { key: provider }),
        }),
      },
    },
    order: { name: "sortOrder" },
    on: { name: "enabled" },
    settings: {
      name: "settings",
      control: SETTINGS,
      // The provider chosen, new or not, draws its declared settings as their own
      // controls. What the carrier already holds is kept even where the provider
      // does not declare it, so a save sends it back as it was.
      follows: true,
      config: (_reading, about: Carrier | undefined, values) => ({
        provider: text(values.providerKey) || about?.providerKey,
        held: Object.keys(about?.settings ?? {}),
      }),
    },
  },
  initial: { settings: [], enabled: true },
  request: (values) => ({ body: carrierBody(values) }),
  // Its secrets are given there.
  after: ({ carrier: made }: Answer<"createShippingCarrier">, tools) =>
    made ? tools.go("carrier", { id: made.id }) : tools.go("hub"),
  edit: {
    source: oneCarrier,
    operation: updateShippingCarrier,
    name: ({ name }) => name,
    initial: carrierValues,
    request: (values, _page, one) => ({
      params: { id: one.id },
      body: changedOnly(
        carrierBody(carrierValues(one)),
        carrierBody(values),
        "name",
      ) satisfies Body<"updateShippingCarrier">,
    }),
    title: "edit-carrier",
    submit: "save",
    toast: "carrier-saved",
  },
};

const newZone: FormDialogBinding<undefined> = {
  kind: "form",
  fields: zoneFields,
  request: (values) => ({ body: zoneBody(values) }),
};

const rate: FormDialogBinding<Rate> = {
  kind: "form",
  fields: {
    amount: {
      name: "amountMinor",
      config: (_reading, { currencyCode }: Rate) => ({ unit: currencyCode }),
    },
  },
  initial: ({ amountMinor, currencyCode }) => ({
    amountMinor: minorToMajorUnits(amountMinor, currencyCode),
  }),
  request: (values, _page, { currencyCode, id }) => ({
    params: { id },
    body: {
      amountMinor: majorToMinorUnits(number(values.amountMinor) ?? 0, currencyCode),
      currencyCode,
    } satisfies Body<"updateShippingRate">,
  }),
};

const newSlot: FormDialogBinding<Method> = {
  kind: "form",
  fields: slotFields,
  initial: () => ({ enabled: true }),
  request: (values, _page, { id }) => ({
    params: { methodId: id },
    body: {
      ...(text(values.label) ? { label: text(values.label) } : {}),
      capacity: number(values.capacity) ?? 1,
      startTime: text(values.startTime),
      endTime: text(values.endTime),
      ...(weekdaysOf(values.weekdays).length > 0 ? { weekdays: weekdaysOf(values.weekdays) } : {}),
      enabled: values.enabled === true,
    } satisfies Body<"addShippingMethodSlot">,
  }),
};

/** A method switched on or off from its row, with the undo that switches it back. */
const switched = (enabled: boolean): ActionBinding<Method> => ({
  when: (one) => isOn(one) !== enabled,
  request: ({ id }) => ({
    params: { id },
    body: { enabled } satisfies Body<"updateShippingMethod">,
  }),
  undo: ({ id }) => ({
    params: { id },
    body: { enabled: !enabled } satisfies Body<"updateShippingMethod">,
  }),
});

export const binding: PageBinding = {
  views: {
    hub: { kind: "custom", Component: Hub },
    method,
    methodForm,
    zoneForm,
    carrier,
    carrierForm,
  },
  actions: {
    // From the list's switch, at once and undone from its toast. The method's own
    // page asks first, in its dialog, before switching it off.
    "switch-off": switched(false) as ActionBinding<unknown>,
    "switch-on": switched(true) as ActionBinding<unknown>,
    "slot-off": {
      when: isOn,
      request: ({ id }: Slot) => ({
        params: { slotId: id },
        body: { enabled: false } satisfies Body<"updateShippingSlot">,
      }),
    },
  },
  dialogs: {
    disableMethod: {
      kind: "confirm",
      request: ({ id }: Method) => ({
        params: { id },
        body: { enabled: false } satisfies Body<"updateShippingMethod">,
      }),
    },
    deleteMethod: {
      kind: "confirm",
      request: ({ id }: Method) => ({ params: { id } }),
      typed: ({ key: own }: Method) => own,
      // From its own page there is nothing left to stand on.
      after: (_answer, tools, _record, page) => {
        if (page.id) tools.go("hub");
      },
    },
    newZone,
    deleteZone: { kind: "custom", Component: DeleteZoneDialog },
    newRate: { kind: "custom", Component: NewRateDialog },
    rate,
    deleteRate: { kind: "confirm", request: ({ id }: Rate) => ({ params: { id } }) },
    window: { kind: "custom", Component: WindowDialog },
    deleteWindow: {
      kind: "confirm",
      request: (_record, { id }) => ({ params: { methodId: id! } }),
    },
    newSlot,
    slot: { kind: "custom", Component: SlotDialog },
    deleteSlot: {
      kind: "confirm",
      request: ({ id }: Slot) => ({ params: { slotId: id } }),
      typed: ({ label, startTime }: Slot) => label?.trim() || startTime,
    },
    deleteCarrier: { kind: "custom", Component: DeleteCarrierDialog },
    secrets: { kind: "custom", Component: SecretsDialog },
  },
};
