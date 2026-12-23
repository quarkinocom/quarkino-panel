import {
  getAdminAccount,
  getMyTwoFactorStatus,
  listMyLoginHistory,
  listMyPasskeys,
  listMySecurityActivity,
  listMySessions,
  listMyTrustedDevices,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatDateTime, formatList } from "@/lib/format";
import type {
  CalloutBlockBinding,
  FieldBindings,
  FormBlockBinding,
  ListBlockBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  StatsBlockBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { AddPasskeyDialog } from "./AddPasskeyDialog";
import { NotificationSettings } from "./NotificationSettings";
import { NotificationSummary } from "./NotificationSummary";
import { RecoveryCodesDialog } from "./RecoveryCodesDialog";
import { SetUpAppDialog } from "./SetUpAppDialog";
import { StepUpNow } from "./StepUpNow";
import { readUserAgent } from "./user-agent";

type Account = NonNullable<Answer<"getAdminAccount">["admin"]>;
type Changes = Body<"updateAdminAccount">;
type Factor = Answer<"getMyTwoFactorStatus">;
type Passkey = Row<"listMyPasskeys", "credentials">;
type Browser = Row<"listMyTrustedDevices", "devices">;
type Session = Row<"listMySessions", "sessions">;
type Event = Row<"listMySecurityActivity", "items">;
type Attempt = Row<"listMyLoginHistory", "items">;

const device = (agent: string | null | undefined, { words }: Reading): string => {
  const { browser, system } = readUserAgent(agent);
  if (browser && system) return words("browser-on", { browser, system });
  return browser ?? system ?? words("unknown-browser");
};

const fullName = (account: Account) =>
  [account.firstName, account.lastName].filter(Boolean).join(" ");

const factor: RecordSource<Factor> = { operation: getMyTwoFactorStatus };

/** What the server calls a wrong current password. */
const WRONG_PASSWORD = "auth.current_password_incorrect";

/** The roles every installation has, which the panel names; a role an operator made keeps its key. */
const SYSTEM_ROLES: ReadonlySet<string> = new Set([
  "developer",
  "super_admin",
  "editor",
  "fulfillment",
  "support",
]);

/** The value of the choice that hands the language back to the browser. */
const BROWSER = "browser";

const you: RecordBinding<Account>["blocks"] = {
  "profile-and-sign-in.you": {
    kind: "fields",
    rows: {
      name: { value: fullName },
      "sign-in-email": { value: (account: Account) => account.email },
      roles: {
        value: (account: Account, { locale, words }: Reading) =>
          account.roles?.length
            ? formatList(
                account.roles.map((role) =>
                  SYSTEM_ROLES.has(role) ? words(`role.${role}`) : role,
                ),
                { locale },
              )
            : words("no-roles"),
      },
    },
  },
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
  "profile-and-sign-in.panel-language": {
    kind: "form",
    fields: {
      locale: {
        name: "panelLocale",
        values: { persian: "fa", english: "en", "like-the-browser": BROWSER },
      },
    },
    initial: (account) => ({ panelLocale: account.panelLocale ?? BROWSER }),
    request: ({ panelLocale }) => ({
      body: {
        panelLocale: panelLocale === BROWSER ? null : (panelLocale as string),
      } satisfies Changes,
    }),
    after: ({ panelLocale }, tools) =>
      tools.switchLocale(
        panelLocale === BROWSER ? navigator.language.slice(0, 2) : (panelLocale as string),
      ),
  } satisfies FormBlockBinding<Account>,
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
    rowName: (browser, reading) => browser.label || device(browser.userAgent, reading),
    empty: "no-browsers",
    columns: {
      n: { value: (browser, reading) => browser.label || device(browser.userAgent, reading) },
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
    rowName: (session, reading) => device(session.userAgent, reading),
    empty: "no-sessions",
    columns: {
      dev: {
        value: (session, reading) => ({
          title: device(session.userAgent, reading),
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
          event.userAgent && device(event.userAgent, reading),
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
      subtitle: (account: Account) => fullName(account) || (account.email ?? ""),
      blocks: {
        ...you,
        ...security,
        ...sessions,
        ...activity,
        "notifications.what-and-by-which-channel": {
          kind: "custom",
          Component: NotificationSummary,
        },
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
        new: { name: "newPassword", autocomplete: "new-password", rules: { minLength: 8 } },
        rep: { name: "repeat", autocomplete: "new-password", rules: { equals: "newPassword" } },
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
