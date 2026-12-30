import {
  getCustomerTaxProfile,
  getTaxRate,
  getTaxZone,
  getUser,
  listTaxClasses,
  listTaxRates,
  listTaxZones,
  updateTaxRate,
  updateTaxZone,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBindings,
  FieldChoice,
  FormBinding,
  FormDialogBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { pickUser } from "../users/pick";
import { nameOf } from "../users/users";
import { ComponentsBlock } from "./ComponentsBlock";
import { ClassInUseDialog } from "./ClassInUseDialog";
import { percent } from "./percent";
import { AllGaps, OwnGap, Periods } from "./rate-gaps";
import { className, zoneName, type Rate } from "./rates";
import { period, standing } from "./standing";
import { TaxCheck } from "./TaxCheck";
import { ValidateDialog } from "./ValidateDialog";
import { sourceName } from "./vat-source";

type TaxClass = Row<"listTaxClasses", "classes">;
type Zone = Row<"listTaxZones", "zones">;
type Part = Rate["components"][number];
type RateCreated = Body<"createTaxRate">;
type RateChanges = Body<"updateTaxRate">;
type ClassCreated = Body<"createTaxClass">;
type ClassChanges = Body<"updateTaxClass">;
type ZoneCreated = Body<"createTaxZone">;
type ZoneChanges = Body<"updateTaxZone">;
type Profile = Answer<"getCustomerTaxProfile">["profile"];
type User = Answer<"getUser">["user"];

/** Where the hub asks what would be charged. */
const CHECK = "/commerce/tax?tab=check";

const KINDS = ["STANDARD", "REDUCED", "ZERO", "EXEMPT"] as const;
const PART_KINDS = ["ADD_ON", "WITHHOLDING"] as const;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);
const moment = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

const thisRate: RecordSource<Rate> = { operation: getTaxRate };
const rateToFollow: RecordSource<Rate> = {
  operation: getTaxRate,
  params: ({ from }) => ({ id: from! }),
};
const thisZone: RecordSource<Zone> = { operation: getTaxZone };

const day = (value: string, { locale }: Reading) => formatDate(value, { locale });

const effective = (rate: Rate, { locale }: Reading) =>
  rate.effectivePercent === undefined ? null : percent(rate.effectivePercent, locale);

const kindOptions = ({ words }: Reading): FieldChoice[] =>
  KINDS.map((kind) => ({ value: kind, label: words(`kind.${kind}`) }));
const partKindOptions = ({ words }: Reading): FieldChoice[] =>
  PART_KINDS.map((kind) => ({ value: kind, label: words(`component.${kind}`) }));

const classes: ChoiceSource = {
  operation: listTaxClasses,
  pick: (answer: Answer<"listTaxClasses">) => answer.classes,
  choice: (one: TaxClass, _page, _about, reading) => ({
    value: one.key,
    label: className(one.key, one.name, reading),
  }),
};
const zones: ChoiceSource = {
  operation: listTaxZones,
  pick: (answer: Answer<"listTaxZones">) => answer.zones,
  choice: (one: Zone, _page, _about, reading) => ({
    value: one.key,
    label: zoneName(one.key, one.name, reading),
  }),
};

const places = (zone: Zone, { words }: Reading) => {
  const parts = [
    zone.countryCodes.length > 0 && words("countries", { count: zone.countryCodes.length }),
    (zone.regionCodes?.length ?? 0) > 0 && words("regions", { count: zone.regionCodes!.length }),
    (zone.postcodePrefixes?.length ?? 0) > 0 &&
      words("prefixes", { count: zone.postcodePrefixes!.length }),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : words("no-places");
};

const rates: TableBlockBinding<Rate> = {
  kind: "table",
  operation: listTaxRates,
  rowId: (rate) => rate.id,
  rowName: (rate) => rate.name,
  rowParams: ({ id }) => ({ id }),
  empty: "no-rates",
  columns: {
    n: {
      value: (rate, reading) => ({
        title: rate.name,
        subtitle: reading.words("rate-sub", {
          class: className(rate.taxClassKey, undefined, reading),
          zone: zoneName(rate.taxZoneKey, undefined, reading),
        }),
      }),
    },
    p: { value: effective },
    w: { value: period },
    s: { value: standing },
  },
  narrowedBy: { key: "classKey", label: "class", all: "any-class", choices: classes },
};

const taxClasses: TableBlockBinding<TaxClass> = {
  kind: "table",
  operation: listTaxClasses,
  rowId: (one) => one.id,
  rowName: (one) => one.name,
  rowParams: ({ id }) => ({ id }),
  empty: "no-classes",
  columns: {
    n: {
      value: (one, reading) => ({
        title: className(one.key, one.name, reading),
        subtitle: one.key,
      }),
    },
    k: { value: (one, { words }) => ({ label: words(`kind.${one.kind}`), tone: "info" }) },
    d: { value: (one) => one.isDefault },
    s: {
      value: (one, { words }) =>
        one.isActive
          ? { label: words("active"), tone: "success" }
          : { label: words("retired"), tone: "neutral" },
    },
    o: { value: (one) => one.sortOrder },
  },
};

/** A zone no rate names goes; the server says so where one does. */
const deleteZone: ConfirmDialogBinding<Zone> = {
  kind: "confirm",
  values: (zone, reading) => ({ name: zoneName(zone.key, zone.name, reading) }),
  request: (zone) => ({ params: { id: zone.id } }),
};

const taxZones: TableBlockBinding<Zone> = {
  kind: "table",
  operation: listTaxZones,
  rowId: (zone) => zone.id,
  rowName: (zone) => zone.name,
  rowParams: ({ id }) => ({ id }),
  empty: "no-zones",
  columns: {
    n: {
      value: (zone, reading) => ({
        title: zoneName(zone.key, zone.name, reading),
        subtitle: zone.key,
      }),
    },
    pl: { value: places },
    p: { value: (zone) => zone.priority },
    d: { value: (zone) => zone.isDefault },
  },
};

/** The tables read their own pages, and the page itself nothing of its own but what is the default. */
const hub: RecordBinding<Answer<"listTaxZones">> = {
  kind: "record",
  source: { operation: listTaxZones, pick: (answer: Answer<"listTaxZones">) => answer },
  blocks: {
    "rates.list": { kind: "custom", Component: AllGaps },
    "rates.rates": rates,
    "classes.callout": { kind: "callout" },
    "classes.tax-classes": taxClasses,
    "zones.one-zone-is-the-default": { kind: "callout" },
    "zones.tax-zones": taxZones,
    "check.what-would-be-charged": { kind: "custom", Component: TaxCheck },
  },
};

const detail: RecordBinding<Rate> = {
  kind: "record",
  source: thisRate,
  title: (rate) => rate.name,
  subtitle: (rate, reading) =>
    reading.words("detail-sub", {
      class: className(rate.taxClassKey, undefined, reading),
      zone: zoneName(rate.taxZoneKey, undefined, reading),
      period: period(rate, reading),
    }),
  chips: (rate, reading) => {
    const share = effective(rate, reading);
    return [
      standing(rate, reading),
      ...(share ? [{ label: share, tone: "neutral" as const }] : []),
    ];
  },
  blocks: {
    "overview.list": { kind: "custom", Component: OwnGap },
    "overview.callout": { kind: "callout" },
    "periods-of-this-class-and-zone.periods": { kind: "custom", Component: Periods },
    "overview.components": { kind: "custom", Component: ComponentsBlock },
    "overview.period-and-choice": {
      kind: "fields",
      rows: {
        class: {
          value: (rate: Rate, reading: Reading) => className(rate.taxClassKey, undefined, reading),
        },
        zone: {
          value: (rate: Rate, reading: Reading) => zoneName(rate.taxZoneKey, undefined, reading),
        },
        from: { value: (rate: Rate, reading: Reading) => day(rate.validFrom, reading) },
        "until-not-included": {
          value: (rate: Rate, reading: Reading) =>
            rate.validTo ? day(rate.validTo, reading) : null,
        },
        priority: { value: (rate: Rate) => rate.priority },
        active: { value: (rate: Rate) => rate.isActive !== false },
      },
    },
    "overview.stats": {
      kind: "stats",
      items: { effective: { value: effective } },
    },
  },
};

/** What a row of the components field holds, by the request's property names. */
const rowOf = (part: Part) => ({
  key: part.key,
  label: part.label ?? "",
  percent: part.percent,
  kind: part.kind ?? "ADD_ON",
  compound: part.compound === true,
  // Not drawn, and carried so that saving does not forget it.
  priority: part.priority,
});

const partsOf = (value: unknown): RateCreated["components"] =>
  (Array.isArray(value) ? (value as Record<string, unknown>[]) : [])
    .filter((row) => text(row.key) !== "")
    .map((row) => ({
      key: text(row.key),
      percent: whole(row.percent) ?? 0,
      ...(text(row.label) ? { label: text(row.label) } : {}),
      ...(row.kind === "ADD_ON" || row.kind === "WITHHOLDING" ? { kind: row.kind } : {}),
      ...(row.compound === true ? { compound: true } : {}),
      ...(whole(row.priority) !== undefined ? { priority: whole(row.priority) } : {}),
    }));

const NEW_PART = { key: "", label: "", percent: undefined, kind: "ADD_ON", compound: false };

const rateFields: FieldBindings = {
  class: { name: "taxClassKey", choices: classes, createOnly: true },
  zone: { name: "taxZoneKey", choices: zones, createOnly: true },
  name: { name: "name", rules: { maxLength: 200 } },
  comp: {
    name: "components",
    rules: { min: 1 },
    newRow: NEW_PART,
    columns: {
      key: { name: "key", ltr: true },
      label: { name: "label" },
      percent: { name: "percent", kind: "number", min: 0, max: 100 },
      kind: { name: "kind", kind: "select", options: partKindOptions },
      compound: { name: "compound", kind: "check" },
    },
  },
  from: { name: "validFrom" },
  to: { name: "validTo" },
  prio: { name: "priority" },
  active: { name: "isActive" },
};

const fresh: FormValues = {
  components: [NEW_PART],
  validFrom: null,
  validTo: null,
  priority: 0,
  isActive: true,
};

const rateForm: FormBinding<Rate> = {
  kind: "form",
  fields: rateFields,
  initial: fresh,
  // `?from=` is how "the next rate" says which one it follows.
  from: (page) => (page.from ? rateToFollow : undefined),
  initialFrom: (from) =>
    from
      ? {
          ...fresh,
          taxClassKey: from.taxClassKey,
          taxZoneKey: from.taxZoneKey,
          components: from.components.map(rowOf),
          // It starts where the other one ends.
          validFrom: from.validTo ?? null,
          priority: from.priority ?? 0,
        }
      : fresh,
  request: (values) => ({
    body: {
      taxClassKey: text(values.taxClassKey),
      taxZoneKey: text(values.taxZoneKey),
      name: text(values.name),
      components: partsOf(values.components),
      isActive: values.isActive !== false,
      ...(moment(values.validFrom) ? { validFrom: moment(values.validFrom) } : {}),
      ...(moment(values.validTo) ? { validTo: moment(values.validTo) } : {}),
      ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
    } satisfies RateCreated,
  }),
  edit: {
    source: thisRate,
    operation: updateTaxRate,
    name: (rate) => rate.name,
    initial: (rate) => ({
      taxClassKey: rate.taxClassKey,
      taxZoneKey: rate.taxZoneKey,
      name: rate.name,
      components: rate.components.map(rowOf),
      validFrom: rate.validFrom,
      validTo: rate.validTo ?? null,
      priority: rate.priority ?? 0,
      isActive: rate.isActive !== false,
    }),
    request: (values, page, rate) => ({
      params: { id: page.id ?? rate.id },
      body: {
        name: text(values.name),
        components: partsOf(values.components),
        isActive: values.isActive !== false,
        ...(moment(values.validFrom) ? { validFrom: moment(values.validFrom) } : {}),
        // Cleared, the rate has no end.
        validTo: moment(values.validTo) ?? null,
        ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
      } satisfies RateChanges,
    }),
    title: "rate-edit-title",
    submit: "save",
    toast: "rate-saved",
  },
  blocks: { "leave-no-gap": { kind: "callout" } },
};

const codes = (value: unknown, upper = false) => [
  ...new Set(
    (Array.isArray(value) ? (value as unknown[]) : [])
      .map((one) => text(one))
      .filter((one) => one !== "")
      .map((one) => (upper ? one.toUpperCase() : one)),
  ),
];

const zoneFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 } },
  key: { name: "key", createOnly: true },
  countries: { name: "countryCodes" },
  regions: { name: "regionCodes" },
  post: { name: "postcodePrefixes" },
  prio: { name: "priority" },
  // The server takes the default off no zone: another is made it instead.
  def: {
    name: "isDefault",
    locked: ({ isDefault }: Zone, { words }) => (isDefault ? words("locked-zone") : null),
  },
};

const zoneForm: FormBinding<Zone> = {
  kind: "form",
  fields: zoneFields,
  request: () => {
    throw new Error("The zone page only ever edits.");
  },
  edit: {
    source: thisZone,
    operation: updateTaxZone,
    name: (zone) => zone.name,
    initial: (zone) => ({
      key: zone.key,
      name: zone.name,
      countryCodes: zone.countryCodes,
      regionCodes: zone.regionCodes ?? [],
      postcodePrefixes: zone.postcodePrefixes ?? [],
      priority: zone.priority,
      isDefault: zone.isDefault,
    }),
    // Each list goes whole: the server replaces what it has.
    request: (values, page, zone) => ({
      params: { id: page.id ?? zone.id },
      body: {
        name: text(values.name),
        countryCodes: codes(values.countryCodes, true),
        regionCodes: codes(values.regionCodes),
        postcodePrefixes: codes(values.postcodePrefixes),
        isDefault: values.isDefault === true,
        ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
      } satisfies ZoneChanges,
    }),
    title: "zone-edit-title",
    submit: "save",
    toast: "zone-saved",
  },
  blocks: { callout: { kind: "callout" } },
};

const classFields: FieldBindings = {
  key: { name: "key", rules: { maxLength: 64 } },
  name: { name: "name", rules: { maxLength: 200 } },
  kind: { name: "kind", options: kindOptions },
  order: { name: "sortOrder" },
  def: {
    name: "isDefault",
    locked: ({ isDefault }: TaxClass, { words }) => (isDefault ? words("locked-class") : null),
  },
};

const kindOf = (value: unknown) => KINDS.find((kind) => kind === value);

const newClass: FormDialogBinding<unknown> = {
  kind: "form",
  fields: classFields,
  initial: () => ({ kind: "STANDARD", sortOrder: 0, isDefault: false }),
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      isDefault: values.isDefault === true,
      ...(kindOf(values.kind) ? { kind: kindOf(values.kind) } : {}),
      ...(whole(values.sortOrder) !== undefined ? { sortOrder: whole(values.sortOrder) } : {}),
    } satisfies ClassCreated,
  }),
};

const editClass: FormDialogBinding<TaxClass> = {
  kind: "form",
  fields: {
    ...classFields,
    act: {
      name: "isActive",
      locked: ({ isDefault }: TaxClass, { words }) => (isDefault ? words("locked-active") : null),
    },
  },
  initial: (one) => ({
    key: one.key,
    name: one.name,
    kind: one.kind,
    sortOrder: one.sortOrder ?? 0,
    isDefault: one.isDefault,
    isActive: one.isActive,
  }),
  request: (values, _page, one) => ({
    params: { id: one.id },
    body: {
      name: text(values.name),
      isDefault: values.isDefault === true,
      isActive: values.isActive !== false,
      ...(kindOf(values.kind) ? { kind: kindOf(values.kind) } : {}),
      ...(whole(values.sortOrder) !== undefined ? { sortOrder: whole(values.sortOrder) } : {}),
    } satisfies ClassChanges,
  }),
};

const newZone: FormDialogBinding<unknown> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 200 } },
    key: { name: "key", rules: { maxLength: 64 } },
    countries: { name: "countryCodes" },
    prio: { name: "priority" },
    def: { name: "isDefault" },
  },
  initial: () => ({ countryCodes: [], priority: 0, isDefault: false }),
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      countryCodes: codes(values.countryCodes, true),
      isDefault: values.isDefault === true,
      ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
    } satisfies ZoneCreated,
  }),
};

const endRate: FormDialogBinding<Rate> = {
  kind: "form",
  fields: { to: { name: "validTo" } },
  initial: (rate) => ({ validTo: rate.validTo ?? null }),
  request: (values, _page, rate) => ({
    params: { id: rate.id },
    body: { validTo: moment(values.validTo) ?? null } satisfies RateChanges,
  }),
};

const offRate: ConfirmDialogBinding<Rate> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id }, body: { isActive: false } satisfies RateChanges }),
};

/** A mistake, gone for good. On its own page there is nothing left to read. */
const deleteRate: ConfirmDialogBinding<Rate> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
  after: (_answer, tools, { id }, page) => {
    if (page.id === id) tools.go("hub");
  },
};

const nameClass = (one: TaxClass, reading: Reading) => ({
  name: className(one.key, one.name, reading),
});

/** Refused while anything names the class, with what does. */
const deleteClass: ConfirmDialogBinding<TaxClass> = {
  kind: "confirm",
  values: nameClass,
  request: ({ id }) => ({ params: { id } }),
  refusals: { "tax.class_in_use": "classInUse" },
};

const retireClass: ConfirmDialogBinding<TaxClass> = {
  kind: "confirm",
  values: nameClass,
  request: ({ id }) => ({ params: { id }, body: { isActive: false } satisfies ClassChanges }),
};

/** A rate that is already off or over has nothing left to end. */
const running: ActionBinding<Rate> = { when: (rate) => rate.isActive !== false };

/** One customer's tax details, by the user the address names. */
const thisProfile: RecordSource<Profile> = {
  operation: getCustomerTaxProfile,
  params: ({ userId }) => ({ userId: userId! }),
  pick: ({ profile }: Answer<"getCustomerTaxProfile">) => profile,
};

const customer: RecordBinding<Profile> = {
  kind: "record",
  source: thisProfile,
  title: (profile, { words }) =>
    profile.businessName
      ? words("customer-title-of", { name: profile.businessName })
      : words("customer-title"),
  chips: (profile, { words }) => [
    ...(profile.isBusiness ? [{ label: words("business"), tone: "info" as const }] : []),
    ...(profile.vatId
      ? [
          profile.vatIdConfirmed
            ? { label: words("number-confirmed"), tone: "success" as const }
            : profile.vatIdValid
              ? { label: words("number-form-only"), tone: "warning" as const }
              : { label: words("number-not-valid"), tone: "danger" as const },
        ]
      : []),
    ...(profile.taxExempt ? [{ label: words("exempt"), tone: "neutral" as const }] : []),
  ],
  blocks: {
    "tax-details.vat-number": {
      kind: "fields",
      rows: {
        number: { value: ({ vatId }: Profile) => vatId },
        "country-of-the-number": { value: ({ vatIdCountry }: Profile) => vatIdCountry },
        "form-valid": { value: ({ vatIdValid }: Profile) => vatIdValid },
        confirmed: { value: ({ vatIdConfirmed }: Profile) => vatIdConfirmed },
        source: {
          value: ({ vatIdValidationSource: source }: Profile, reading) =>
            sourceName(source, reading),
        },
        "checked-on": {
          value: ({ vatIdValidatedAt }: Profile, reading) =>
            vatIdValidatedAt ? day(vatIdValidatedAt, reading) : null,
        },
        "confirmation-note": {
          value: ({ vatIdConfirmationNote }: Profile) => vatIdConfirmationNote,
        },
      },
    },
    "tax-details.exemption": {
      kind: "fields",
      rows: {
        exempt: { value: ({ taxExempt }: Profile) => taxExempt },
        "certificate-reference": { value: ({ exemptionReference }: Profile) => exemptionReference },
        "valid-until": {
          value: ({ exemptionValidUntil }: Profile, reading) =>
            exemptionValidUntil ? day(exemptionValidUntil, reading) : null,
        },
        note: { value: ({ exemptionNote }: Profile) => exemptionNote },
      },
    },
    "tax-details.customer": {
      kind: "fields",
      source: {
        operation: getUser,
        params: ({ userId }) => ({ id: userId! }),
        pick: ({ user }: Answer<"getUser">) => user,
      },
      rows: {
        name: { value: (user: User) => nameOf(user) },
        email: { value: ({ email }: User) => email },
      },
    },
  },
};

/** The customer is found first; the page opens on their tax details. */
const lookup: FormDialogBinding<unknown> = {
  kind: "form",
  fields: { who: pickUser("userId") },
  request: (values) => ({ params: { userId: text(values.userId) } }),
  after: (_answer, tools, values) => tools.go("customer", { userId: text(values.userId) }),
};

const optionalText = (value: unknown) => text(value) || null;

/** The exemption takes a permission of its own, and is sent back unchanged without it. */
const profileDialog = (mayExempt: boolean): FormDialogBinding<Profile> => {
  const locked = (_profile: Profile, { words }: Reading) =>
    mayExempt ? null : words("locked-exemption");
  return {
    kind: "form",
    fields: {
      biz: { name: "isBusiness" },
      bname: { name: "businessName", rules: { maxLength: 200 } },
      vat: { name: "vatId", rules: { maxLength: 32 } },
      exempt: { name: "taxExempt", locked },
      ref: { name: "exemptionReference", rules: { maxLength: 120 }, locked },
      until: { name: "exemptionValidUntil", locked },
      note: { name: "exemptionNote", rules: { maxLength: 500 }, locked },
      reval: { name: "revalidate" },
    },
    // The number is typed only to change it: left empty, the one there is kept.
    initial: (profile) => ({
      isBusiness: profile.isBusiness,
      businessName: profile.businessName ?? "",
      taxExempt: profile.taxExempt,
      exemptionReference: profile.exemptionReference ?? "",
      exemptionValidUntil: profile.exemptionValidUntil?.slice(0, 10) ?? "",
      exemptionNote: profile.exemptionNote ?? "",
      revalidate: false,
    }),
    request: (values, { userId }) => ({
      params: { userId: userId! },
      body: {
        isBusiness: Boolean(values.isBusiness),
        businessName: optionalText(values.businessName),
        ...(text(values.vatId) ? { vatId: text(values.vatId) } : {}),
        taxExempt: Boolean(values.taxExempt),
        exemptionReference: optionalText(values.exemptionReference),
        exemptionValidUntil: optionalText(values.exemptionValidUntil),
        exemptionNote: optionalText(values.exemptionNote),
        ...(values.revalidate ? { revalidate: true } : {}),
      } satisfies Body<"setCustomerTaxProfile">,
    }),
  };
};

const confirmVat: FormDialogBinding<Profile> = {
  kind: "form",
  fields: {
    valid: { name: "valid", values: { "it-is-valid": "yes", "it-is-not-valid": "no" } },
    note: { name: "note", rules: { maxLength: 200 } },
  },
  request: (values, { userId }) => ({
    params: { userId: userId! },
    body: {
      valid: values.valid === "yes",
      note: optionalText(values.note),
    } satisfies Body<"confirmCustomerVatId">,
  }),
};

export const bindingFor = (mayExempt: boolean): PageBinding => ({
  recordName: (record: Rate | TaxClass | Zone | Profile) =>
    "name" in record ? record.name : (record.businessName ?? undefined),
  views: {
    hub,
    rate: detail,
    rateForm,
    zoneForm,
    customer,
  } as PageBinding["views"],
  actions: {
    "next-rate-from-this": {
      query: ({ id }: Rate) => ({ from: id }),
    } as ActionBinding<unknown>,
    "end-on-a-date": running as ActionBinding<unknown>,
    "switch-off": running as ActionBinding<unknown>,
    "confirm-the-number": {
      when: ({ vatId }: Profile) => Boolean(vatId),
    } as ActionBinding<unknown>,
    // The server refuses the default zone and the default class, so neither is offered.
    delete: {
      when: (one: Zone | TaxClass | Rate) => !("isDefault" in one && one.isDefault),
    } as ActionBinding<unknown>,
    retire: {
      when: ({ isActive, isDefault }: TaxClass) => isActive && !isDefault,
    } as ActionBinding<unknown>,
    restore: {
      when: ({ isActive }: TaxClass) => !isActive,
      request: ({ id }: TaxClass) => ({
        params: { id },
        body: { isActive: true } satisfies ClassChanges,
      }),
    } as ActionBinding<unknown>,
    check: { href: () => CHECK } as ActionBinding<unknown>,
    "what-is-this-customer-charged": {
      href: (_profile: unknown, { userId }) =>
        userId ? `${CHECK}&${new URLSearchParams({ userId })}` : CHECK,
    } as ActionBinding<unknown>,
    "rate-ending-alert-setting": { href: () => "/system/settings" } as ActionBinding<unknown>,
    "user-page": {
      href: (_profile: unknown, { userId }) =>
        userId ? `/people/users/${encodeURIComponent(userId)}` : null,
    } as ActionBinding<unknown>,
  },
  dialogs: {
    newClass,
    class: editClass as FormDialogBinding<unknown>,
    newZone,
    endRate: endRate as FormDialogBinding<unknown>,
    offRate: offRate as ConfirmDialogBinding<unknown>,
    lookup,
    deleteRate: deleteRate as ConfirmDialogBinding<unknown>,
    deleteClass: deleteClass as ConfirmDialogBinding<unknown>,
    retireClass: retireClass as ConfirmDialogBinding<unknown>,
    classInUse: { kind: "custom", Component: ClassInUseDialog },
    validate: { kind: "custom", Component: ValidateDialog },
    profile: profileDialog(mayExempt) as FormDialogBinding<unknown>,
    confirmVat: confirmVat as FormDialogBinding<unknown>,
    deleteZone: deleteZone as ConfirmDialogBinding<unknown>,
  },
});

/** The page of whoever may do all of it: the shape every screen's check reads. */
export const binding: PageBinding = bindingFor(true);
