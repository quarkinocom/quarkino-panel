import {
  beginMyPasskeyRegistration,
  beginMyTwoFactorSetup,
  cancelMyEmailChange,
  cancelMyPhoneChange,
  confirmMyPhoneChange,
  deleteMyPasskey,
  deleteMyPushDevice,
  disableMyTwoFactor,
  enableMyTwoFactor,
  finishMyPasskeyRegistration,
  getAdminAccount,
  getMyAccountSecurity,
  getAuthConfig,
  getMyProfile,
  getPublicConfig,
  getMyTwoFactorStatus,
  listMyLoginHistory,
  listMyNotificationPreferences,
  listMyPasskeys,
  listMyPreferences,
  listMyPushDevices,
  listMySecurityActivity,
  listMySessions,
  listMyTrustedDevices,
  regenerateMyRecoveryCodes,
  registerMyPushDevice,
  requestMyPhoneCode,
  revokeAllMyTrustedDevices,
  revokeMyOtherSessions,
  revokeMySession,
  revokeMyTrustedDevice,
  updateAdminAccount,
  updateMyNotificationPreferences,
  updateMyPreferences,
  updateMyProfile,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, NotificationChanges, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";

type Account = NonNullable<Answer<"getAdminAccount">["admin"]>;
type Factor = Answer<"getMyTwoFactorStatus">;
type Passkey = Row<"listMyPasskeys", "credentials">;
type Browser = Row<"listMyTrustedDevices", "devices">;
type Session = Row<"listMySessions", "sessions">;
type Event = Row<"listMySecurityActivity", "items">;
type Attempt = Row<"listMyLoginHistory", "items">;
type Settings = Answer<"listMyNotificationPreferences">;
type Group = Settings["groups"][number];
type Preference = NonNullable<Answer<"listMyPreferences">["preferences"]>[number];

/** What the fixture operator signs in with, and the code their app shows. */
const PASSWORD = "fixture";
const CODE = "123456";

const AGENTS = {
  linux:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  phone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  office: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0",
};
const HOME = "203.0.113.14";
const OFFICE = "198.51.100.7";

const HOUR = 3_600_000;
/** Hours before now, or after it for a negative one. */
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const codes = () => ["abcde-fghjk", "23456-7pqrs", "mnprt-uvwxy", "8bcde-9fghj"];

type Channel = Group["channels"][number];
const channel = (
  channelKind: Channel["channelKind"],
  enabled: boolean,
  cadence: Channel["cadence"] = null,
): Channel => ({ channelKind, enabled, cadence, windowMinutes: null, isDefault: true });

/** Both languages, picked per request the way the server does. */
const groups = (fa: boolean): Group[] => [
  {
    key: "account_security",
    label: fa ? "امنیت حساب" : "Account security",
    description: fa ? "ورود تازه و تغییر رمز." : "New sign-ins and password changes.",
    mandatory: true,
    mandatoryReason: fa
      ? "برای امنیت حساب همیشه فرستاده می‌شود."
      : "Always sent, to keep the account safe.",
    marketing: false,
    channels: [channel("email", true, "realtime"), channel("inbox", true)],
  },
  {
    key: "case_progress",
    label: fa ? "پیشرفت پرونده" : "Case progress",
    description: fa
      ? "پیشرفت پرونده و مدارکی که بررسی شده‌اند."
      : "Your case moving forward, and documents we have reviewed.",
    mandatory: false,
    marketing: false,
    channels: [channel("email", true, "daily"), channel("inbox", true), channel("sms", false)],
  },
];

const preferences = (fa: boolean): Preference[] => [
  {
    key: "notifications.product_news",
    label: fa ? "خبر امکانات تازه" : "News about new features",
    description: fa ? "گاهی یک ایمیل." : "An email now and then.",
    type: "boolean",
    value: false,
    default: false,
  },
];

export function accountAnswers(): FixtureAnswer[] {
  let account: Account = {
    id: "usr_fixture",
    email: "operator@example.test",
    firstName: "Fixture",
    lastName: "Operator",
    role: "ADMIN",
    // As stage has them: role keys, which the page names.
    roles: ["super_admin", "custom_desk"],
    panelLocale: null,
    capabilities: ["content:manage", "media:manage", "users:manage"],
    passwordChangeRequired: false,
    pendingEmail: null,
    pendingEmailExpiresAt: null,
    twoFactor: { enabled: false, hasPasskey: false, policy: "optional" },
  };
  let phone: { number: string | null; verified: boolean; pending: string | null } = {
    number: "+989120000001",
    verified: false,
    pending: null,
  };
  const own = (): NonNullable<Answer<"getMyProfile">["profile"]> => ({
    id: account.id,
    email: account.email,
    firstName: account.firstName,
    lastName: account.lastName,
    phone: phone.number,
    phoneVerified: phone.verified,
    pendingPhone: phone.pending,
    pendingPhoneExpiresAt: phone.pending && ago(-0.25),
  });
  let devices: Row<"listMyPushDevices", "devices">[] = [
    {
      id: "psh_1",
      label: "Home laptop",
      transport: "webpush",
      createdAt: ago(200),
      lastSuccessAt: ago(5),
    },
  ];
  let app: { enabledAt: string; codes: number } | null = null;
  let passkeys: Passkey[] = [
    {
      id: "pk_1",
      label: "Work laptop",
      createdAt: ago(24 * 40),
      lastUsedAt: ago(5),
      transports: ["internal"],
    },
  ];
  let browsers: Browser[] = [
    {
      id: "td_1",
      label: null,
      ipAddress: HOME,
      userAgent: AGENTS.linux,
      createdAt: ago(24 * 9),
      lastUsedAt: ago(5),
      expiresAt: ago(-24 * 21),
    },
  ];
  let sessions: Session[] = [
    {
      id: "ses_1",
      current: true,
      kind: "device",
      userAgent: AGENTS.linux,
      ipAddress: HOME,
      createdAt: ago(5),
      expiresAt: ago(-24 * 14),
    },
    {
      id: "ses_2",
      current: false,
      kind: "device",
      userAgent: AGENTS.phone,
      ipAddress: OFFICE,
      createdAt: ago(24 * 3),
      expiresAt: ago(-24 * 11),
    },
    {
      id: "ses_3",
      current: false,
      kind: "support",
      userAgent: AGENTS.office,
      ipAddress: OFFICE,
      createdAt: ago(1),
      expiresAt: ago(-1),
      supportOperator: {
        id: "usr_support",
        displayName: "Support team",
        avatarUrl: null,
        deleted: false,
      },
    },
  ];
  let changed: NotificationChanges["preferences"] = [];
  let tracking = true;
  const chosen: Record<string, boolean> = {};

  const status = (): Factor => ({
    enabled: app !== null,
    enabledAt: app?.enabledAt ?? null,
    hasSecondFactor: app !== null || passkeys.length > 0,
    passkeys: { count: passkeys.length },
    recoveryCodesRemaining: app?.codes ?? 0,
  });

  /** The account as read: a passkey counts as a second factor, and says it is there. */
  const read = (locale: string) => ({
    admin: {
      ...account,
      twoFactor: {
        ...account.twoFactor,
        enabled: app !== null || passkeys.length > 0,
        hasPasskey: passkeys.length > 0,
      },
      effectiveLocale: locale,
    },
  });

  const done = () => ok({ message: "Done." });
  const missing = () => refuse(404, "NOT_FOUND", "error.not_found", "It is not there any more.");
  const wrongPassword = () =>
    refuse(
      401,
      "UNAUTHORIZED",
      "auth.current_password_incorrect",
      "The current password is not right.",
    );
  const wrongCode = () =>
    refuse(400, "BAD_REQUEST", "security.code_invalid", "This code is not right.");
  /** Runs it only with the app's code, as every one of the app's own routes asks. */
  const withCode = ({ body }: FixtureRequest, run: () => ReturnType<typeof ok>) =>
    body.code === CODE ? run() : wrongCode();

  const settings = (locale: string): Settings => ({
    groups: groups(locale.startsWith("fa")).map((group) => ({
      ...group,
      channels: group.channels.map((one) => {
        const own = changed?.filter(
          (change) => change.groupKey === group.key && change.channelKind === one.channelKind,
        );
        return own?.length
          ? {
              ...one,
              enabled:
                own.findLast((change) => change.enabled !== undefined)?.enabled ?? one.enabled,
              cadence: own.findLast((change) => change.cadence)?.cadence ?? one.cadence,
              isDefault: false,
            }
          : one;
      }),
    })),
    tracking: { enabled: tracking },
  });
  const others = (locale: string): Answer<"listMyPreferences"> => ({
    preferences: preferences(locale.startsWith("fa")).map((one) => ({
      ...one,
      value: chosen[one.key!] ?? one.value,
    })),
  });

  return [
    [getAdminAccount, ({ locale }) => ok(read(locale))],
    [
      getMyAccountSecurity,
      () => ok({ hasPassword: true } satisfies Answer<"getMyAccountSecurity">),
    ],
    [
      updateAdminAccount,
      ({ body, locale }) => {
        const { currentPassword, email, newPassword, panelLocale } =
          body as Body<"updateAdminAccount">;
        const proves = email !== undefined || newPassword !== undefined;
        if (proves && currentPassword !== undefined && currentPassword !== PASSWORD) {
          return wrongPassword();
        }
        if (newPassword !== undefined && currentPassword === undefined) return wrongPassword();
        account = {
          ...account,
          ...(panelLocale !== undefined && { panelLocale }),
          ...(email && { pendingEmail: email, pendingEmailExpiresAt: ago(-24) }),
        };
        return ok(read(locale));
      },
    ],
    [
      getAuthConfig,
      () =>
        ok({
          antiAutomation: { captchaProvider: null, powAfterFailures: 5 },
          identifiers: [{ key: "email", enabled: true }],
          methods: [{ key: "password", enabled: true }],
          passwordPolicy: { minLength: 10 },
          registrationOpen: false,
        } satisfies Answer<"getAuthConfig">),
    ],
    [
      getPublicConfig,
      () =>
        ok({
          branding: {
            defaultLocale: "en",
            favicon: null,
            fontFamily: null,
            logo: null,
            primaryColor: null,
            secondaryColor: null,
            siteTitle: "Sample Store",
            textDirection: "ltr",
          },
          client: null,
          commerce: { defaultCurrency: null, currencies: [] },
          features: ["web_push_notifications"],
          maintenance: null,
          push: { vapidPublicKey: "BPublicKeyOfTheSampleStore" },
          settings: {},
        } satisfies Answer<"getPublicConfig">),
    ],
    [getMyProfile, () => ok({ profile: own() })],
    [
      updateMyProfile,
      ({ body }) => {
        const { firstName, lastName, phone: next } = body as Body<"updateMyProfile">;
        account = {
          ...account,
          ...(firstName !== undefined && { firstName }),
          ...(lastName !== undefined && { lastName }),
        };
        if (next === null) phone = { number: null, verified: false, pending: null };
        else if (next !== undefined && next !== phone.number) phone = { ...phone, pending: next };
        return ok({ profile: own() });
      },
    ],
    [
      requestMyPhoneCode,
      () => {
        if (phone.number === null)
          return refuse(422, "VALIDATION_ERROR", "account.phone_not_set", "There is no number.");
        if (phone.verified)
          return refuse(
            409,
            "CONFLICT",
            "account.phone_already_verified",
            "This number is already verified.",
          );
        phone = { ...phone, pending: phone.number };
        return ok({ pending: { phone: phone.number, expiresAt: ago(-0.25) } });
      },
    ],
    [
      confirmMyPhoneChange,
      ({ body }) => {
        if ((body as Body<"confirmMyPhoneChange">).code !== CODE || phone.pending === null)
          return refuse(
            422,
            "VALIDATION_ERROR",
            "account.phone_code_invalid",
            "That code is not valid. Check it and try again.",
          );
        phone = { number: phone.pending, verified: true, pending: null };
        return ok({ outcome: "changed", phone: phone.number });
      },
    ],
    [
      cancelMyPhoneChange,
      () => {
        phone = { ...phone, pending: null };
        return ok({ pending: null });
      },
    ],
    [
      cancelMyEmailChange,
      () => {
        account = { ...account, pendingEmail: null, pendingEmailExpiresAt: null };
        return ok({ pending: null });
      },
    ],
    [listMyPushDevices, () => ok({ devices })],
    [
      registerMyPushDevice,
      ({ body }) => {
        const { label } = body as { label?: string };
        const id = `psh_${devices.length + 1}`;
        devices = [
          ...devices,
          {
            id,
            label: label ?? null,
            transport: "webpush",
            createdAt: ago(0),
            lastSuccessAt: null,
          },
        ];
        return ok({ id }, 201);
      },
    ],
    [
      deleteMyPushDevice,
      ({ params }) => {
        const left = devices.filter(({ id }) => id !== params.id);
        if (left.length === devices.length)
          return refuse(
            404,
            "NOT_FOUND",
            "notification.push_subscription_not_found",
            "This device is not registered.",
          );
        devices = left;
        return ok(null, 204);
      },
    ],
    [getMyTwoFactorStatus, () => ok(status())],
    [
      beginMyTwoFactorSetup,
      () =>
        ok({
          secret: "JBSWY3DPEHPK3PXP",
          otpauthUri:
            "otpauth://totp/Quarkino:operator@example.test?secret=JBSWY3DPEHPK3PXP&issuer=Quarkino",
        }),
    ],
    [
      enableMyTwoFactor,
      (request) =>
        withCode(request, () => {
          app = { enabledAt: ago(0), codes: codes().length };
          return ok({ recoveryCodes: codes() });
        }),
    ],
    [
      disableMyTwoFactor,
      (request) =>
        withCode(request, () => {
          app = null;
          return done();
        }),
    ],
    [
      regenerateMyRecoveryCodes,
      (request) => withCode(request, () => ok({ recoveryCodes: codes() })),
    ],
    [listMyPasskeys, () => ok({ credentials: passkeys })],
    [
      beginMyPasskeyRegistration,
      () =>
        ok({
          token: "fixture-registration",
          options: {
            challenge: "Zml4dHVyZQ",
            rp: { name: "Quarkino" },
            user: { id: "Zml4dHVyZQ", name: "operator@example.test", displayName: "Fixture" },
            pubKeyCredParams: [{ type: "public-key", alg: -7 }],
          },
        }),
    ],
    [
      finishMyPasskeyRegistration,
      ({ body }) => {
        const passkey: Passkey = {
          id: `pk_${Date.now()}`,
          label: (body.label as string) ?? null,
          createdAt: ago(0),
          lastUsedAt: null,
          transports: ["internal"],
        };
        passkeys = [...passkeys, passkey];
        return ok(passkey);
      },
    ],
    [
      deleteMyPasskey,
      ({ params }) => {
        if (!passkeys.some(({ id }) => id === params.id)) return missing();
        passkeys = passkeys.filter(({ id }) => id !== params.id);
        return done();
      },
    ],
    [listMyTrustedDevices, (request) => paged("devices", browsers, request)],
    [
      revokeMyTrustedDevice,
      ({ params }) => {
        if (!browsers.some(({ id }) => id === params.id)) return missing();
        browsers = browsers.filter(({ id }) => id !== params.id);
        return done();
      },
    ],
    [
      revokeAllMyTrustedDevices,
      () => {
        const revoked = browsers.length;
        browsers = [];
        return ok({ revoked });
      },
    ],
    [listMySessions, (request) => paged("sessions", sessions, request)],
    [
      revokeMySession,
      ({ params }) => {
        if (!sessions.some(({ id, kind }) => id === params.id && kind === "device")) {
          return missing();
        }
        sessions = sessions.filter(({ id }) => id !== params.id);
        return done();
      },
    ],
    [
      revokeMyOtherSessions,
      () => {
        const left = sessions.filter(({ current, kind }) => current || kind === "support");
        const revoked = sessions.length - left.length;
        sessions = left;
        return ok({ revoked });
      },
    ],
    [
      listMySecurityActivity,
      (request) => {
        const fa = request.locale.startsWith("fa");
        const events: Event[] = [
          {
            id: "ev_1",
            type: "auth.login",
            label: fa ? "ورود موفق" : "Signed in",
            at: ago(5),
            userAgent: AGENTS.linux,
            ipAddress: HOME,
          },
          {
            id: "ev_2",
            type: "passkey.created",
            label: fa ? "کلید عبور اضافه شد" : "Passkey added",
            at: ago(24 * 40),
            userAgent: AGENTS.linux,
            ipAddress: HOME,
          },
        ];
        return paged("items", events, request);
      },
    ],
    [
      listMyLoginHistory,
      (request) => {
        const email = "operator@example.test";
        const attempts: Attempt[] = [
          {
            at: ago(5),
            success: true,
            method: "password",
            context: "admin",
            email,
            ipAddress: HOME,
            userAgent: AGENTS.linux,
          },
          {
            at: ago(6),
            success: false,
            method: "password",
            failureReason: "bad_password",
            context: "admin",
            email,
            ipAddress: OFFICE,
            userAgent: AGENTS.office,
          },
        ];
        return paged("items", attempts, request);
      },
    ],
    [listMyNotificationPreferences, ({ locale }) => ok(settings(locale))],
    [
      updateMyNotificationPreferences,
      ({ body, locale }) => {
        const change = body as NotificationChanges;
        changed = [...(changed ?? []), ...(change.preferences ?? [])];
        tracking = change.tracking?.enabled ?? tracking;
        return ok(settings(locale));
      },
    ],
    [listMyPreferences, ({ locale }) => ok(others(locale))],
    [
      updateMyPreferences,
      ({ body, locale }) => {
        Object.assign(chosen, body);
        return ok(others(locale));
      },
    ],
  ];
}
