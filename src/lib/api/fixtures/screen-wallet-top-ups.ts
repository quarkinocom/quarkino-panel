import {
  createWalletTopUpProduct,
  getWalletTopUpProduct,
  listWalletTopUpProducts,
  updateWalletTopUpProduct,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Product = Answer<"getWalletTopUpProduct">;

const base = {
  paymentAvailable: true,
  providerAvailable: false,
  providerKey: "none",
  providerProductId: "",
  soldByPayment: true,
  visibility: "listed",
  description: null,
} as const;

/** Invented products. Every figure is in the smallest unit of its currency. */
const seed = (): Product[] => [
  {
    ...base,
    key: "credit-100",
    title: "100,000 credit",
    creditMinor: 100000,
    currencyCode: "IRT",
    priceMinor: 100000,
    priceCurrencyCode: "IRT",
    enabled: true,
    sortOrder: 1,
    createdAt: "2026-10-20T08:00:00.000Z",
    updatedAt: "2026-10-20T08:00:00.000Z",
  },
  {
    ...base,
    key: "credit-500",
    title: "500,000 + bonus",
    creditMinor: 550000,
    currencyCode: "IRT",
    priceMinor: 500000,
    priceCurrencyCode: "IRT",
    enabled: true,
    sortOrder: 2,
    createdAt: "2026-10-21T08:00:00.000Z",
    updatedAt: "2026-10-21T08:00:00.000Z",
  },
  {
    ...base,
    key: "credit-1m",
    title: "1,000,000 credit",
    creditMinor: 1000000,
    currencyCode: "IRT",
    priceMinor: 1000000,
    priceCurrencyCode: "IRT",
    paymentAvailable: false,
    providerKey: "apple",
    providerProductId: "com.example.credit1m",
    enabled: true,
    sortOrder: 3,
    createdAt: "2026-10-23T08:00:00.000Z",
    updatedAt: "2026-10-23T08:00:00.000Z",
  },
  {
    ...base,
    key: "partner-gift",
    title: "Partner gift",
    creditMinor: 200000,
    currencyCode: "IRT",
    priceMinor: 150000,
    priceCurrencyCode: "IRT",
    visibility: "unlisted",
    soldByPayment: false,
    enabled: false,
    sortOrder: 4,
    createdAt: "2026-10-25T08:00:00.000Z",
    updatedAt: "2026-10-25T08:00:00.000Z",
  },
  {
    ...base,
    key: "eur-10",
    title: "10 euro credit",
    creditMinor: 1000,
    currencyCode: "EUR",
    priceMinor: 1150,
    priceCurrencyCode: "USD",
    enabled: true,
    sortOrder: 5,
    createdAt: "2026-11-02T08:00:00.000Z",
    updatedAt: "2026-11-02T08:00:00.000Z",
  },
];

/** The stores a product may be sold through: one connected, one not. */
const STORES = [
  { key: "cafebazaar", label: "Cafe Bazaar", ready: true },
  { key: "myket", label: "Myket", ready: false },
];

export function walletTopUpAnswers(): FixtureAnswer[] {
  let products = seed();

  const missing = () =>
    refuse(404, "NOT_FOUND", "wallet.top_up_product_not_found", "There is no such product.");
  /** On means something can sell it: a payment method that works, or a store that is connected. */
  const sellable = (product: Product) =>
    (product.soldByPayment && product.paymentAvailable) ||
    (product.providerKey !== "none" && product.providerAvailable);
  const unsellable = () =>
    refuse(
      422,
      "UNPROCESSABLE",
      "wallet.top_up_product_unsellable",
      "No payment method or store can sell this product.",
    );

  return [
    [
      listWalletTopUpProducts,
      (request) => {
        const answer = paged("products", products, request);
        return { ...answer, body: { ...(answer.body as object), receiptProviders: STORES } };
      },
    ],
    [
      getWalletTopUpProduct,
      ({ params }) => {
        const found = products.find(({ key }) => key === params.key);
        return found ? ok(found) : missing();
      },
    ],
    [
      createWalletTopUpProduct,
      ({ body }) => {
        const key = String(body.key);
        if (products.some((one) => one.key === key)) {
          return refuse(409, "CONFLICT", "wallet.top_up_key_taken", "This key is taken.");
        }
        const now = "2026-12-21T08:00:00.000Z";
        const product: Product = {
          visibility: "listed",
          soldByPayment: false,
          sortOrder: 0,
          enabled: false,
          providerProductId: "",
          description: null,
          ...(body as object),
          providerKey: String(body.providerKey ?? "none"),
          title: String(body.title ?? key),
          priceCurrencyCode: String(body.priceCurrencyCode ?? body.currencyCode),
          paymentAvailable: true,
          providerAvailable: false,
          createdAt: now,
          updatedAt: now,
        } as Product;
        if (product.enabled && !sellable(product)) return unsellable();
        products = [...products, product];
        return ok(product, 201);
      },
    ],
    [
      updateWalletTopUpProduct,
      ({ params, body }) => {
        const found = products.find(({ key }) => key === params.key);
        if (!found) return missing();
        const next = { ...found, ...(body as object) } as Product;
        if (next.enabled && !sellable(next)) return unsellable();
        products = products.map((one) => (one.key === next.key ? next : one));
        return ok(next);
      },
    ],
  ];
}
