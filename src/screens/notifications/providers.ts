import type { ConfigField, Kind } from "./notifications";

/**
 * The providers Quarkino Core declares, each with the fields it asks for.
 *
 * The contract names a provider's fields only on a channel that exists
 * (`configFields`), and leaves out what each field must look like. Both are
 * read here from the providers' own declarations in Quarkino Core
 * (`src/services/notifications/providers/*.provider.ts` and
 * `src/services/chat-bots/provider.ts`), so a provider with no channel yet still
 * has a form. Where a channel exists, the server's own list decides which fields
 * there are; this only says how each is drawn.
 *
 * `INBOX` is left out: it declares no fields, and the server makes no channel of
 * a provider that declares none.
 */

/** How a field is drawn, past what its declared type says. */
export interface FieldHint {
  /** `text` is free words in either script; `latin` an address, a code or a key. */
  control?: "text" | "latin" | "email" | "select" | "currency" | "money" | "multiline";
  /** The shape the server holds the value to, from the provider's declaration. */
  pattern?: string;
  /** For a `select`: the values, whose words are `option.<field>.<value>`. */
  options?: readonly string[];
  min?: number;
  max?: number;
  /** What a new channel starts with. */
  initial?: string | number;
  /** The field has words of its own under `hint.<field>`. */
  hint?: true;
  /** It has an example under `example.<field>`. */
  example?: true;
  /** The stored secret belongs to this value: changing it asks for the secret again. */
  scopesSecret?: true;
  /** For a `money` field: the currency when none is chosen, as the provider has it. */
  currency?: string;
}

export interface Provider {
  type: string;
  kind: Kind;
  fields: readonly ConfigField[];
  hints: Readonly<Record<string, FieldHint>>;
}

const field = (
  name: string,
  type: ConfigField["type"],
  required: boolean,
  more: Partial<ConfigField> = {},
): ConfigField => ({ name, type, required, ...more });

const PRICE: Record<string, FieldHint> = {
  pricePerMessageMinor: { control: "money", min: 0, hint: true },
  currencyCode: { control: "currency", pattern: "^[A-Z]{3}$", hint: true },
};

export const PROVIDERS: readonly Provider[] = [
  {
    type: "EMAIL_SMTP",
    kind: "email",
    fields: [
      field("host", "string", true),
      field("port", "number", true),
      field("user", "string", true),
      field("password", "string", true, { secret: true }),
      field("fromEmail", "string", true, { identity: true }),
      field("fromName", "string", false, { identity: true }),
      field("replyTo", "string", false, { identity: true }),
    ],
    hints: {
      host: { control: "latin", example: true, scopesSecret: true },
      port: { min: 1, max: 65535, initial: 587, hint: true },
      user: { control: "latin", scopesSecret: true },
      fromEmail: { control: "email" },
      fromName: { control: "text", hint: true },
      replyTo: { control: "email" },
    },
  },
  {
    type: "SMS_IPPANEL",
    kind: "sms",
    fields: [
      field("apiKey", "string", true, { secret: true }),
      field("fromNumber", "string", true, { identity: true }),
      field("pricePerMessageMinor", "number", false),
      field("currencyCode", "string", false),
    ],
    hints: {
      apiKey: { hint: true },
      fromNumber: {
        control: "latin",
        pattern: "^\\+[1-9][A-Za-z0-9]{3,20}$",
        hint: true,
        example: true,
      },
      ...PRICE,
      pricePerMessageMinor: { ...PRICE.pricePerMessageMinor, currency: "IRR" },
    },
  },
  {
    type: "SMS_TWILIO",
    kind: "sms",
    fields: [
      field("accountSid", "string", true),
      field("authToken", "string", true, { secret: true }),
      field("fromNumber", "string", true, { identity: true }),
      field("pricePerMessageMinor", "number", false),
      field("currencyCode", "string", false),
      field("webhookSecret", "string", false, { secret: true }),
    ],
    hints: {
      accountSid: {
        control: "latin",
        pattern: "^AC[0-9a-fA-F]{32}$",
        hint: true,
        scopesSecret: true,
      },
      fromNumber: { control: "latin", pattern: "^\\+[1-9]\\d{6,14}$", hint: true, example: true },
      webhookSecret: { hint: true },
      ...PRICE,
      pricePerMessageMinor: { ...PRICE.pricePerMessageMinor, currency: "EUR" },
    },
  },
  {
    type: "WEB_PUSH",
    kind: "push",
    fields: [
      field("subject", "string", true),
      field("publicKey", "string", true),
      field("privateKey", "string", true, { secret: true }),
    ],
    hints: {
      subject: { control: "latin", pattern: "^(mailto:|https?://)", hint: true, example: true },
      publicKey: { control: "latin", hint: true },
    },
  },
  {
    type: "PUSH_FCM",
    kind: "push",
    fields: [
      field("projectId", "string", true),
      field("clientEmail", "string", true),
      field("privateKey", "string", true, { secret: true }),
    ],
    hints: {
      projectId: { control: "latin", pattern: "^[a-z][a-z0-9-]{4,28}[a-z0-9]$", hint: true },
      clientEmail: {
        control: "latin",
        pattern: "^[^@\\s]+@[a-z0-9-]+\\.iam\\.gserviceaccount\\.com$",
        hint: true,
      },
      // A key file's PEM is many lines, and a one-line box drops the breaks.
      privateKey: { control: "multiline", hint: true },
    },
  },
  {
    type: "CHAT_BOT_API",
    kind: "chat",
    fields: [
      field("dialect", "string", true),
      field("token", "string", true, { secret: true }),
      field("walletToken", "string", false, { secret: true }),
    ],
    hints: {
      dialect: {
        control: "select",
        options: ["telegram", "bale"],
        initial: "telegram",
        scopesSecret: true,
      },
      token: { hint: true },
      walletToken: { hint: true },
    },
  },
];

const byType = new Map(PROVIDERS.map((provider) => [provider.type, provider]));

/** The provider of that type, where the panel knows it. */
export const providerOf = (type: string) => byType.get(type);

/** How a provider's field is drawn. A field nobody here knows is a line of text. */
export const hintOf = (type: string, name: string): FieldHint =>
  byType.get(type)?.hints[name] ?? {};

/** The names the panel has words for. A plugin's own is shown as it is. */
export const KNOWN_FIELDS: ReadonlySet<string> = new Set(
  PROVIDERS.flatMap(({ fields }) => fields.map(({ name }) => name!)),
);
