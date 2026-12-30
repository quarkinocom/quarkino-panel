/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  absorbUser,
  activateUser,
  changeUserEmail,
  changeUserRole,
  createUser,
  deactivateUser,
  deleteUser,
  deleteUserAddress,
  exportUsers,
  getUser,
  impersonateUser,
  impersonateUserReadOnly,
  listPrivacyRequests,
  listUserActivity,
  listUserAddresses,
  listUserRoles,
  listUserSessions,
  listUsers,
  overrideUserPhone,
  removeUserSecondFactor,
  replaceUserRoles,
  revokeAllUserSessions,
  revokeUserSession,
  unlinkUserIdentity,
  updateUser,
  updateUserRoleGrant,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "users",
  nav: "people.users",
  title: "title",
  operations: [
    absorbUser,
    activateUser,
    changeUserEmail,
    changeUserRole,
    createUser,
    deactivateUser,
    deleteUser,
    deleteUserAddress,
    exportUsers,
    getUser,
    impersonateUser,
    impersonateUserReadOnly,
    listPrivacyRequests,
    listUserActivity,
    listUserAddresses,
    listUserRoles,
    listUserSessions,
    listUsers,
    overrideUserPhone,
    removeUserSecondFactor,
    replaceUserRoles,
    revokeAllUserSessions,
    revokeUserSession,
    unlinkUserIdentity,
    updateUser,
    updateUserRoleGrant,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/people/users",
      actions: [
        {
          id: "export-csv",
          label: "views.list.actions.export-csv.label",
          icon: "download",
          operation: exportUsers,
          to: "dialog:export",
        },
        {
          id: "privacy-requests",
          label: "views.list.actions.privacy-requests.label",
          icon: "shield",
          operation: listPrivacyRequests,
          to: "view:privacy",
        },
        {
          id: "new-user",
          label: "views.list.actions.new-user.label",
          icon: "plus",
          primary: true,
          operation: createUser,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "role",
          label: "views.list.filters.role.label",
        },
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "joined",
          label: "views.list.filters.joined.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
        {
          id: "group",
          label: "views.list.filters.group.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "person",
        },
        {
          id: "email",
          label: "views.list.columns.email.label",
          kind: "text",
        },
        {
          id: "role",
          label: "views.list.columns.role.label",
          kind: "chip",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "orders",
          label: "views.list.columns.orders.label",
          kind: "num",
        },
        {
          id: "joined",
          label: "views.list.columns.joined.label",
          kind: "text",
        },
        {
          id: "last",
          label: "views.list.columns.last.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "email",
        chips: ["status"],
        meta: ["role", "last"],
        end: "orders",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getUser,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateUser,
          to: "view:edit",
        },
        {
          id: "remove-admin-access",
          label: "views.list.rowActions.remove-admin-access.label",
          icon: "shield",
          operation: changeUserRole,
          to: "dialog:demote",
        },
        {
          id: "deactivate",
          label: "views.list.rowActions.deactivate.label",
          icon: "lock",
          operation: deactivateUser,
          to: "dialog:deactivate",
        },
        {
          id: "reactivate",
          label: "views.list.rowActions.reactivate.label",
          icon: "check",
          operation: activateUser,
          toast: "views.list.rowActions.reactivate.toast",
        },
        {
          id: "delete-and-erase",
          label: "views.list.rowActions.delete-and-erase.label",
          icon: "trash",
          tone: "danger",
          operation: deleteUser,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "users",
        action: {
          id: "new-user",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/people/users/[id]",
      back: "list",
      actions: [
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateUser,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "change-email",
          label: "views.detail.more.change-email.label",
          icon: "mail",
          operation: changeUserEmail,
          to: "dialog:email",
        },
        {
          id: "replace-a-lost-phone",
          label: "views.detail.more.replace-a-lost-phone.label",
          icon: "phone",
          operation: overrideUserPhone,
          to: "dialog:phoneOverride",
        },
        {
          id: "remove-a-lost-second-step",
          label: "views.detail.more.remove-a-lost-second-step.label",
          icon: "shield",
          operation: removeUserSecondFactor,
          to: "dialog:secondFactor",
        },
        {
          id: "make-admin",
          label: "views.detail.more.make-admin.label",
          icon: "shieldCheck",
          operation: changeUserRole,
          to: "dialog:role",
        },
        {
          id: "merge-another-account-into-this-one",
          label: "views.detail.more.merge-another-account-into-this-one.label",
          icon: "users",
          operation: absorbUser,
          to: "dialog:absorbPick",
        },
        {
          id: "end-all-sessions",
          label: "views.detail.more.end-all-sessions.label",
          icon: "logout",
          operation: revokeAllUserSessions,
          to: "dialog:revokeAll",
        },
        {
          id: "deactivate",
          label: "views.detail.more.deactivate.label",
          icon: "lock",
          operation: deactivateUser,
          to: "dialog:deactivate",
        },
        {
          id: "reactivate-disabled-accounts",
          label: "views.detail.more.reactivate-disabled-accounts.label",
          icon: "check",
          operation: activateUser,
          toast: "views.detail.more.reactivate-disabled-accounts.toast",
        },
        {
          id: "delete-and-erase",
          label: "views.detail.more.delete-and-erase.label",
          icon: "trash",
          tone: "danger",
          operation: deleteUser,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "orders",
                  label: "views.detail.tabs.overview.main.stats.items.orders.label",
                  kind: "text",
                },
                {
                  id: "total-spent",
                  label: "views.detail.tabs.overview.main.stats.items.total-spent.label",
                  kind: "text",
                },
                {
                  id: "wallet",
                  label: "views.detail.tabs.overview.main.stats.items.wallet.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "profile",
              type: "fields",
              title: "views.detail.tabs.overview.main.profile.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.overview.main.profile.actions.edit.label",
                  icon: "edit",
                  to: "view:edit",
                },
              ],
              rows: [
                {
                  id: "first-name",
                  label: "views.detail.tabs.overview.main.profile.rows.first-name.label",
                  kind: "text",
                },
                {
                  id: "last-name",
                  label: "views.detail.tabs.overview.main.profile.rows.last-name.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label: "views.detail.tabs.overview.main.profile.rows.email.label",
                  kind: "text",
                },
                {
                  id: "email-verified-on",
                  label: "views.detail.tabs.overview.main.profile.rows.email-verified-on.label",
                  kind: "text",
                },
                {
                  id: "phone",
                  label: "views.detail.tabs.overview.main.profile.rows.phone.label",
                  kind: "code",
                },
                {
                  id: "phone-verified-on",
                  label: "views.detail.tabs.overview.main.profile.rows.phone-verified-on.label",
                  kind: "text",
                },
                {
                  id: "phone-waiting-for-its-code",
                  label:
                    "views.detail.tabs.overview.main.profile.rows.phone-waiting-for-its-code.label",
                  kind: "code",
                },
                {
                  id: "language",
                  label: "views.detail.tabs.overview.main.profile.rows.language.label",
                  kind: "text",
                },
                {
                  id: "newsletter-consent",
                  label: "views.detail.tabs.overview.main.profile.rows.newsletter-consent.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "recent-orders",
              type: "table",
              title: "views.detail.tabs.overview.main.recent-orders.title",
              actions: [
                {
                  id: "all-in-orders",
                  label:
                    "views.detail.tabs.overview.main.recent-orders.actions.all-in-orders.label",
                  icon: "external",
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.detail.tabs.overview.main.recent-orders.columns.n.label",
                  kind: "code",
                },
                {
                  id: "d",
                  label: "views.detail.tabs.overview.main.recent-orders.columns.d.label",
                  kind: "date",
                },
                {
                  id: "t",
                  label: "views.detail.tabs.overview.main.recent-orders.columns.t.label",
                  kind: "money",
                },
                {
                  id: "s",
                  label: "views.detail.tabs.overview.main.recent-orders.columns.s.label",
                  kind: "chip",
                },
              ],
            },
          ],
          side: [
            {
              id: "roles",
              type: "list",
              title: "views.detail.tabs.overview.side.roles.title",
              items: [],
            },
            {
              id: "customer-groups",
              type: "list",
              title: "views.detail.tabs.overview.side.customer-groups.title",
              items: [],
            },
            {
              id: "outside-identities",
              type: "list",
              title: "views.detail.tabs.overview.side.outside-identities.title",
              note: "views.detail.tabs.overview.side.outside-identities.note",
              items: [],
            },
            {
              id: "remarks",
              type: "timeline",
              title: "views.detail.tabs.overview.side.remarks.title",
            },
          ],
        },
        {
          id: "sessions",
          label: "views.detail.tabs.sessions.label",
          main: [
            {
              id: "where-this-account-is-signed-in",
              type: "table",
              title: "views.detail.tabs.sessions.main.where-this-account-is-signed-in.title",
              actions: [
                {
                  id: "end-all",
                  label:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.actions.end-all.label",
                  icon: "logout",
                  operation: revokeAllUserSessions,
                  to: "dialog:revokeAll",
                },
              ],
              columns: [
                {
                  id: "dev",
                  label:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.columns.dev.label",
                  kind: "title",
                },
                {
                  id: "ip",
                  label:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.columns.ip.label",
                  kind: "code",
                },
                {
                  id: "last",
                  label:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.columns.last.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "end-this-session",
                  label:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.rowActions.end-this-session.label",
                  icon: "logout",
                  tone: "danger",
                  operation: revokeUserSession,
                  toast:
                    "views.detail.tabs.sessions.main.where-this-account-is-signed-in.rowActions.end-this-session.toast",
                },
              ],
            },
          ],
        },
        {
          id: "activity",
          label: "views.detail.tabs.activity.label",
          main: [
            {
              id: "sign-ins-and-security-changes",
              type: "timeline",
              title: "views.detail.tabs.activity.main.sign-ins-and-security-changes.title",
            },
          ],
        },
        {
          id: "addresses",
          label: "views.detail.tabs.addresses.label",
          main: [
            {
              id: "address-book",
              type: "list",
              title: "views.detail.tabs.addresses.main.address-book.title",
              items: [],
            },
          ],
        },
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "change-history",
              type: "timeline",
              title: "views.detail.tabs.history.main.change-history.title",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/people/users/new",
      back: "list",
      sections: [
        {
          id: "identity",
          title: "views.form.sections.identity.title",
          fields: [
            {
              id: "first",
              label: "views.form.sections.identity.fields.first.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "last",
              label: "views.form.sections.identity.fields.last.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "email",
              label: "views.form.sections.identity.fields.email.label",
              kind: "email",
              required: true,
              ltr: true,
              help: "views.form.sections.identity.fields.email.help",
            },
            {
              id: "phone",
              label: "views.form.sections.identity.fields.phone.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.identity.fields.phone.help",
              placeholder: "views.form.sections.identity.fields.phone.placeholder",
            },
            {
              id: "locale",
              label: "views.form.sections.identity.fields.locale.label",
              kind: "select",
              width: "half",
            },
          ],
        },
        {
          id: "communication",
          title: "views.form.sections.communication.title",
          fields: [
            {
              id: "verify",
              label: "views.form.sections.communication.fields.verify.label",
              kind: "toggle",
              help: "views.form.sections.communication.fields.verify.help",
            },
            {
              id: "consent",
              label: "views.form.sections.communication.fields.consent.label",
              kind: "toggle",
              help: "views.form.sections.communication.fields.consent.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "a-new-admin",
          type: "callout",
          title: "views.form.side.a-new-admin.title",
          tone: "info",
          body: "views.form.side.a-new-admin.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createUser,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/people/users/[id]/edit",
      back: "detail",
      sections: [
        {
          id: "profile",
          title: "views.edit.sections.profile.title",
          fields: [
            {
              id: "first",
              label: "views.edit.sections.profile.fields.first.label",
              kind: "text",
              width: "half",
            },
            {
              id: "last",
              label: "views.edit.sections.profile.fields.last.label",
              kind: "text",
              width: "half",
            },
            {
              id: "email",
              label: "views.edit.sections.profile.fields.email.label",
              kind: "readonly",
              help: "views.edit.sections.profile.fields.email.help",
            },
            {
              id: "phone",
              label: "views.edit.sections.profile.fields.phone.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.edit.sections.profile.fields.phone.help",
            },
            {
              id: "locale",
              label: "views.edit.sections.profile.fields.locale.label",
              kind: "select",
              width: "half",
              help: "views.edit.sections.profile.fields.locale.help",
            },
            {
              id: "consent",
              label: "views.edit.sections.profile.fields.consent.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateUser,
        toast: "views.edit.submit.toast",
      },
    },
    privacy: {
      kind: "custom",
      title: "views.privacy.title",
      subtitle: "views.privacy.subtitle",
      path: "/people/users/privacy",
      back: "list",
    },
  },
  dialogs: {
    grant: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.grant.title",
      body: "dialogs.grant.body",
      fields: [
        {
          id: "until",
          label: "dialogs.grant.fields.until.label",
          kind: "date",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.grant.confirm.label",
        operation: updateUserRoleGrant,
      },
      toast: "dialogs.grant.toast",
    },
    unlink: {
      kind: "confirm",
      title: "dialogs.unlink.title",
      body: "dialogs.unlink.body",
      confirm: {
        id: "confirm",
        label: "dialogs.unlink.confirm.label",
        operation: unlinkUserIdentity,
      },
      toast: "dialogs.unlink.toast",
    },
    delAddress: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delAddress.title",
      body: "dialogs.delAddress.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delAddress.confirm.label",
        operation: deleteUserAddress,
      },
      toast: "dialogs.delAddress.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      callout: {
        tone: "warning",
        body: "dialogs.delete.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteUser,
      },
      toast: "dialogs.delete.toast",
    },
    deactivate: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deactivate.title",
      body: "dialogs.deactivate.body",
      callout: {
        tone: "warning",
        body: "dialogs.deactivate.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deactivate.confirm.label",
        operation: deactivateUser,
      },
      toast: "dialogs.deactivate.toast",
    },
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
          placeholder: "dialogs.email.fields.new.placeholder",
        },
        {
          id: "known",
          label: "dialogs.email.fields.known.label",
          kind: "toggle",
          help: "dialogs.email.fields.known.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.email.confirm.label",
        operation: changeUserEmail,
      },
      toast: "dialogs.email.toast",
    },
    role: {
      kind: "form",
      icon: "shieldCheck",
      title: "dialogs.role.title",
      body: "dialogs.role.body",
      fields: [
        {
          id: "password",
          label: "dialogs.role.fields.password.label",
          kind: "password",
          required: true,
          help: "dialogs.role.fields.password.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.role.confirm.label",
        operation: changeUserRole,
      },
      toast: "dialogs.role.toast",
    },
    demote: {
      kind: "confirm",
      tone: "danger",
      icon: "shield",
      title: "dialogs.demote.title",
      body: "dialogs.demote.body",
      callout: {
        tone: "warning",
        body: "dialogs.demote.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.demote.confirm.label",
        operation: changeUserRole,
      },
      toast: "dialogs.demote.toast",
    },
    roles: {
      kind: "form",
      icon: "shieldCheck",
      title: "dialogs.roles.title",
      body: "dialogs.roles.body",
      fields: [
        {
          id: "roles",
          label: "dialogs.roles.fields.roles.label",
          kind: "checks",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.roles.confirm.label",
        operation: replaceUserRoles,
      },
      toast: "dialogs.roles.toast",
    },
    absorbPick: {
      kind: "form",
      icon: "users",
      title: "dialogs.absorbPick.title",
      body: "dialogs.absorbPick.body",
      fields: [
        {
          id: "src",
          label: "dialogs.absorbPick.fields.src.label",
          kind: "select",
          required: true,
        },
        {
          id: "reason",
          label: "dialogs.absorbPick.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.absorbPick.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.absorbPick.confirm.label",
        operation: absorbUser,
        to: "dialog:absorb",
      },
    },
    absorb: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.absorb.title",
      callout: {
        tone: "danger",
        body: "dialogs.absorb.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.absorb.confirm.label",
        operation: absorbUser,
      },
      toast: "dialogs.absorb.toast",
    },
    phoneOverride: {
      kind: "form",
      tone: "danger",
      icon: "phone",
      title: "dialogs.phoneOverride.title",
      body: "dialogs.phoneOverride.body",
      callout: {
        tone: "warning",
        body: "dialogs.phoneOverride.callout.body",
      },
      fields: [
        {
          id: "cur",
          label: "dialogs.phoneOverride.fields.cur.label",
          kind: "readonly",
        },
        {
          id: "phone",
          label: "dialogs.phoneOverride.fields.phone.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "reason",
          label: "dialogs.phoneOverride.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.phoneOverride.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.phoneOverride.confirm.label",
        operation: overrideUserPhone,
      },
      toast: "dialogs.phoneOverride.toast",
    },
    secondFactor: {
      kind: "confirm",
      tone: "danger",
      icon: "shield",
      title: "dialogs.secondFactor.title",
      body: "dialogs.secondFactor.body",
      confirm: {
        id: "confirm",
        label: "dialogs.secondFactor.confirm.label",
        operation: removeUserSecondFactor,
      },
      toast: "dialogs.secondFactor.toast",
    },
    revokeAll: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revokeAll.title",
      body: "dialogs.revokeAll.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revokeAll.confirm.label",
        operation: revokeAllUserSessions,
      },
      toast: "dialogs.revokeAll.toast",
    },
    export: {
      kind: "form",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      callout: {
        tone: "info",
        body: "dialogs.export.callout.body",
      },
      design: ["fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: exportUsers,
      },
      toast: "dialogs.export.toast",
    },
  },
};
