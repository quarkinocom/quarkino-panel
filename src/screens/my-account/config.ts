/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  beginMyPasskeyRegistration,
  beginMyStepUpWebauthn,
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
  revokeAllMyTrustedDevices,
  revokeMyOtherSessions,
  revokeMySession,
  revokeMyTrustedDevice,
  stepUpMySession,
  updateAdminAccount,
  updateMyNotificationPreferences,
  updateMyPreferences,
  updateMyProfile,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "my-account",
  title: "title",
  operations: [
    beginMyPasskeyRegistration,
    beginMyStepUpWebauthn,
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
    revokeAllMyTrustedDevices,
    revokeMyOtherSessions,
    revokeMySession,
    revokeMyTrustedDevice,
    stepUpMySession,
    updateAdminAccount,
    updateMyNotificationPreferences,
    updateMyPreferences,
    updateMyProfile,
  ],
  views: {
    account: {
      kind: "blocks",
      title: "views.account.title",
      path: "/account",
      actions: [
        {
          id: "confirm-it-s-you-for-sensitive-work",
          label: "views.account.actions.confirm-it-s-you-for-sensitive-work.label",
          icon: "shieldCheck",
          operation: stepUpMySession,
          to: "dialog:stepUp",
        },
      ],
      tabs: [
        {
          id: "profile-and-sign-in",
          label: "views.account.tabs.profile-and-sign-in.label",
          main: [
            {
              id: "your-sign-in-email-changed",
              type: "callout",
              title: "views.account.tabs.profile-and-sign-in.main.your-sign-in-email-changed.title",
              tone: "success",
              body: "views.account.tabs.profile-and-sign-in.main.your-sign-in-email-changed.body",
            },
            {
              id: "your-address-is-confirmed",
              type: "callout",
              title: "views.account.tabs.profile-and-sign-in.main.your-address-is-confirmed.title",
              tone: "success",
              body: "views.account.tabs.profile-and-sign-in.main.your-address-is-confirmed.body",
            },
            {
              id: "the-email-was-not-changed",
              type: "callout",
              title: "views.account.tabs.profile-and-sign-in.main.the-email-was-not-changed.title",
              tone: "warning",
              body: "views.account.tabs.profile-and-sign-in.main.the-email-was-not-changed.body",
              action: {
                id: "change-the-email",
                label:
                  "views.account.tabs.profile-and-sign-in.main.the-email-was-not-changed.action.label",
                icon: "mail",
                operation: updateAdminAccount,
                to: "dialog:email",
              },
            },
            {
              id: "the-link-has-expired",
              type: "callout",
              title: "views.account.tabs.profile-and-sign-in.main.the-link-has-expired.title",
              tone: "warning",
              body: "views.account.tabs.profile-and-sign-in.main.the-link-has-expired.body",
              action: {
                id: "change-the-email",
                label:
                  "views.account.tabs.profile-and-sign-in.main.the-link-has-expired.action.label",
                icon: "mail",
                operation: updateAdminAccount,
                to: "dialog:email",
              },
            },
            {
              id: "your-mobile-is-not-verified",
              type: "callout",
              title:
                "views.account.tabs.profile-and-sign-in.main.your-mobile-is-not-verified.title",
              tone: "warning",
              body: "views.account.tabs.profile-and-sign-in.main.your-mobile-is-not-verified.body",
              action: {
                id: "verify-the-number",
                label:
                  "views.account.tabs.profile-and-sign-in.main.your-mobile-is-not-verified.action.label",
                icon: "check",
                to: "dialog:phoneVerify",
              },
            },
            {
              id: "the-new-number-waits-for-its-code",
              type: "callout",
              title:
                "views.account.tabs.profile-and-sign-in.main.the-new-number-waits-for-its-code.title",
              tone: "info",
              body: "views.account.tabs.profile-and-sign-in.main.the-new-number-waits-for-its-code.body",
              action: {
                id: "enter-the-code",
                label:
                  "views.account.tabs.profile-and-sign-in.main.the-new-number-waits-for-its-code.action.label",
                icon: "phone",
                to: "dialog:phoneCode",
              },
            },
            {
              id: "you",
              type: "fields",
              title: "views.account.tabs.profile-and-sign-in.main.you.title",
              actions: [
                {
                  id: "edit-name",
                  label: "views.account.tabs.profile-and-sign-in.main.you.actions.edit-name.label",
                  icon: "edit",
                  to: "dialog:name",
                },
                {
                  id: "refresh",
                  label: "views.account.tabs.profile-and-sign-in.main.you.actions.refresh.label",
                  icon: "refresh",
                  operation: getAdminAccount,
                },
              ],
              rows: [
                {
                  id: "first-name",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.first-name.label",
                  kind: "text",
                },
                {
                  id: "last-name",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.last-name.label",
                  kind: "text",
                },
                {
                  id: "sign-in-email",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.sign-in-email.label",
                  kind: "code",
                },
                {
                  id: "sign-in-mobile",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.you.rows.sign-in-mobile.label",
                  kind: "code",
                },
                {
                  id: "mobile-status",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.mobile-status.label",
                  kind: "chip",
                },
                {
                  id: "roles",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.roles.label",
                  kind: "text",
                },
                {
                  id: "acting-organisation",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.you.rows.acting-organisation.label",
                  kind: "text",
                },
                {
                  id: "password",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.password.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "email-change-waiting-for-confirmation",
              type: "callout",
              title:
                "views.account.tabs.profile-and-sign-in.main.email-change-waiting-for-confirmation.title",
              tone: "info",
              body: "views.account.tabs.profile-and-sign-in.main.email-change-waiting-for-confirmation.body",
              action: {
                id: "cancel-the-email-change",
                label:
                  "views.account.tabs.profile-and-sign-in.main.email-change-waiting-for-confirmation.action.label",
                icon: "x",
                to: "dialog:cancelEmail",
              },
            },
            {
              id: "email-mobile-and-password",
              type: "list",
              title: "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.title",
              items: [
                {
                  id: "sign-in-email",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-email.label",
                  description:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-email.description",
                  icon: "mail",
                  action: {
                    id: "change",
                    label:
                      "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-email.action.label",
                    operation: updateAdminAccount,
                    to: "dialog:email",
                  },
                },
                {
                  id: "sign-in-mobile",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-mobile.label",
                  description:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-mobile.description",
                  icon: "phone",
                  action: {
                    id: "change",
                    label:
                      "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.sign-in-mobile.action.label",
                    to: "dialog:phone",
                  },
                },
                {
                  id: "password",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.password.label",
                  description:
                    "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.password.description",
                  icon: "key",
                  action: {
                    id: "change",
                    label:
                      "views.account.tabs.profile-and-sign-in.main.email-mobile-and-password.items.password.action.label",
                    operation: updateAdminAccount,
                    to: "view:password",
                  },
                },
              ],
            },
            {
              id: "panel-language",
              type: "form",
              title: "views.account.tabs.profile-and-sign-in.main.panel-language.title",
              fields: [
                {
                  id: "locale",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.label",
                  kind: "radio",
                  help: "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.help",
                  options: [
                    {
                      id: "persian",
                      label:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.persian.label",
                      description:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.persian.description",
                    },
                    {
                      id: "english",
                      label:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.english.label",
                      description:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.english.description",
                    },
                    {
                      id: "like-the-browser",
                      label:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.like-the-browser.label",
                      description:
                        "views.account.tabs.profile-and-sign-in.main.panel-language.fields.locale.options.like-the-browser.description",
                    },
                  ],
                },
              ],
              submit: {
                id: "save",
                label: "views.account.tabs.profile-and-sign-in.main.panel-language.submit.label",
                icon: "check",
                operation: updateAdminAccount,
                toast: "views.account.tabs.profile-and-sign-in.main.panel-language.submit.toast",
              },
            },
          ],
          side: [
            {
              id: "access",
              type: "stats",
              items: [
                {
                  id: "capabilities",
                  label:
                    "views.account.tabs.profile-and-sign-in.side.access.items.capabilities.label",
                  kind: "text",
                },
                {
                  id: "2fa-policy",
                  label:
                    "views.account.tabs.profile-and-sign-in.side.access.items.2fa-policy.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "panel-access",
              type: "callout",
              title: "views.account.tabs.profile-and-sign-in.side.panel-access.title",
              tone: "info",
              body: "views.account.tabs.profile-and-sign-in.side.panel-access.body",
            },
          ],
        },
        {
          id: "security",
          label: "views.account.tabs.security.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "second-step",
                  label: "views.account.tabs.security.main.stats.items.second-step.label",
                  kind: "text",
                },
                {
                  id: "passkeys",
                  label: "views.account.tabs.security.main.stats.items.passkeys.label",
                  kind: "text",
                },
                {
                  id: "recovery-codes-left",
                  label: "views.account.tabs.security.main.stats.items.recovery-codes-left.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "authenticator-app",
              type: "list",
              title: "views.account.tabs.security.main.authenticator-app.title",
              actions: [
                {
                  id: "status",
                  label: "views.account.tabs.security.main.authenticator-app.actions.status.label",
                  icon: "refresh",
                  operation: getMyTwoFactorStatus,
                },
              ],
              items: [
                {
                  id: "app",
                  label: "views.account.tabs.security.main.authenticator-app.items.app.label",
                  description:
                    "views.account.tabs.security.main.authenticator-app.items.app.description",
                  icon: "phone",
                  action: {
                    id: "move-to-a-new-phone",
                    label:
                      "views.account.tabs.security.main.authenticator-app.items.app.action.label",
                    operation: beginMyTwoFactorSetup,
                    to: "dialog:totpSetup",
                  },
                },
                {
                  id: "recovery-codes",
                  label:
                    "views.account.tabs.security.main.authenticator-app.items.recovery-codes.label",
                  description:
                    "views.account.tabs.security.main.authenticator-app.items.recovery-codes.description",
                  icon: "key",
                  action: {
                    id: "make-new-codes",
                    label:
                      "views.account.tabs.security.main.authenticator-app.items.recovery-codes.action.label",
                    operation: regenerateMyRecoveryCodes,
                    to: "dialog:regen",
                  },
                },
                {
                  id: "turn-the-app-off",
                  label:
                    "views.account.tabs.security.main.authenticator-app.items.turn-the-app-off.label",
                  description:
                    "views.account.tabs.security.main.authenticator-app.items.turn-the-app-off.description",
                  icon: "shield",
                  action: {
                    id: "turn-off",
                    label:
                      "views.account.tabs.security.main.authenticator-app.items.turn-the-app-off.action.label",
                    operation: disableMyTwoFactor,
                    to: "dialog:totpDisable",
                  },
                },
              ],
            },
            {
              id: "passkeys",
              type: "table",
              title: "views.account.tabs.security.main.passkeys.title",
              note: "views.account.tabs.security.main.passkeys.note",
              actions: [
                {
                  id: "add-a-passkey",
                  label: "views.account.tabs.security.main.passkeys.actions.add-a-passkey.label",
                  icon: "plus",
                  operation: beginMyPasskeyRegistration,
                  to: "dialog:passkeyAdd",
                },
                {
                  id: "refresh",
                  label: "views.account.tabs.security.main.passkeys.actions.refresh.label",
                  icon: "refresh",
                  operation: listMyPasskeys,
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.account.tabs.security.main.passkeys.columns.n.label",
                  kind: "title",
                },
                {
                  id: "t",
                  label: "views.account.tabs.security.main.passkeys.columns.t.label",
                  kind: "code",
                },
                {
                  id: "c",
                  label: "views.account.tabs.security.main.passkeys.columns.c.label",
                  kind: "date",
                },
                {
                  id: "u",
                  label: "views.account.tabs.security.main.passkeys.columns.u.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "remove",
                  label: "views.account.tabs.security.main.passkeys.rowActions.remove.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteMyPasskey,
                  to: "dialog:passkeyRemove",
                },
              ],
              foot: "add-a-passkey",
            },
            {
              id: "remembered-browsers",
              type: "table",
              title: "views.account.tabs.security.main.remembered-browsers.title",
              note: "views.account.tabs.security.main.remembered-browsers.note",
              actions: [
                {
                  id: "forget-all",
                  label:
                    "views.account.tabs.security.main.remembered-browsers.actions.forget-all.label",
                  icon: "eyeOff",
                  operation: revokeAllMyTrustedDevices,
                  to: "dialog:forgetAll",
                },
                {
                  id: "refresh",
                  label:
                    "views.account.tabs.security.main.remembered-browsers.actions.refresh.label",
                  icon: "refresh",
                  operation: listMyTrustedDevices,
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.account.tabs.security.main.remembered-browsers.columns.n.label",
                  kind: "title",
                },
                {
                  id: "ip",
                  label: "views.account.tabs.security.main.remembered-browsers.columns.ip.label",
                  kind: "code",
                },
                {
                  id: "u",
                  label: "views.account.tabs.security.main.remembered-browsers.columns.u.label",
                  kind: "date",
                },
                {
                  id: "e",
                  label: "views.account.tabs.security.main.remembered-browsers.columns.e.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "forget",
                  label:
                    "views.account.tabs.security.main.remembered-browsers.rowActions.forget.label",
                  icon: "eyeOff",
                  tone: "danger",
                  operation: revokeMyTrustedDevice,
                  toast:
                    "views.account.tabs.security.main.remembered-browsers.rowActions.forget.toast",
                },
              ],
            },
          ],
          side: [
            {
              id: "step-up",
              type: "callout",
              title: "views.account.tabs.security.side.step-up.title",
              tone: "info",
              body: "views.account.tabs.security.side.step-up.body",
              action: {
                id: "confirm-now",
                label: "views.account.tabs.security.side.step-up.action.label",
                icon: "shieldCheck",
                to: "dialog:stepUp",
              },
            },
          ],
        },
        {
          id: "sessions",
          label: "views.account.tabs.sessions.label",
          main: [
            {
              id: "where-you-are-signed-in",
              type: "table",
              title: "views.account.tabs.sessions.main.where-you-are-signed-in.title",
              actions: [
                {
                  id: "end-all-but-this-one",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.actions.end-all-but-this-one.label",
                  icon: "logout",
                  operation: revokeMyOtherSessions,
                  to: "dialog:revokeOthers",
                },
                {
                  id: "refresh",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.actions.refresh.label",
                  icon: "refresh",
                  operation: listMySessions,
                },
              ],
              columns: [
                {
                  id: "dev",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.columns.dev.label",
                  kind: "title",
                },
                {
                  id: "kind",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.columns.kind.label",
                  kind: "chip",
                },
                {
                  id: "ip",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.columns.ip.label",
                  kind: "code",
                },
                {
                  id: "start",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.columns.start.label",
                  kind: "date",
                },
                {
                  id: "exp",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.columns.exp.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "end-this-session",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.rowActions.end-this-session.label",
                  icon: "logout",
                  tone: "danger",
                  operation: revokeMySession,
                  toast:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.rowActions.end-this-session.toast",
                },
                {
                  id: "sign-out-of-this-device",
                  label:
                    "views.account.tabs.sessions.main.where-you-are-signed-in.rowActions.sign-out-of-this-device.label",
                  icon: "logout",
                  tone: "danger",
                  operation: revokeMySession,
                  to: "dialog:endCurrent",
                },
              ],
            },
            {
              id: "a-support-visit-cannot-be-ended-here",
              type: "callout",
              title: "views.account.tabs.sessions.main.a-support-visit-cannot-be-ended-here.title",
              tone: "warning",
              body: "views.account.tabs.sessions.main.a-support-visit-cannot-be-ended-here.body",
            },
          ],
          side: [
            {
              id: "changing-the-password",
              type: "callout",
              title: "views.account.tabs.sessions.side.changing-the-password.title",
              tone: "info",
              body: "views.account.tabs.sessions.side.changing-the-password.body",
              action: {
                id: "change-password",
                label: "views.account.tabs.sessions.side.changing-the-password.action.label",
                icon: "key",
                to: "view:password",
              },
            },
          ],
        },
        {
          id: "activity",
          label: "views.account.tabs.activity.label",
          main: [
            {
              id: "what-happened",
              type: "timeline",
              title: "views.account.tabs.activity.main.what-happened.title",
              actions: [
                {
                  id: "refresh",
                  label: "views.account.tabs.activity.main.what-happened.actions.refresh.label",
                  icon: "refresh",
                  operation: listMySecurityActivity,
                },
              ],
            },
            {
              id: "sign-in-attempts",
              type: "table",
              title: "views.account.tabs.activity.main.sign-in-attempts.title",
              actions: [
                {
                  id: "refresh",
                  label: "views.account.tabs.activity.main.sign-in-attempts.actions.refresh.label",
                  icon: "refresh",
                  operation: listMyLoginHistory,
                },
              ],
              columns: [
                {
                  id: "at",
                  label: "views.account.tabs.activity.main.sign-in-attempts.columns.at.label",
                  kind: "date",
                },
                {
                  id: "ok",
                  label: "views.account.tabs.activity.main.sign-in-attempts.columns.ok.label",
                  kind: "chip",
                },
                {
                  id: "m",
                  label: "views.account.tabs.activity.main.sign-in-attempts.columns.m.label",
                  kind: "code",
                },
                {
                  id: "why",
                  label: "views.account.tabs.activity.main.sign-in-attempts.columns.why.label",
                  kind: "text",
                },
                {
                  id: "ip",
                  label: "views.account.tabs.activity.main.sign-in-attempts.columns.ip.label",
                  kind: "code",
                },
              ],
            },
          ],
          side: [
            {
              id: "don-t-recognise-a-sign-in",
              type: "list",
              title: "views.account.tabs.activity.side.don-t-recognise-a-sign-in.title",
              items: [
                {
                  id: "end-other-sessions",
                  label:
                    "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.end-other-sessions.label",
                  icon: "logout",
                  action: {
                    id: "open",
                    label:
                      "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.end-other-sessions.action.label",
                    to: "dialog:revokeOthers",
                  },
                },
                {
                  id: "change-the-password",
                  label:
                    "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.change-the-password.label",
                  icon: "key",
                  action: {
                    id: "open",
                    label:
                      "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.change-the-password.action.label",
                    to: "view:password",
                  },
                },
                {
                  id: "forget-browsers",
                  label:
                    "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.forget-browsers.label",
                  icon: "eyeOff",
                  action: {
                    id: "open",
                    label:
                      "views.account.tabs.activity.side.don-t-recognise-a-sign-in.items.forget-browsers.action.label",
                    to: "dialog:forgetAll",
                  },
                },
              ],
            },
          ],
        },
        {
          id: "notifications",
          label: "views.account.tabs.notifications.label",
          main: [
            {
              id: "what-and-by-which-channel",
              type: "custom",
              design: "matrix",
              title: "views.account.tabs.notifications.main.what-and-by-which-channel.title",
              note: "views.account.tabs.notifications.main.what-and-by-which-channel.note",
              actions: [
                {
                  id: "change",
                  label:
                    "views.account.tabs.notifications.main.what-and-by-which-channel.actions.change.label",
                  icon: "edit",
                  operation: updateMyNotificationPreferences,
                  to: "view:notifications",
                },
                {
                  id: "refresh",
                  label:
                    "views.account.tabs.notifications.main.what-and-by-which-channel.actions.refresh.label",
                  icon: "refresh",
                  operation: listMyNotificationPreferences,
                },
              ],
            },
            {
              id: "devices-that-get-push",
              type: "table",
              title: "views.account.tabs.notifications.main.devices-that-get-push.title",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.actions.refresh.label",
                  icon: "refresh",
                  operation: listMyPushDevices,
                  toast:
                    "views.account.tabs.notifications.main.devices-that-get-push.actions.refresh.toast",
                },
              ],
              columns: [
                {
                  id: "n",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.columns.n.label",
                  kind: "title",
                },
                {
                  id: "t",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.columns.t.label",
                  kind: "text",
                },
                {
                  id: "c",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.columns.c.label",
                  kind: "date",
                },
                {
                  id: "u",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.columns.u.label",
                  kind: "date",
                },
              ],
              card: {
                title: "n",
                sub: "t",
                meta: ["c"],
                end: "u",
              },
              rowActions: [
                {
                  id: "remove",
                  label:
                    "views.account.tabs.notifications.main.devices-that-get-push.rowActions.remove.label",
                  icon: "trash",
                  tone: "danger",
                  to: "dialog:pushRemove",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.account.tabs.notifications.main.callout.body",
            },
          ],
        },
      ],
    },
    password: {
      kind: "form",
      title: "views.password.title",
      subtitle: "views.password.subtitle",
      path: "/account/password",
      back: "account",
      sections: [
        {
          id: "password",
          title: "views.password.sections.password.title",
          fields: [
            {
              id: "cur",
              label: "views.password.sections.password.fields.cur.label",
              kind: "password",
              required: true,
              help: "views.password.sections.password.fields.cur.help",
            },
            {
              id: "new",
              label: "views.password.sections.password.fields.new.label",
              kind: "password",
              required: true,
              width: "half",
            },
            {
              id: "rep",
              label: "views.password.sections.password.fields.rep.label",
              kind: "password",
              required: true,
              width: "half",
            },
          ],
        },
      ],
      side: [
        {
          id: "how-long-it-must-be",
          type: "callout",
          title: "views.password.side.how-long-it-must-be.title",
          tone: "info",
          body: "views.password.side.how-long-it-must-be.body",
        },
        {
          id: "your-other-devices-are-signed-out",
          type: "callout",
          title: "views.password.side.your-other-devices-are-signed-out.title",
          tone: "warning",
          body: "views.password.side.your-other-devices-are-signed-out.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.password.submit.label",
        operation: updateAdminAccount,
        toast: "views.password.submit.toast",
      },
    },
    notifications: {
      kind: "custom",
      title: "views.notifications.title",
      subtitle: "views.notifications.subtitle",
      path: "/account/notifications",
      back: "account",
      submit: {
        id: "submit",
        label: "views.notifications.submit.label",
        operation: updateMyNotificationPreferences,
        toast: "views.notifications.submit.toast",
      },
    },
  },
  dialogs: {
    email: {
      kind: "form",
      icon: "mail",
      title: "dialogs.email.title",
      body: "dialogs.email.body",
      fields: [
        {
          id: "cur",
          label: "dialogs.email.fields.cur.label",
          kind: "readonly",
        },
        {
          id: "new",
          label: "dialogs.email.fields.new.label",
          kind: "email",
          required: true,
          ltr: true,
        },
        {
          id: "pw",
          label: "dialogs.email.fields.pw.label",
          kind: "password",
          help: "dialogs.email.fields.pw.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.email.confirm.label",
        operation: updateAdminAccount,
      },
      toast: "dialogs.email.toast",
    },
    name: {
      kind: "form",
      icon: "user",
      title: "dialogs.name.title",
      body: "dialogs.name.body",
      fields: [
        {
          id: "first",
          label: "dialogs.name.fields.first.label",
          kind: "text",
          width: "half",
        },
        {
          id: "last",
          label: "dialogs.name.fields.last.label",
          kind: "text",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.name.confirm.label",
        operation: updateMyProfile,
      },
      toast: "dialogs.name.toast",
    },
    cancelEmail: {
      kind: "confirm",
      icon: "mail",
      title: "dialogs.cancelEmail.title",
      body: "dialogs.cancelEmail.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cancelEmail.confirm.label",
        operation: cancelMyEmailChange,
      },
      toast: "dialogs.cancelEmail.toast",
    },
    phone: {
      kind: "form",
      icon: "phone",
      title: "dialogs.phone.title",
      body: "dialogs.phone.body",
      callout: {
        tone: "info",
        body: "dialogs.phone.callout.body",
      },
      fields: [
        {
          id: "cur",
          label: "dialogs.phone.fields.cur.label",
          kind: "readonly",
        },
        {
          id: "new",
          label: "dialogs.phone.fields.new.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.phone.fields.new.help",
        },
      ],
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.phone.confirm.label",
        operation: updateMyProfile,
        to: "dialog:phoneCode",
      },
      toast: "dialogs.phone.toast",
    },
    phoneCode: {
      kind: "form",
      icon: "phone",
      title: "dialogs.phoneCode.title",
      body: "dialogs.phoneCode.body",
      fields: [
        {
          id: "code",
          label: "dialogs.phoneCode.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
          placeholder: "dialogs.phoneCode.fields.code.placeholder",
        },
      ],
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.phoneCode.confirm.label",
        operation: confirmMyPhoneChange,
      },
      toast: "dialogs.phoneCode.toast",
    },
    phoneVerify: {
      kind: "form",
      icon: "phone",
      title: "dialogs.phoneVerify.title",
      body: "dialogs.phoneVerify.body",
      fields: [
        {
          id: "code",
          label: "dialogs.phoneVerify.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
          placeholder: "dialogs.phoneVerify.fields.code.placeholder",
        },
      ],
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.phoneVerify.confirm.label",
        operation: confirmMyPhoneChange,
      },
      toast: "dialogs.phoneVerify.toast",
    },
    phoneNotChanged: {
      kind: "form",
      icon: "alert",
      title: "dialogs.phoneNotChanged.title",
      design: ["callout", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.phoneNotChanged.confirm.label",
      },
    },
    cancelPhone: {
      kind: "confirm",
      icon: "phone",
      title: "dialogs.cancelPhone.title",
      body: "dialogs.cancelPhone.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cancelPhone.confirm.label",
        operation: cancelMyPhoneChange,
      },
      toast: "dialogs.cancelPhone.toast",
    },
    phoneRemove: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.phoneRemove.title",
      body: "dialogs.phoneRemove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.phoneRemove.confirm.label",
        operation: updateMyProfile,
      },
      toast: "dialogs.phoneRemove.toast",
    },
    pushAdd: {
      kind: "form",
      icon: "bell",
      title: "dialogs.pushAdd.title",
      body: "dialogs.pushAdd.body",
      callout: {
        tone: "info",
        body: "dialogs.pushAdd.callout.body",
      },
      fields: [
        {
          id: "label",
          label: "dialogs.pushAdd.fields.label.label",
          kind: "text",
          help: "dialogs.pushAdd.fields.label.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.pushAdd.confirm.label",
        operation: registerMyPushDevice,
      },
      toast: "dialogs.pushAdd.toast",
    },
    pushRefused: {
      kind: "form",
      icon: "alert",
      title: "dialogs.pushRefused.title",
      design: ["callout", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.pushRefused.confirm.label",
      },
    },
    pushRemove: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.pushRemove.title",
      body: "dialogs.pushRemove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.pushRemove.confirm.label",
        operation: deleteMyPushDevice,
      },
      toast: "dialogs.pushRemove.toast",
    },
    stepUp: {
      kind: "form",
      icon: "shieldCheck",
      title: "dialogs.stepUp.title",
      body: "dialogs.stepUp.body",
      fields: [
        {
          id: "code",
          label: "dialogs.stepUp.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
          placeholder: "dialogs.stepUp.fields.code.placeholder",
        },
      ],
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.stepUp.confirm.label",
        operation: stepUpMySession,
      },
      toast: "dialogs.stepUp.toast",
    },
    totpSetup: {
      kind: "form",
      icon: "phone",
      title: "dialogs.totpSetup.title",
      callout: {
        tone: "info",
        body: "dialogs.totpSetup.callout.body",
      },
      design: ["steps", "qr", "code", "form"],
      confirm: {
        id: "confirm",
        label: "dialogs.totpSetup.confirm.label",
        operation: enableMyTwoFactor,
        to: "dialog:codes",
      },
      toast: "dialogs.totpSetup.toast",
    },
    codes: {
      kind: "form",
      icon: "key",
      title: "dialogs.codes.title",
      body: "dialogs.codes.body",
      callout: {
        tone: "warning",
        body: "dialogs.codes.callout.body",
      },
      design: ["code"],
      confirm: {
        id: "confirm",
        label: "dialogs.codes.confirm.label",
      },
      toast: "dialogs.codes.toast",
    },
    regen: {
      kind: "form",
      icon: "key",
      title: "dialogs.regen.title",
      body: "dialogs.regen.body",
      fields: [
        {
          id: "code",
          label: "dialogs.regen.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "pw",
          label: "dialogs.regen.fields.pw.label",
          kind: "password",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.regen.confirm.label",
        operation: regenerateMyRecoveryCodes,
        to: "dialog:codes",
      },
      toast: "dialogs.regen.toast",
    },
    totpDisable: {
      kind: "form",
      tone: "danger",
      title: "dialogs.totpDisable.title",
      body: "dialogs.totpDisable.body",
      callout: {
        tone: "warning",
        body: "dialogs.totpDisable.callout.body",
      },
      fields: [
        {
          id: "code",
          label: "dialogs.totpDisable.fields.code.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "pw",
          label: "dialogs.totpDisable.fields.pw.label",
          kind: "password",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.totpDisable.confirm.label",
        operation: disableMyTwoFactor,
      },
      toast: "dialogs.totpDisable.toast",
    },
    passkeyAdd: {
      kind: "form",
      icon: "key",
      title: "dialogs.passkeyAdd.title",
      body: "dialogs.passkeyAdd.body",
      callout: {
        tone: "info",
        body: "dialogs.passkeyAdd.callout.body",
      },
      fields: [
        {
          id: "label",
          label: "dialogs.passkeyAdd.fields.label.label",
          kind: "text",
          help: "dialogs.passkeyAdd.fields.label.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.passkeyAdd.confirm.label",
        operation: finishMyPasskeyRegistration,
      },
      toast: "dialogs.passkeyAdd.toast",
    },
    passkeyRemove: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.passkeyRemove.title",
      body: "dialogs.passkeyRemove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.passkeyRemove.confirm.label",
        operation: deleteMyPasskey,
      },
      toast: "dialogs.passkeyRemove.toast",
    },
    forgetAll: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.forgetAll.title",
      body: "dialogs.forgetAll.body",
      confirm: {
        id: "confirm",
        label: "dialogs.forgetAll.confirm.label",
        operation: revokeAllMyTrustedDevices,
      },
      toast: "dialogs.forgetAll.toast",
    },
    revokeOthers: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revokeOthers.title",
      body: "dialogs.revokeOthers.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revokeOthers.confirm.label",
        operation: revokeMyOtherSessions,
      },
      toast: "dialogs.revokeOthers.toast",
    },
    endCurrent: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.endCurrent.title",
      body: "dialogs.endCurrent.body",
      confirm: {
        id: "confirm",
        label: "dialogs.endCurrent.confirm.label",
        operation: revokeMySession,
      },
      toast: "dialogs.endCurrent.toast",
    },
  },
};
