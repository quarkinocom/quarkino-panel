import {
  getCustomerTaxProfile,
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
  CalloutBlockBinding,
  Chip,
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

import { shippedName } from "@/lib/pages/shipped";

import { pickUser } from "../users/pick";
import { nameOf } from "../users/users";
import { ComponentsBlock } from "./ComponentsBlock";
import { SHIPPED_CLASSES, SHIPPED_ZONES } from "./shipped";
import { percent } from "./percent";

type Rate = Row<"listTaxRates", "rates">;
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

const KINDS = ["STANDARD", "REDUCED", "ZERO", "EXEMPT"] as const;
const PART_KINDS = ["ADD_ON", "WITHHOLDING"] as const;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);
const moment = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

/** Neither a rate nor a zone has a get-one that is not experimental: each is read out of its list. */
const WHOLE_LIST = { pageSize: "100" };

const rateWith = (idOf: (page: Readonly<Record<string, string>>) => string | undefined) =>
  ({
    operation: listTaxRates,
    query: () => WHOLE_LIST,
    pick: (answer: Answer<"listTaxRates">, page) => {
      const id = idOf(page);
      return id === undefined ? undefined : answer.rates.find((rate) => rate.id === id);
    },
  }) satisfies RecordSource<Rate>;

const thisRate = rateWith((page) => page.id);
const rateToFollow = rateWith((page) => page.from);

const thisZone: RecordSource<Zone> = {
  operation: listTaxZones,
  query: () => WHOLE_LIST,
  pick: (answer: Answer<"listTaxZones">, page) => answer.zones.find((zone) => zone.id === page.id),
};

const day = (value: string, { locale }: Reading) => formatDate(value, { locale });

const period = (rate: Rate, reading: Reading) => {
  const from = day(rate.validFrom, reading);
  return rate.validTo
    ? reading.words("period-between", { from, until: day(rate.validTo, reading) })
    : reading.words("period-from", { from });
};

const standing = (rate: Rate, { words }: Reading): Chip => {
  const now = Date.now();
  if (rate.isActive === false) return { label: words("rate-off"), tone: "neutral" };
  if (Date.parse(rate.validFrom) > now) return { label: words("scheduled"), tone: "info" };
  if (rate.validTo && Date.parse(rate.validTo) <= now)
    return { label: words("lapsed"), tone: "neutral" };
  return { label: words("in-force"), tone: "success" };
};

const effective = (rate: Rate, { locale }: Reading) =>
  rate.effectivePercent === undefined ? null : percent(rate.effectivePercent, locale);

const kindOptions = ({ words }: Reading): FieldChoice[] =>
  KINDS.map((kind) => ({ value: kind, label: words(`kind.${kind}`) }));
const partKindOptions = ({ words }: Reading): FieldChoice[] =>
  PART_KINDS.map((kind) => ({ value: kind, label: words(`component.${kind}`) }));

/**
 * A class or a zone, in the panel's word while it keeps its shipped name. A rate
 * carries only their keys, so there a shipped key is named and another is shown as it is.
 */
export const className = (key: string, name: string | undefined, { words }: Reading) =>
  shippedName(words, "class-name", SHIPPED_CLASSES, key, name);
export const zoneName = (key: string, name: string | undefined, { words }: Reading) =>
  shippedName(words, "zone-name", SHIPPED_ZONES, key, name);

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

/** The tables read their own pages; the page itself reads the zones to look for a second default. */
const hub: RecordBinding<Answer<"listTaxZones">> = {
  kind: "record",
  source: {
    operation: listTaxZones,
    query: () => WHOLE_LIST,
    pick: (answer: Answer<"listTaxZones">) => answer,
  },
  blocks: {
    "rates.rates": rates,
    "classes.tax-classes": taxClasses,
    "zones.two-default-zones": {
      kind: "callout",
      when: (answer) => answer.zones.filter((zone) => zone.isDefault).length > 1,
      values: (answer) => ({
        names: answer.zones
          .filter((zone) => zone.isDefault)
          .map((zone) => zone.name)
          .join(" · "),
      }),
    } satisfies CalloutBlockBinding<Answer<"listTaxZones">>,
    "zones.tax-zones": taxZones,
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
  def: { name: "isDefault" },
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
};

const classFields: FieldBindings = {
  key: { name: "key", rules: { maxLength: 64 } },
  name: { name: "name", rules: { maxLength: 200 } },
  kind: { name: "kind", options: kindOptions },
  order: { name: "sortOrder" },
  def: { name: "isDefault" },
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
  fields: classFields,
  initial: (one) => ({
    key: one.key,
    name: one.name,
    kind: one.kind,
    sortOrder: one.sortOrder ?? 0,
    isDefault: one.isDefault,
  }),
  request: (values, _page, one) => ({
    params: { id: one.id },
    body: {
      name: text(values.name),
      isDefault: values.isDefault === true,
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

/** A rate that is already off or over has nothing left to end. */
const running: ActionBinding<Rate> = { when: (rate) => rate.isActive !== false };

/** One customer's tax details, by the user the address names. */
const thisProfile: RecordSource<Profile> = {
  operation: getCustomerTaxProfile,
  params: ({ userId }) => ({ userId: userId! }),
  pick: ({ profile }: Answer<"getCustomerTaxProfile">) => profile,
};

const SOURCES = new Set(["format", "vies", "manual"]);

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
          value: ({ vatIdValidationSource: source }: Profile, { words }) =>
            source && SOURCES.has(source) ? words(`source-${source}`) : source,
        },
        "checked-on": {
          value: ({ vatIdValidatedAt }: Profile, reading) =>
            vatIdValidatedAt ? day(vatIdValidatedAt, reading) : null,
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

const profileDialog: FormDialogBinding<Profile> = {
  kind: "form",
  fields: {
    biz: { name: "isBusiness" },
    bname: { name: "businessName", rules: { maxLength: 200 } },
    vat: { name: "vatId", rules: { maxLength: 32 } },
    exempt: { name: "taxExempt" },
    ref: { name: "exemptionReference", rules: { maxLength: 120 } },
    until: { name: "exemptionValidUntil" },
    note: { name: "exemptionNote", rules: { maxLength: 500 } },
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

export const binding: PageBinding = {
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
    // The server refuses the default zone, so it is not offered.
    delete: { when: (zone: Zone) => !zone.isDefault } as ActionBinding<unknown>,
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
    profile: profileDialog as FormDialogBinding<unknown>,
    confirmVat: confirmVat as FormDialogBinding<unknown>,
    deleteZone: deleteZone as ConfirmDialogBinding<unknown>,
  },
};
