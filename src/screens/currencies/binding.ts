import {
  getCurrency,
  listCurrencies,
  listCurrencyRates,
  updateCurrency,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { currencyName } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { DefaultChangedDialog } from "./DefaultChangedDialog";
import { samplePrice } from "./sample";
import { usesOf } from "./uses";

type Currency = Answer<"getCurrency">;
type Rate = Row<"listCurrencyRates", "rates">;
type Changes = Body<"updateCurrency">;

const active = (currency: Currency) => currency.isActive !== false;
const plain = (currency: Currency) => active(currency) && !currency.isDefault;

const states = (currency: Currency, { words }: Reading): Chip[] => [
  active(currency)
    ? { label: words("active"), tone: "success" }
    : { label: words("inactive"), tone: "neutral" },
  ...(currency.isDefault ? [{ label: words("default"), tone: "info" as const }] : []),
];

const position = (currency: Currency, { words }: Reading) =>
  currency.symbolPosition && words(currency.symbolPosition === "BEFORE" ? "before" : "after");

const ROUNDING = {
  HALF_UP: "half-up",
  HALF_EVEN: "half-even",
  DOWN: "down",
  UP: "up",
} as const satisfies Record<NonNullable<Currency["roundingMode"]>, string>;

/** The rounding mode by its name; one the contract has since added, by its own code. */
const rounding = ({ roundingMode }: Currency, { words }: Reading) => {
  if (!roundingMode) return roundingMode;
  const name = (ROUNDING as Readonly<Record<string, string | undefined>>)[roundingMode];
  return name ? words(`rounding.${name}`) : roundingMode;
};

/** The symbol, and on which side of the amount it is written. */
const symbolSide = ({ symbol, symbolPosition }: Currency, { words }: Reading) =>
  symbol && symbolPosition
    ? words(symbolPosition === "BEFORE" ? "symbol-before" : "symbol-after", { symbol })
    : symbol;

const list: ListBinding<Currency> = {
  kind: "list",
  operation: listCurrencies,
  rowId: (currency) => currency.code,
  rowName: (currency) => currency.name,
  rowParams: ({ code }) => ({ code }),
  filters: {
    state: {
      key: "isActive",
      options: ({ words }) => [
        { value: "true", label: words("active") },
        { value: "false", label: words("inactive") },
      ],
    },
  },
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "active",
      words: "figure-active",
      filter: { key: "isActive", value: "true" },
      tone: "success",
    },
    {
      name: "inactive",
      words: "figure-inactive",
      filter: { key: "isActive", value: "false" },
      tone: "neutral",
    },
  ],
  columns: {
    c: { value: (currency) => currency.code, sort: "code" },
    n: {
      value: (currency, reading) => ({
        title: currency.name,
        subtitle: samplePrice(currency, reading),
      }),
    },
    sym: { value: symbolSide },
    mu: { value: (currency) => currency.minorUnit },
    r: { value: rounding },
    s: { value: states },
  },
};

/** Where a rate came from, in words where the panel has them. */
const SOURCES: readonly string[] = ["manual", "ecb"];
const sourceOf = ({ source }: Rate, { words }: Reading) =>
  source && SOURCES.includes(source) ? words(`source.${source}`) : source;

const rates: TableBlockBinding<Rate> = {
  kind: "table",
  operation: listCurrencyRates,
  rowId: (rate) => rate.id ?? `${rate.toCode} ${rate.effectiveAt}`,
  rowName: (rate) => rate.toCode,
  empty: "no-rates",
  columns: {
    to: { value: (rate) => rate.toCode },
    r: { value: (rate) => rate.rate },
    at: { value: (rate) => rate.effectiveAt, sort: "effectiveAt" },
    src: { value: sourceOf },
  },
  within: "recorded",
  narrowedBy: {
    key: "to",
    label: "to",
    all: "to-any",
    choices: {
      operation: listCurrencies,
      choice: ({ code, name }: Currency, page, _about, reading) =>
        code === page.code ? null : { value: code, label: currencyName(code, name, reading) },
    },
  },
};

const detail: RecordBinding<Currency> = {
  kind: "record",
  source: { operation: getCurrency },
  title: (currency) => currency.name,
  subtitle: (currency) => currency.code,
  chips: states,
  blocks: {
    "rates.rate-history": rates,
    "format.fields": {
      kind: "fields",
      rows: {
        symbol: { value: (currency: Currency) => currency.symbol },
        "symbol-position": { value: position },
        "thousand-separator": { value: (currency: Currency) => currency.thousandSeparator },
        "decimal-separator": { value: (currency: Currency) => currency.decimalSeparator },
        "minor-unit": { value: (currency: Currency) => currency.minorUnit },
        rounding: { value: rounding },
      },
    },
  },
};

const fields: FieldBindings = {
  code: { name: "code", createOnly: true, rules: { minLength: 3, maxLength: 3 } },
  name: { name: "name", rules: { maxLength: 100 } },
  mu: { name: "minorUnit", rules: { min: 0, max: 8 } },
  round: {
    name: "roundingMode",
    values: {
      "half-up-half-up": "HALF_UP",
      "half-even-half-even": "HALF_EVEN",
      "down-down": "DOWN",
      "up-up": "UP",
    },
  },
  sym: { name: "symbol", rules: { maxLength: 8 } },
  pos: { name: "symbolPosition", values: { before: "BEFORE", after: "AFTER" } },
  ts: { name: "thousandSeparator", rules: { maxLength: 4 } },
  ds: { name: "decimalSeparator", rules: { maxLength: 4 } },
  active: { name: "isActive" },
  def: { name: "isDefault" },
};

/** What the form holds, without the choices left open: the server has defaults for those. */
function changes(values: FormValues): Changes {
  const { name, symbol, minorUnit, roundingMode, symbolPosition, isActive, isDefault } =
    values as Changes;
  return {
    name,
    symbol,
    isActive: Boolean(isActive),
    isDefault: Boolean(isDefault),
    ...(typeof minorUnit === "number" && { minorUnit }),
    ...(roundingMode && { roundingMode }),
    ...(symbolPosition && { symbolPosition }),
    // An empty separator is a real choice, and `null` is how it is said.
    thousandSeparator: (values.thousandSeparator as string) || null,
    decimalSeparator: (values.decimalSeparator as string) || null,
  };
}

const form: FormBinding<Currency> = {
  kind: "form",
  fields,
  initial: { isActive: true },
  request: (values) => ({
    body: {
      code: String(values.code).trim().toUpperCase(),
      ...changes(values),
    } as Body<"createCurrency">,
  }),
  after: (created: Currency, tools) => tools.go("detail", { code: created.code }),
  edit: {
    source: { operation: getCurrency },
    operation: updateCurrency,
    name: (currency) => currency.name,
    // Unsaid is active, as the list draws it: a save must not turn it off.
    initial: (currency) => ({ ...currency, isActive: active(currency) }),
    request: (values) => ({ body: changes(values) }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const rate: FormDialogBinding<Currency> = {
  kind: "form",
  fields: {
    to: {
      name: "toCode",
      choices: {
        operation: listCurrencies,
        choice: (row: Currency, _page, about: Currency, reading) =>
          row.code === about.code
            ? null
            : { value: row.code, label: currencyName(row.code, row.name, reading) },
      },
    },
    // Exact decimal text, as the contract keeps it: never through a number.
    rate: { name: "rate", rules: { pattern: "^[0-9]+(\\.[0-9]+)?$" } },
    at: { name: "effectiveAt" },
  },
  request: ({ toCode, rate: exact, effectiveAt }, _page, currency) => ({
    params: { code: currency.code },
    body: {
      toCode,
      rate: exact,
      ...(effectiveAt ? { effectiveAt } : {}),
    } as Body<"recordCurrencyRate">,
  }),
};

export const binding: PageBinding = {
  recordName: (currency: Currency) => currency.name,
  views: { list, detail, form },
  actions: {
    deactivate: { when: plain },
    "make-default": { when: plain },
  },
  dialogs: {
    rate,
    deactivate: {
      kind: "confirm",
      request: ({ code }: Currency) => ({
        params: { code },
        body: { isActive: false } satisfies Changes,
      }),
      leads: (error, _currency, reading) => usesOf(error, reading),
    },
    defaultChanged: { kind: "custom", Component: DefaultChangedDialog },
    default: {
      kind: "confirm",
      request: ({ code }: Currency) => ({
        params: { code },
        body: { isDefault: true } satisfies Changes,
      }),
      // A colleague made another one the default at the same moment.
      refusals: { "currency.default_changed": "defaultChanged" },
    },
  },
};
