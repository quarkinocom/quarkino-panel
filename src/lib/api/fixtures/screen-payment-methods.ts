import {
  createPaymentMethod,
  getPaymentMethod,
  listPaymentMethods,
  restorePaymentMethod,
  trashPaymentMethod,
  updatePaymentMethod,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Method = Answer<"getPaymentMethod">["method"];

const method = (id: string, key: string, title: string, more: Partial<Method> = {}): Method => ({
  id,
  key,
  title,
  providerKey: "offline",
  enabled: true,
  isOffline: true,
  currencyCodes: ["IRR"],
  credentialFields: [],
  description: null,
  displayTitle: null,
  deletedAt: null,
  sortOrder: 1,
  transactionCount: 40,
  createdAt: "2026-10-04T08:00:00.000Z",
  updatedAt: "2026-10-04T08:00:00.000Z",
  ...more,
});

/** Invented methods: nothing here is a real bank or gateway. */
const seed = (): Method[] => [
  method("pm_gateway", "online-gateway", "Online payment gateway", {
    providerKey: "redirect",
    isOffline: false,
    currencyCodes: [],
    credentialFields: ["merchantId"],
    settings: { mode: "live", retries: 3 },
    transactionCount: 1284,
    sortOrder: 1,
  }),
  method("pm_card", "card", "Bank card", {
    providerKey: "card",
    isOffline: false,
    enabled: false,
    sortOrder: 2,
    transactionCount: 312,
  }),
  method("pm_transfer", "bank-transfer", "Bank transfer", {
    displayTitle: "Transfer to the shop’s account",
    description: "Pay into the account on the invoice, then send the receipt.",
    currencyCodes: ["IRR", "eur"],
    sortOrder: 3,
  }),
  method("pm_old", "old-card-to-card", "Old card-to-card", {
    deletedAt: "2026-11-30T08:00:00.000Z",
    enabled: false,
  }),
];

export function paymentMethodAnswers(): FixtureAnswer[] {
  let methods = seed();
  let made = 0;
  const find = (id: string | undefined) => methods.find((one) => one.id === id);
  const missing = () =>
    refuse(404, "NOT_FOUND", "payments.method_not_found", "There is no such payment method.");
  const keep = (next: Method): Method => {
    methods = methods.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const taken = (key: unknown, except?: string) =>
    typeof key === "string" && methods.some((one) => one.key === key && one.id !== except);
  const keyTaken = () =>
    refuse(
      409,
      "CONFLICT",
      "payments.method_key_taken",
      "Another method has this key, maybe in the trash.",
    );

  return [
    [
      listPaymentMethods,
      ({ query }) => {
        const wanted = query.q?.toLowerCase();
        const found = methods
          .filter((one) => (query.trashed === "true" ? Boolean(one.deletedAt) : !one.deletedAt))
          .filter((one) => query.offline === undefined || String(one.isOffline) === query.offline)
          .filter((one) => !wanted || `${one.key} ${one.title}`.toLowerCase().includes(wanted));
        return ok({
          methods: found,
          providers: [
            {
              key: "offline",
              label: "Offline",
              labelKey: "payment.provider.offline",
              localizedLabel: "Offline",
              credentialFields: [],
              settingFields: null,
            },
            {
              key: "redirect",
              label: "Redirect gateway",
              labelKey: "payment.provider.redirect",
              localizedLabel: "Redirect gateway",
              credentialFields: null,
              settingFields: null,
            },
            {
              key: "card",
              label: "Card",
              labelKey: "payment.provider.card",
              localizedLabel: "Card",
              credentialFields: null,
              settingFields: null,
            },
          ],
          total: found.length,
          page: 1,
          pageSize: Number(query.pageSize ?? 25),
        });
      },
    ],
    [
      getPaymentMethod,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ method: found }) : missing();
      },
    ],
    [
      createPaymentMethod,
      ({ body }) => {
        if (taken(body.key)) return keyTaken();
        made += 1;
        const created = method(`pm_new_${made}`, String(body.key), String(body.title), {
          ...(body as Partial<Method>),
        });
        methods = [...methods, created];
        return ok({ method: created }, 201);
      },
    ],
    [
      updatePaymentMethod,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (taken(body.key, found.id)) return keyTaken();
        const { credentials, ...rest } = body as Partial<Method> & {
          credentials?: Record<string, string>;
        };
        const stored = Object.keys(credentials ?? {});
        return ok({
          method: keep({
            ...found,
            ...rest,
            credentialFields: [...new Set([...(found.credentialFields ?? []), ...stored])],
          }),
        });
      },
    ],
    [
      trashPaymentMethod,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        return ok({ method: keep({ ...found, deletedAt: "2026-12-20T08:00:00.000Z" }) });
      },
    ],
    [
      restorePaymentMethod,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        return ok({ method: keep({ ...found, deletedAt: null }) });
      },
    ],
  ];
}
