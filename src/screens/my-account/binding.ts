import {
  getAdminAccount,
  getAuthConfig,
  getMyTwoFactorStatus,
  listMyLoginHistory,
  listMyPasskeys,
  listMyPushDevices,
  listMySecurityActivity,
  listMySessions,
  listMyTrustedDevices,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatDateTime, formatList } from "@/lib/format";
import type {
  CalloutBlockBinding,
  FieldBindings,
  ListBlockBinding,
  PageBinding,
  RecordBinding,
  RecordSource,
  StatsBlockBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { identityOf, marksOf, type Account } from "./account";
import { AddPasskeyDialog } from "./AddPasskeyDialog";
import { LanguageBlock } from "./LanguageBlock";
import { NotificationSettings } from "./NotificationSettings";
import { NotificationSummary } from "./NotificationSummary";
import { RecoveryCodesDialog } from "./RecoveryCodesDialog";
import { SetUpAppDialog } from "./SetUpAppDialog";
import { StepUpNow } from "./StepUpNow";
import { emailStatus, profile, provesPresent, unverified, type Profile } from "./profile";
import {
  PhoneCodeDialog,
  PhoneDialog,
  PhoneNotChangedDialog,
  PhoneVerifyDialog,
} from "./phone-dialogs";
import { forgetDevice, isHere, type Device } from "./push";
import { AddPushDialog, PushRefusedDialog, RegisterBrowser } from "./push-devices";
import { deviceName } from "./user-agent";
import { YouBlock } from "./YouBlock";

type Changes = Body<"updateAdminAccount">;
type Factor = Answer<"getMyTwoFactorStatus">;
type Passkey = Row<"listMyPasskeys", "credentials">;
type Browser = Row<"listMyTrustedDevices", "devices">;
type Session = Row<"listMySessions", "sessions">;
type Event = Row<"listMySecurityActivity", "items">;
type Attempt = Row<"listMyLoginHistory", "items">;

const factor: RecordSource<Factor> = { operation: getMyTwoFactorStatus };

/** What the server calls a wrong current password. */
const WRONG_PASSWORD = "auth.current_password_incorrect";

/** One of the four ways the link in the address-change email ends. */
const landed = (status: string): CalloutBlockBinding<Account> => ({
  kind: "callout",
  when: () => emailStatus() === status,
  // The address is the account's own and never the link's.
  values: ({ email }) => ({ email: email ?? "" }),
});

const you: RecordBinding<Account>["blocks"] = {
  "profile-and-sign-in.your-sign-in-email-changed": landed("changed"),
  "profile-and-sign-in.your-address-is-confirmed": landed("verified"),
  "profile-and-sign-in.the-email-was-not-changed": landed("unavailable"),
  "profile-and-sign-in.the-link-has-expired": landed("expired"),
  "profile-and-sign-in.your-mobile-is-not-verified": {
    kind: "callout",
    source: profile,
    when: (own) => unverified(own) && (!own.pendingPhone || provesPresent(own)),
    values: ({ phone }) => ({ phone: `\u2066${phone ?? ""}\u2069` }),
  } satisfies CalloutBlockBinding<Profile>,
  "profile-and-sign-in.the-new-number-waits-for-its-code": {
    kind: "callout",
    source: profile,
    when: (own) => Boolean(own.pendingPhone) && !provesPresent(own),
    values: ({ pendingPhone, pendingPhoneExpiresAt }, { locale }) => ({
      pending: `\u2066${pendingPhone ?? ""}\u2069`,
      until: pendingPhoneExpiresAt ? formatDateTime(pendingPhoneExpiresAt, { locale }) : "",
    }),
  } satisfies CalloutBlockBinding<Profile>,
  "profile-and-sign-in.you": { kind: "custom", Component: YouBlock },
  "profile-and-sign-in.email-change-waiting-for-confirmation": {
    kind: "callout",
    when: (account) => Boolean(account.pendingEmail),
    values: (account, { locale }) => ({
      email: account.pendingEmail ?? "",
      until: account.pendingEmailExpiresAt
        ? formatDateTime(account.pendingEmailExpiresAt, { locale })
        : "",
    }),
  } satisfies CalloutBlockBinding<Account>,
  "profile-and-sign-in.panel-language": { kind: "custom", Component: LanguageBlock },
  "profile-and-sign-in.access": {
    kind: "stats",
    items: {
      capabilities: { value: (account) => account.capabilities?.length ?? 0 },
      "2fa-policy": {
        value: (account, { words }) =>
          account.twoFactor && words(`policy.${account.twoFactor.policy}`),
      },
    },
  } satisfies StatsBlockBinding<Account>,
};

const security: RecordBinding<Account>["blocks"] = {
  "security.stats": {
    kind: "stats",
    source: factor,
    items: {
      // Any second step, not only the app: a passkey is asked for at sign-in too.
      "second-step": { value: (status, { words }) => words(status.hasSecondFactor ? "on" : "off") },
      passkeys: { value: (status) => status.passkeys.count },
      "recovery-codes-left": { value: (status) => status.recoveryCodesRemaining },
    },
  } satisfies StatsBlockBinding<Factor>,
  "security.authenticator-app": {
    kind: "list",
    source: factor,
    items: {
      app: {
        chip: ({ enabled, enabledAt }, { locale, words }) =>
          enabled
            ? {
                tone: "success",
                label: enabledAt
                  ? words("on-since", { date: formatDate(enabledAt, { locale }) })
                  : words("on"),
              }
            : { tone: "neutral", label: words("off") },
        actionLabel: ({ enabled }, { words }) => (enabled ? null : words("set-up")),
      },
      "recovery-codes": {
        when: ({ enabled }) => enabled,
        chip: ({ recoveryCodesRemaining: count }, { words }) => ({
          tone: count > 0 ? "neutral" : "warning",
          label: words("codes-left", { count }),
        }),
      },
      "turn-the-app-off": { when: ({ enabled }) => enabled },
    },
  } satisfies ListBlockBinding<Factor>,
  "security.passkeys": {
    kind: "table",
    operation: listMyPasskeys,
    pick: (answer: Answer<"listMyPasskeys">) => answer.credentials,
    rowId: (passkey) => passkey.id,
    rowName: (passkey, { words }) => passkey.label || words("unnamed-key"),
    empty: "no-passkeys",
    columns: {
      n: { value: (passkey, { words }) => passkey.label || words("unnamed-key") },
      t: { value: (passkey) => passkey.transports?.join(", ") },
      c: { value: (passkey) => passkey.createdAt },
      u: { value: (passkey) => passkey.lastUsedAt },
    },
  } satisfies TableBlockBinding<Passkey>,
  "security.remembered-browsers": {
    kind: "table",
    operation: listMyTrustedDevices,
    rowId: (browser) => browser.id,
    rowName: (browser, reading) => browser.label || deviceName(browser.userAgent, reading),
    empty: "no-browsers",
    columns: {
      n: { value: (browser, reading) => browser.label || deviceName(browser.userAgent, reading) },
      ip: { value: (browser) => browser.ipAddress },
      u: { value: (browser) => browser.lastUsedAt },
      e: { value: (browser) => browser.expiresAt },
    },
  } satisfies TableBlockBinding<Browser>,
};

const sessions: RecordBinding<Account>["blocks"] = {
  "sessions.where-you-are-signed-in": {
    kind: "table",
    operation: listMySessions,
    rowId: (session) => session.id,
    rowName: (session, reading) => deviceName(session.userAgent, reading),
    empty: "no-sessions",
    columns: {
      dev: {
        value: (session, reading) => ({
          title: deviceName(session.userAgent, reading),
          subtitle: session.current
            ? reading.words("this-device")
            : session.supportOperator?.displayName,
        }),
      },
      kind: {
        value: (session, { words }) => ({
          tone: session.kind === "support" ? "warning" : "neutral",
          label: words(`kind.${session.kind}`),
        }),
      },
      ip: { value: (session) => session.ipAddress },
      start: { value: (session) => session.createdAt, sort: "createdAt" },
      exp: { value: (session) => session.expiresAt },
    },
  } satisfies TableBlockBinding<Session>,
  "sessions.a-support-visit-cannot-be-ended-here": {
    kind: "callout",
    source: { operation: listMySessions },
    when: (answer) => answer.sessions.some((session) => session.kind === "support"),
  } satisfies CalloutBlockBinding<Answer<"listMySessions">>,
};

const devices = {
  kind: "table",
  operation: listMyPushDevices,
  pick: (answer: Answer<"listMyPushDevices">) => answer.devices,
  rowId: ({ id }) => id,
  rowName: ({ label }, { words }) => label || words("push.unnamed"),
  empty: "no-push-devices",
  columns: {
    n: {
      value: (one, { words }) => ({
        title: one.label || words("push.unnamed"),
        subtitle: isHere(one) ? words("push.this-browser") : undefined,
      }),
    },
    t: {
      value: ({ transport }, { words }) =>
        transport === "webpush"
          ? words("push.browser")
          : transport === "fcm"
            ? words("push.app")
            : transport,
    },
    c: { value: ({ createdAt }) => createdAt },
    u: { value: ({ lastSuccessAt }) => lastSuccessAt },
  },
} satisfies TableBlockBinding<Device>;

const activity: RecordBinding<Account>["blocks"] = {
  "activity.what-happened": {
    kind: "timeline",
    operation: listMySecurityActivity,
    rowId: (event) => event.id,
    rowName: (event) => event.label,
    empty: "no-activity",
    entry: (event, reading) => ({
      title: event.label,
      at: event.at,
      detail: formatList(
        [
          event.performedBy && reading.words("by", { name: event.performedBy.displayName }),
          event.userAgent && deviceName(event.userAgent, reading),
          event.ipAddress,
        ].filter((part): part is string => Boolean(part)),
        { locale: reading.locale },
      ),
    }),
  } satisfies TimelineBlockBinding<Event>,
  "activity.sign-in-attempts": {
    kind: "table",
    operation: listMyLoginHistory,
    // The contract gives an attempt no id.
    rowId: (attempt) => [attempt.at, attempt.method, attempt.context, attempt.success].join(" "),
    rowName: (attempt) => attempt.method,
    empty: "no-attempts",
    columns: {
      at: { value: (attempt) => attempt.at },
      ok: {
        value: ({ success }, { words }) =>
          success
            ? { tone: "success", label: words("succeeded") }
            : { tone: "danger", label: words("failed") },
      },
      m: { value: (attempt) => attempt.method },
      why: { value: (attempt) => attempt.failureReason },
      ip: { value: (attempt) => attempt.ipAddress },
    },
  } satisfies TableBlockBinding<Attempt>,
};

/** What turning the app off and making new codes both ask for. */
const proof: FieldBindings = {
  code: { name: "code", autocomplete: "one-time-code", errors: ["security.code_invalid"] },
  pw: { name: "password", autocomplete: "current-password" },
};

export const binding: PageBinding = {
  views: {
    account: {
      kind: "record",
      source: {
        operation: getAdminAccount,
        pick: (answer: Answer<"getAdminAccount">) => answer.admin,
      },
      subtitle: identityOf,
      chips: marksOf,
      // The devices it lists are not how many notifications there are.
      badges: { notifications: false },
      tabCounts: {
        sessions: {
          operation: listMySessions,
          pick: (answer: Answer<"listMySessions">) => answer.total,
        },
      },
      blocks: {
        ...you,
        ...security,
        ...sessions,
        ...activity,
        "notifications.what-and-by-which-channel": {
          kind: "custom",
          Component: NotificationSummary,
        },
        "notifications.devices-that-get-push": devices,
        "notifications.callout": { kind: "custom", Component: RegisterBrowser },
      },
    },
    password: {
      kind: "form",
      fields: {
        cur: {
          name: "currentPassword",
          autocomplete: "current-password",
          errors: [WRONG_PASSWORD],
        },
        new: {
          name: "newPassword",
          autocomplete: "new-password",
          errors: ["auth.password_too_short"],
        },
        rep: { name: "repeat", autocomplete: "new-password", rules: { equals: "newPassword" } },
      },
      blocks: {
        "how-long-it-must-be": {
          kind: "callout",
          source: {
            operation: getAuthConfig,
            pick: ({ passwordPolicy }: Answer<"getAuthConfig">) => passwordPolicy,
          },
          values: ({ minLength }) => ({ count: minLength }),
        } satisfies CalloutBlockBinding<Answer<"getAuthConfig">["passwordPolicy"]>,
      },
      request: ({ currentPassword, newPassword }) => ({
        body: { currentPassword, newPassword } as Changes,
      }),
    },
    notifications: { kind: "custom", Component: NotificationSettings },
  },
  actions: {
    forget: { request: ({ id }: Browser) => ({ params: { id } }) },
    "end-this-session": {
      when: (session: Session) => !session.current && session.kind === "device",
      request: ({ id }: Session) => ({ params: { id } }),
    },
    "sign-out-of-this-device": {
      when: (session: Session) => session.current && session.kind === "device",
    },
  },
  dialogs: {
    email: {
      kind: "form",
      fields: {
        cur: { name: "currentEmail" },
        new: { name: "email", autocomplete: "email" },
        pw: {
          name: "currentPassword",
          autocomplete: "current-password",
          errors: [WRONG_PASSWORD],
        },
      },
      initial: (account: Account) => ({ currentEmail: account.email }),
      request: ({ email, currentPassword }) => ({
        // Left empty, the server asks for a step-up and the panel's dialog opens.
        body: { email, ...(currentPassword ? { currentPassword } : {}) } as Changes,
      }),
    },
    name: {
      kind: "form",
      fields: {
        first: { name: "firstName", autocomplete: "given-name", rules: { maxLength: 100 } },
        last: { name: "lastName", autocomplete: "family-name", rules: { maxLength: 100 } },
      },
      initial: ({ firstName, lastName }: Account) => ({ firstName, lastName }),
      request: ({ firstName, lastName }) => ({
        body: {
          firstName: String(firstName ?? "").trim() || null,
          lastName: String(lastName ?? "").trim() || null,
        } satisfies Body<"updateMyProfile">,
      }),
    },
    cancelEmail: {
      kind: "confirm",
      values: ({ email, pendingEmail }: Account) => ({
        email: email ?? "",
        pending: pendingEmail ?? "",
      }),
      request: () => ({}),
    },
    phone: { kind: "custom", Component: PhoneDialog },
    phoneCode: { kind: "custom", Component: PhoneCodeDialog },
    phoneVerify: { kind: "custom", Component: PhoneVerifyDialog },
    phoneNotChanged: { kind: "custom", Component: PhoneNotChangedDialog },
    cancelPhone: { kind: "confirm", request: () => ({}) },
    phoneRemove: {
      kind: "confirm",
      request: () => ({ body: { phone: null } satisfies Body<"updateMyProfile"> }),
    },
    pushAdd: { kind: "custom", Component: AddPushDialog },
    pushRefused: { kind: "custom", Component: PushRefusedDialog },
    pushRemove: {
      kind: "confirm",
      request: ({ id }: Device) => ({ params: { id } }),
      after: (_answer, _tools, one: Device) => forgetDevice(one),
    },
    stepUp: { kind: "custom", Component: StepUpNow },
    totpSetup: { kind: "custom", Component: SetUpAppDialog },
    codes: { kind: "custom", Component: RecoveryCodesDialog },
    regen: {
      kind: "form",
      fields: proof,
      request: ({ code, password }) => ({
        body: { code, password } as Body<"regenerateMyRecoveryCodes">,
      }),
      after: (answer: Answer<"regenerateMyRecoveryCodes">, tools) =>
        tools.open("codes", answer.recoveryCodes),
    },
    totpDisable: {
      kind: "form",
      fields: proof,
      request: ({ code, password }) => ({
        body: { code, password } as Body<"disableMyTwoFactor">,
      }),
    },
    passkeyAdd: { kind: "custom", Component: AddPasskeyDialog },
    passkeyRemove: {
      kind: "confirm",
      request: ({ id }: Passkey) => ({ params: { id } }),
    },
    forgetAll: { kind: "confirm", request: () => ({}) },
    revokeOthers: { kind: "confirm", request: () => ({}) },
    endCurrent: {
      kind: "confirm",
      request: ({ id }: Session) => ({ params: { id } }),
      after: (_answer, tools) => tools.signOut(),
    },
  },
};
