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
  configured: true,
  missingFields: [],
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

type Provider = NonNullable<Answer<"listPaymentMethods">["providers"]>[number];
type Field = NonNullable<Provider["credentialFields"]>[number];

/** A declared field, as core's payment descriptors word it in English. */
const field = (
  key: string,
  group: "credential" | "setting",
  label: string,
  more: Partial<Field> = {},
): Field => ({
  key,
  labelKey: `payment.${group}.${key}`,
  label,
  required: group === "credential",
  type: "text",
  ...more,
});

const callback = () =>
  field("callback_url", "setting", "Return address (leave empty for this instance's own)", {
    required: false,
    type: "url",
  });
const sandbox = field("sandbox", "setting", "Use the gateway's test environment", {
  type: "boolean",
});

/** What each gateway has to be told first, as core declares it. Stripe does not say. */
const REGISTRATIONS: Readonly<Record<string, string[]>> = {
  offline: [],
  zarinpal: ["server_ip", "callback_domain"],
  zibal: ["server_ip", "callback_domain"],
  mellat: ["server_ip", "callback_domain"],
  pasargad: ["server_ip", "callback_domain"],
  irankish: ["server_ip"],
};

const provider = (
  key: string,
  label: string,
  credentialFields: Field[] | null,
  settingFields: Field[] | null,
): Provider => ({
  key,
  label,
  labelKey: `payment.provider.${key}`,
  localizedLabel: label,
  credentialFields,
  settingFields,
  registrations: REGISTRATIONS[key] ?? null,
  // Of these, a person pays back what the gateways of Iran took.
  supportsRefund: key === "stripe" || key === "offline",
});

/**
 * The providers as core declares them (`src/services/payments/providers/*.provider.ts`
 * and the payments module's descriptor messages): the keys, the field keys and
 * types are core's own. Stripe and the offline provider declare nothing.
 */
export const PAYMENT_PROVIDERS: Provider[] = [
  provider("stripe", "Stripe", null, null),
  provider("offline", "Offline payment", null, null),
  provider(
    "zarinpal",
    "ZarinPal",
    [field("merchant_id", "credential", "Merchant ID")],
    [callback(), sandbox],
  ),
  provider(
    "zibal",
    "Zibal",
    [field("merchant", "credential", "Merchant code")],
    [callback(), sandbox],
  ),
  provider(
    "mellat",
    "Behpardakht Mellat",
    [
      field("terminal_id", "credential", "Terminal ID"),
      field("username", "credential", "Username"),
      field("password", "credential", "Password"),
    ],
    [callback()],
  ),
  provider(
    "pasargad",
    "Pasargad Electronic Payment (PEP)",
    [
      field("username", "credential", "Username"),
      field("password", "credential", "Password"),
      field("terminal_number", "credential", "Terminal number"),
    ],
    [
      callback(),
      field("service_url", "setting", "Service address (the one issued with your terminal)", {
        required: false,
        type: "url",
      }),
    ],
  ),
  provider(
    "irankish",
    "Iran Kish (IKC)",
    [
      field("terminal_id", "credential", "Terminal ID"),
      field("password", "credential", "Password"),
      field("acceptor_id", "credential", "Acceptor ID"),
      field("rsa_public_key", "credential", "The gateway's RSA public key (PEM)", {
        type: "multiline",
      }),
    ],
    [callback()],
  ),
];

/** Whether a method has what its provider requires, and what it lacks, as core works it out. */
const judged = (one: Method): Method => {
  const own = PAYMENT_PROVIDERS.find(({ key }) => key === one.providerKey);
  const missingFields = [
    ...(own?.credentialFields ?? [])
      .filter(({ key, required }) => required && !one.credentialFields?.includes(key))
      .map(({ key }) => `credentials.${key}`),
    ...(own?.settingFields ?? [])
      .filter(({ key, required }) => required && !one.settings?.[key])
      .map(({ key }) => `settings.${key}`),
  ];
  return { ...one, missingFields, configured: own !== undefined && missingFields.length === 0 };
};

/** Invented methods over those providers: no merchant, terminal or address here is real. */
const seed = (): Method[] => [
  method("pm_zarinpal", "zarinpal", "ZarinPal", {
    providerKey: "zarinpal",
    isOffline: false,
    currencyCodes: ["IRT"],
    credentialFields: ["merchant_id"],
    settings: { callback_url: "https://shop.example.test/pay/return", sandbox: true },
    transactionCount: 1284,
    sortOrder: 1,
  }),
  method("pm_mellat", "mellat", "Bank card (Mellat)", {
    providerKey: "mellat",
    isOffline: false,
    enabled: false,
    currencyCodes: ["IRR"],
    // The password was never entered, so a payer is not offered it.
    credentialFields: ["terminal_id", "username"],
    settings: {},
    sortOrder: 2,
    transactionCount: 312,
  }),
  method("pm_pasargad", "pasargad", "Pasargad terminal", {
    providerKey: "pasargad",
    isOffline: false,
    currencyCodes: ["IRR"],
    credentialFields: ["username", "password", "terminal_number"],
    settings: { service_url: "https://pep.example.test/terminal-7", retries: 3 },
    sortOrder: 3,
    transactionCount: 58,
  }),
  method("pm_second", "second-gateway", "Second gateway", {
    providerKey: "zarinpal",
    isOffline: false,
    currencyCodes: [],
    settings: {},
    sortOrder: 5,
    transactionCount: 0,
  }),
  method("pm_transfer", "bank-transfer", "Bank transfer", {
    displayTitle: "Transfer to the shop’s account",
    description: "Pay into the account on the invoice, then send the receipt.",
    currencyCodes: ["IRR", "eur"],
    sortOrder: 4,
  }),
  method("pm_old", "old-card-to-card", "Old card-to-card", {
    deletedAt: "2026-11-30T08:00:00.000Z",
    enabled: false,
  }),
];

/** A write's credentials as the server keeps them: the names are read back, never the values. */
const stored = (credentials: unknown, before: readonly string[] = []) => [
  ...new Set([
    ...before,
    ...Object.entries((credentials ?? {}) as Record<string, unknown>).flatMap(([name, value]) =>
      typeof value === "string" && value !== "" ? [name] : [],
    ),
  ]),
];

export function paymentMethodAnswers(): FixtureAnswer[] {
  let methods = seed().map(judged);
  let made = 0;
  const find = (id: string | undefined) => methods.find((one) => one.id === id);
  const missing = () =>
    refuse(404, "NOT_FOUND", "payment.method_not_found", "Payment method not found.");
  const keep = (next: Method): Method => {
    const whole = judged(next);
    methods = methods.map((one) => (one.id === next.id ? whole : one));
    return whole;
  };
  const taken = (key: unknown, except?: string) =>
    typeof key === "string" && methods.some((one) => one.key === key && one.id !== except);
  const keyTaken = () =>
    refuse(
      409,
      "CONFLICT",
      "payment.method_key_exists",
      "A payment method with that key already exists.",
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
          providers: PAYMENT_PROVIDERS,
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
        const { credentials, ...rest } = body as Partial<Method> & { credentials?: unknown };
        const created = judged(
          method(`pm_new_${made}`, String(body.key), String(body.title), {
            ...rest,
            credentialFields: stored(credentials),
          }),
        );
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
        // An empty credential keeps the one stored, as the server's merge does.
        return ok({
          method: keep({
            ...found,
            ...rest,
            credentialFields: stored(credentials, found.credentialFields ?? []),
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
