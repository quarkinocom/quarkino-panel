/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  beginMyPasskeyRegistration,
  beginMyTwoFactorSetup,
  deleteMyPasskey,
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
  listMySecurityActivity,
  listMySessions,
  listMyTrustedDevices,
  regenerateMyRecoveryCodes,
  revokeAllMyTrustedDevices,
  revokeMyOtherSessions,
  revokeMySession,
  revokeMyTrustedDevice,
  stepUpMySession,
  updateAdminAccount,
  updateMyNotificationPreferences,
  updateMyPreferences,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "my-account",
  title: "title",
  operations: [
    beginMyPasskeyRegistration,
    beginMyTwoFactorSetup,
    deleteMyPasskey,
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
    listMySecurityActivity,
    listMySessions,
    listMyTrustedDevices,
    regenerateMyRecoveryCodes,
    revokeAllMyTrustedDevices,
    revokeMyOtherSessions,
    revokeMySession,
    revokeMyTrustedDevice,
    stepUpMySession,
    updateAdminAccount,
    updateMyNotificationPreferences,
    updateMyPreferences,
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
              id: "you",
              type: "fields",
              title: "views.account.tabs.profile-and-sign-in.main.you.title",
              note: "views.account.tabs.profile-and-sign-in.main.you.note",
              actions: [
                {
                  id: "refresh",
                  label: "views.account.tabs.profile-and-sign-in.main.you.actions.refresh.label",
                  icon: "refresh",
                  operation: getAdminAccount,
                },
              ],
              rows: [
                {
                  id: "name",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.name.label",
                  kind: "text",
                },
                {
                  id: "sign-in-email",
                  label: "views.account.tabs.profile-and-sign-in.main.you.rows.sign-in-email.label",
                  kind: "code",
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
            },
            {
              id: "email-and-password",
              type: "list",
              title: "views.account.tabs.profile-and-sign-in.main.email-and-password.title",
              items: [
                {
                  id: "sign-in-email",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.email-and-password.items.sign-in-email.label",
                  description:
                    "views.account.tabs.profile-and-sign-in.main.email-and-password.items.sign-in-email.description",
                  icon: "mail",
                  action: {
                    id: "change",
                    label:
                      "views.account.tabs.profile-and-sign-in.main.email-and-password.items.sign-in-email.action.label",
                    operation: updateAdminAccount,
                    to: "dialog:email",
                  },
                },
                {
                  id: "password",
                  label:
                    "views.account.tabs.profile-and-sign-in.main.email-and-password.items.password.label",
                  description:
                    "views.account.tabs.profile-and-sign-in.main.email-and-password.items.password.description",
                  icon: "key",
                  action: {
                    id: "change",
                    label:
                      "views.account.tabs.profile-and-sign-in.main.email-and-password.items.password.action.label",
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
          help: "dialogs.stepUp.fields.code.help",
          placeholder: "dialogs.stepUp.fields.code.placeholder",
        },
      ],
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
