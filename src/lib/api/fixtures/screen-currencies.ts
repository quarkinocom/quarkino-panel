import {
  createCurrency,
  getCurrency,
  listCurrencies,
  listCurrencyRates,
  recordCurrencyRate,
  updateCurrency,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Currency = Answer<"getCurrency">;
type Rate = Row<"listCurrencyRates", "rates">;

const separators = { thousandSeparator: ",", decimalSeparator: "." };

/** Real currencies with invented rates. */
const seedCurrencies = (): Currency[] => [
  {
    code: "IRT",
    name: "Iranian toman",
    symbol: "تومان",
    symbolPosition: "AFTER",
    minorUnit: 0,
    roundingMode: "HALF_UP",
    isActive: true,
    isDefault: true,
    sortOrder: 0,
    thousandSeparator: "٬",
    decimalSeparator: null,
  },
  {
    code: "USD",
    name: "US dollar",
    symbol: "$",
    symbolPosition: "BEFORE",
    minorUnit: 2,
    roundingMode: "HALF_EVEN",
    isActive: true,
    isDefault: false,
    sortOrder: 1,
    ...separators,
  },
  {
    code: "EUR",
    name: "Euro",
    symbol: "€",
    symbolPosition: "BEFORE",
    minorUnit: 2,
    roundingMode: "HALF_UP",
    isActive: true,
    isDefault: false,
    sortOrder: 2,
    ...separators,
  },
  {
    code: "AED",
    name: "UAE dirham",
    symbol: "AED",
    symbolPosition: "AFTER",
    minorUnit: 2,
    roundingMode: "HALF_UP",
    isActive: false,
    isDefault: false,
    sortOrder: 3,
    ...separators,
  },
];

const seedRates = (): Rate[] =>
  [
    ["USD", "IRT", "61250.00", "2026-10-04T08:00:00.000Z"],
    ["USD", "IRT", "60800.00", "2026-10-01T08:00:00.000Z"],
    ["USD", "EUR", "0.9213", "2026-10-01T08:00:00.000Z"],
    ["EUR", "IRT", "66480.00", "2026-10-04T08:00:00.000Z"],
  ].map(([fromCode, toCode, rate, effectiveAt], index) => ({
    id: `rate_${index + 1}`,
    fromCode: fromCode!,
    toCode: toCode!,
    rate: rate!,
    effectiveAt: effectiveAt!,
    source: index === 2 ? "ecb" : "manual",
  }));

export function currencyAnswers(): FixtureAnswer[] {
  let currencies = seedCurrencies();
  const rates = seedRates();

  const missing = () =>
    refuse(404, "NOT_FOUND", "currency.not_found", "There is no such currency.");
  const conflict = (key: string, message: string) => refuse(409, "CONFLICT", key, message);

  /** Puts one in, and moves the default to it where it asks to be that. */
  const keep = (next: Currency): Currency => {
    const known = currencies.some((one) => one.code === next.code);
    currencies = (
      known ? currencies.map((one) => (one.code === next.code ? next : one)) : [...currencies, next]
    ).map((one) => (next.isDefault && one.code !== next.code ? { ...one, isDefault: false } : one));
    return next;
  };

  return [
    [listCurrencies, (request) => paged("currencies", currencies, request)],
    [
      getCurrency,
      ({ params }) => {
        const found = currencies.find((one) => one.code === params.code);
        return found ? ok(found) : missing();
      },
    ],
    [
      createCurrency,
      ({ body }) => {
        if (currencies.some((one) => one.code === body.code)) {
          return conflict("currency.already_exists", "A currency with this code already exists.");
        }
        return ok(
          keep({
            minorUnit: 2,
            roundingMode: "HALF_UP",
            symbolPosition: "BEFORE",
            isActive: true,
            isDefault: false,
            sortOrder: currencies.length,
            ...(body as Pick<Currency, "code" | "name" | "symbol"> & Partial<Currency>),
          }),
          201,
        );
      },
    ],
    [
      updateCurrency,
      ({ params, body }) => {
        const found = currencies.find((one) => one.code === params.code);
        if (!found) return missing();
        if (found.isDefault && body.isActive === false) {
          return refuse(
            409,
            "CONFLICT",
            "currency.in_use",
            "This currency is still in use: the default currency, 3 order(s). Change those first.",
            {
              uses: [
                { use: "default", count: 1 },
                { use: "orders", count: 3 },
              ],
            },
          );
        }
        return ok(keep({ ...found, ...(body as Partial<Currency>) }));
      },
    ],
    [
      listCurrencyRates,
      (request) =>
        paged(
          "rates",
          rates.filter(
            ({ fromCode, toCode }) =>
              fromCode === request.params.code &&
              (!request.query.to || toCode === request.query.to),
          ),
          request,
        ),
    ],
    [
      recordCurrencyRate,
      ({ params, body }) => {
        if (!currencies.some((one) => one.code === params.code)) return missing();
        const rate: Rate = {
          id: `rate_${rates.length + 1}`,
          fromCode: params.code!,
          toCode: String(body.toCode),
          rate: String(body.rate),
          effectiveAt: String(body.effectiveAt ?? new Date().toISOString()),
          source: "manual",
        };
        rates.unshift(rate);
        return ok(rate, 201);
      },
    ],
  ];
}
