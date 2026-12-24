/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createOrganization,
  createOrganizationInvitation,
  deleteOrganization,
  getOrganization,
  issueStorefrontKey,
  listOrganizationInvitations,
  listOrganizationMembers,
  listOrganizations,
  listStorefrontKeys,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  revokeStorefrontKey,
  updateOrganization,
  updateOrganizationMember,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "organizations",
  nav: "people.organizations",
  title: "title",
  operations: [
    createOrganization,
    createOrganizationInvitation,
    deleteOrganization,
    getOrganization,
    issueStorefrontKey,
    listOrganizationInvitations,
    listOrganizationMembers,
    listOrganizations,
    listStorefrontKeys,
    removeOrganizationMember,
    revokeOrganizationInvitation,
    revokeStorefrontKey,
    updateOrganization,
    updateOrganizationMember,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/people/organizations",
      actions: [
        {
          id: "new-organisation",
          label: "views.list.actions.new-organisation.label",
          icon: "plus",
          primary: true,
          operation: createOrganization,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chips",
        },
        {
          id: "members",
          label: "views.list.columns.members.label",
          kind: "num",
        },
        {
          id: "contact",
          label: "views.list.columns.contact.label",
          kind: "code",
        },
        {
          id: "created",
          label: "views.list.columns.created.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["status"],
        meta: ["contact"],
        end: "members",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getOrganization,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateOrganization,
          to: "view:edit",
        },
        {
          id: "suspend",
          label: "views.list.rowActions.suspend.label",
          icon: "pause",
          operation: updateOrganization,
          to: "dialog:suspend",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteOrganization,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "building",
        action: {
          id: "new-organisation",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/people/organizations/[id]",
      back: "list",
      actions: [
        {
          id: "invite",
          label: "views.detail.actions.invite.label",
          icon: "mail",
          operation: createOrganizationInvitation,
          to: "dialog:invite",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateOrganization,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "new-storefront-key",
          label: "views.detail.more.new-storefront-key.label",
          icon: "key",
          operation: issueStorefrontKey,
          to: "dialog:issueKey",
        },
        {
          id: "suspend",
          label: "views.detail.more.suspend.label",
          icon: "pause",
          operation: updateOrganization,
          to: "dialog:suspend",
        },
        {
          id: "archive",
          label: "views.detail.more.archive.label",
          icon: "archive",
          operation: updateOrganization,
          to: "dialog:archive",
        },
        {
          id: "delete-organisation",
          label: "views.detail.more.delete-organisation.label",
          icon: "trash",
          tone: "danger",
          operation: deleteOrganization,
          to: "dialog:deleteActive",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "particulars",
              type: "fields",
              title: "views.detail.tabs.overview.main.particulars.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.overview.main.particulars.actions.edit.label",
                  icon: "edit",
                  operation: updateOrganization,
                  to: "view:edit",
                },
              ],
              rows: [
                {
                  id: "name",
                  label: "views.detail.tabs.overview.main.particulars.rows.name.label",
                  kind: "text",
                },
                {
                  id: "key",
                  label: "views.detail.tabs.overview.main.particulars.rows.key.label",
                  kind: "code",
                },
                {
                  id: "legal-name",
                  label: "views.detail.tabs.overview.main.particulars.rows.legal-name.label",
                  kind: "text",
                },
                {
                  id: "registration-number",
                  label:
                    "views.detail.tabs.overview.main.particulars.rows.registration-number.label",
                  kind: "code",
                },
                {
                  id: "vat-id",
                  label: "views.detail.tabs.overview.main.particulars.rows.vat-id.label",
                  kind: "code",
                },
                {
                  id: "vat-id-country",
                  label: "views.detail.tabs.overview.main.particulars.rows.vat-id-country.label",
                  kind: "code",
                },
                {
                  id: "contact-email",
                  label: "views.detail.tabs.overview.main.particulars.rows.contact-email.label",
                  kind: "code",
                },
                {
                  id: "contact-phone",
                  label: "views.detail.tabs.overview.main.particulars.rows.contact-phone.label",
                  kind: "code",
                },
                {
                  id: "status",
                  label: "views.detail.tabs.overview.main.particulars.rows.status.label",
                  kind: "chip",
                },
              ],
            },
            {
              id: "danger-zone",
              type: "callout",
              title: "views.detail.tabs.overview.main.danger-zone.title",
              tone: "danger",
              body: "views.detail.tabs.overview.main.danger-zone.body",
              action: {
                id: "suspend",
                label: "views.detail.tabs.overview.main.danger-zone.action.label",
                icon: "pause",
                to: "dialog:suspend",
              },
            },
          ],
        },
        {
          id: "members",
          label: "views.detail.tabs.members.label",
          main: [
            {
              id: "members",
              type: "table",
              title: "views.detail.tabs.members.main.members.title",
              note: "views.detail.tabs.members.main.members.note",
              actions: [
                {
                  id: "invite",
                  label: "views.detail.tabs.members.main.members.actions.invite.label",
                  icon: "plus",
                  operation: createOrganizationInvitation,
                  to: "dialog:invite",
                },
                {
                  id: "refresh",
                  label: "views.detail.tabs.members.main.members.actions.refresh.label",
                  icon: "refresh",
                  operation: listOrganizationMembers,
                },
              ],
              columns: [
                {
                  id: "who",
                  label: "views.detail.tabs.members.main.members.columns.who.label",
                  kind: "person",
                },
                {
                  id: "role",
                  label: "views.detail.tabs.members.main.members.columns.role.label",
                  kind: "chip",
                },
                {
                  id: "status",
                  label: "views.detail.tabs.members.main.members.columns.status.label",
                  kind: "chip",
                },
                {
                  id: "until",
                  label: "views.detail.tabs.members.main.members.columns.until.label",
                  kind: "date",
                },
                {
                  id: "since",
                  label: "views.detail.tabs.members.main.members.columns.since.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "change-role",
                  label: "views.detail.tabs.members.main.members.rowActions.change-role.label",
                  icon: "shieldCheck",
                  operation: updateOrganizationMember,
                  to: "dialog:memberRole",
                },
                {
                  id: "set-an-end-date",
                  label: "views.detail.tabs.members.main.members.rowActions.set-an-end-date.label",
                  icon: "calendar",
                  operation: updateOrganizationMember,
                  to: "dialog:memberUntil",
                },
                {
                  id: "member-suspend",
                  label: "views.detail.tabs.members.main.members.rowActions.member-suspend.label",
                  icon: "pause",
                  operation: updateOrganizationMember,
                  to: "dialog:memberSuspend",
                },
                {
                  id: "member-reactivate",
                  label:
                    "views.detail.tabs.members.main.members.rowActions.member-reactivate.label",
                  icon: "play",
                  operation: updateOrganizationMember,
                  toast:
                    "views.detail.tabs.members.main.members.rowActions.member-reactivate.toast",
                },
                {
                  id: "remove-from-organisation",
                  label:
                    "views.detail.tabs.members.main.members.rowActions.remove-from-organisation.label",
                  icon: "logout",
                  tone: "danger",
                  operation: removeOrganizationMember,
                  to: "dialog:memberRemove",
                },
              ],
            },
          ],
        },
        {
          id: "invitations",
          label: "views.detail.tabs.invitations.label",
          main: [
            {
              id: "invitations",
              type: "table",
              title: "views.detail.tabs.invitations.main.invitations.title",
              note: "views.detail.tabs.invitations.main.invitations.note",
              actions: [
                {
                  id: "new-invitation",
                  label:
                    "views.detail.tabs.invitations.main.invitations.actions.new-invitation.label",
                  icon: "plus",
                  operation: createOrganizationInvitation,
                  to: "dialog:invite",
                },
                {
                  id: "refresh",
                  label: "views.detail.tabs.invitations.main.invitations.actions.refresh.label",
                  icon: "refresh",
                  operation: listOrganizationInvitations,
                },
              ],
              columns: [
                {
                  id: "email",
                  label: "views.detail.tabs.invitations.main.invitations.columns.email.label",
                  kind: "text",
                },
                {
                  id: "role",
                  label: "views.detail.tabs.invitations.main.invitations.columns.role.label",
                  kind: "chip",
                },
                {
                  id: "status",
                  label: "views.detail.tabs.invitations.main.invitations.columns.status.label",
                  kind: "chip",
                },
                {
                  id: "exp",
                  label: "views.detail.tabs.invitations.main.invitations.columns.exp.label",
                  kind: "date",
                },
                {
                  id: "sent",
                  label: "views.detail.tabs.invitations.main.invitations.columns.sent.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "revoke-invitation",
                  label:
                    "views.detail.tabs.invitations.main.invitations.rowActions.revoke-invitation.label",
                  icon: "x",
                  tone: "danger",
                  operation: revokeOrganizationInvitation,
                  to: "dialog:revokeInvite",
                },
              ],
              foot: "new-invitation",
            },
            {
              id: "an-expired-invitation-blocks-a-new-one",
              type: "callout",
              title:
                "views.detail.tabs.invitations.main.an-expired-invitation-blocks-a-new-one.title",
              tone: "warning",
              body: "views.detail.tabs.invitations.main.an-expired-invitation-blocks-a-new-one.body",
            },
          ],
        },
        {
          id: "storefront-keys",
          label: "views.detail.tabs.storefront-keys.label",
          main: [
            {
              id: "a-storefront-key-is-not-a-secret",
              type: "callout",
              title:
                "views.detail.tabs.storefront-keys.main.a-storefront-key-is-not-a-secret.title",
              tone: "info",
              body: "views.detail.tabs.storefront-keys.main.a-storefront-key-is-not-a-secret.body",
            },
            {
              id: "keys",
              type: "table",
              title: "views.detail.tabs.storefront-keys.main.keys.title",
              actions: [
                {
                  id: "new-key",
                  label: "views.detail.tabs.storefront-keys.main.keys.actions.new-key.label",
                  icon: "plus",
                  operation: issueStorefrontKey,
                  to: "dialog:issueKey",
                },
                {
                  id: "refresh",
                  label: "views.detail.tabs.storefront-keys.main.keys.actions.refresh.label",
                  icon: "refresh",
                  operation: listStorefrontKeys,
                },
              ],
              columns: [
                {
                  id: "label",
                  label: "views.detail.tabs.storefront-keys.main.keys.columns.label.label",
                  kind: "title",
                },
                {
                  id: "key",
                  label: "views.detail.tabs.storefront-keys.main.keys.columns.key.label",
                  kind: "code",
                },
                {
                  id: "status",
                  label: "views.detail.tabs.storefront-keys.main.keys.columns.status.label",
                  kind: "chip",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.storefront-keys.main.keys.columns.created.label",
                  kind: "date",
                },
                {
                  id: "revoked",
                  label: "views.detail.tabs.storefront-keys.main.keys.columns.revoked.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "revoke",
                  label: "views.detail.tabs.storefront-keys.main.keys.rowActions.revoke.label",
                  icon: "trash",
                  tone: "danger",
                  operation: revokeStorefrontKey,
                  to: "dialog:revokeKey",
                },
              ],
              foot: "new-key",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/people/organizations/new",
      back: "list",
      sections: [
        {
          id: "name-and-address",
          title: "views.form.sections.name-and-address.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.name-and-address.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.name-and-address.fields.name.help",
            },
            {
              id: "key",
              label: "views.form.sections.name-and-address.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.name-and-address.fields.key.help",
            },
            {
              id: "status",
              label: "views.form.sections.name-and-address.fields.status.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "active",
                  label: "views.form.sections.name-and-address.fields.status.options.active.label",
                },
                {
                  id: "suspended",
                  label:
                    "views.form.sections.name-and-address.fields.status.options.suspended.label",
                },
                {
                  id: "archived",
                  label:
                    "views.form.sections.name-and-address.fields.status.options.archived.label",
                },
              ],
            },
          ],
        },
        {
          id: "legal-particulars",
          title: "views.form.sections.legal-particulars.title",
          description: "views.form.sections.legal-particulars.description",
          fields: [
            {
              id: "legal",
              label: "views.form.sections.legal-particulars.fields.legal.label",
              kind: "text",
            },
            {
              id: "reg",
              label: "views.form.sections.legal-particulars.fields.reg.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "vat",
              label: "views.form.sections.legal-particulars.fields.vat.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "vatc",
              label: "views.form.sections.legal-particulars.fields.vatc.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.legal-particulars.fields.vatc.help",
            },
          ],
        },
        {
          id: "contact",
          title: "views.form.sections.contact.title",
          fields: [
            {
              id: "email",
              label: "views.form.sections.contact.fields.email.label",
              kind: "email",
              ltr: true,
              width: "half",
            },
            {
              id: "phone",
              label: "views.form.sections.contact.fields.phone.label",
              kind: "text",
              ltr: true,
              width: "half",
              placeholder: "views.form.sections.contact.fields.phone.placeholder",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createOrganization,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/people/organizations/[id]/edit",
      back: "detail",
      editPath: "/people/organizations/[id]/edit",
      sections: [
        {
          id: "status",
          title: "views.edit.sections.status.title",
          fields: [
            {
              id: "status",
              label: "views.edit.sections.status.fields.status.label",
              kind: "radio",
              options: [
                {
                  id: "active",
                  label: "views.edit.sections.status.fields.status.options.active.label",
                  description:
                    "views.edit.sections.status.fields.status.options.active.description",
                },
                {
                  id: "suspended",
                  label: "views.edit.sections.status.fields.status.options.suspended.label",
                  description:
                    "views.edit.sections.status.fields.status.options.suspended.description",
                },
                {
                  id: "archived",
                  label: "views.edit.sections.status.fields.status.options.archived.label",
                  description:
                    "views.edit.sections.status.fields.status.options.archived.description",
                },
              ],
            },
          ],
        },
        {
          id: "name-and-key",
          title: "views.edit.sections.name-and-key.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.name-and-key.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.edit.sections.name-and-key.fields.key.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.edit.sections.name-and-key.fields.key.help",
            },
          ],
        },
        {
          id: "legal-particulars-and-contact",
          title: "views.edit.sections.legal-particulars-and-contact.title",
          fields: [
            {
              id: "legal",
              label: "views.edit.sections.legal-particulars-and-contact.fields.legal.label",
              kind: "text",
            },
            {
              id: "reg",
              label: "views.edit.sections.legal-particulars-and-contact.fields.reg.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "vat",
              label: "views.edit.sections.legal-particulars-and-contact.fields.vat.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "email",
              label: "views.edit.sections.legal-particulars-and-contact.fields.email.label",
              kind: "email",
              ltr: true,
              width: "half",
            },
            {
              id: "phone",
              label: "views.edit.sections.legal-particulars-and-contact.fields.phone.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
          ],
        },
      ],
      side: [
        {
          id: "if-you-administer-this-organisation",
          type: "callout",
          title: "views.edit.side.if-you-administer-this-organisation.title",
          tone: "warning",
          body: "views.edit.side.if-you-administer-this-organisation.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateOrganization,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    suspend: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.suspend.title",
      body: "dialogs.suspend.body",
      confirm: {
        id: "confirm",
        label: "dialogs.suspend.confirm.label",
        operation: updateOrganization,
      },
      toast: "dialogs.suspend.toast",
    },
    archive: {
      kind: "confirm",
      icon: "archive",
      title: "dialogs.archive.title",
      body: "dialogs.archive.body",
      confirm: {
        id: "confirm",
        label: "dialogs.archive.confirm.label",
        operation: updateOrganization,
      },
      toast: "dialogs.archive.toast",
    },
    deleteActive: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteActive.title",
      body: "dialogs.deleteActive.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteActive.confirm.label",
        operation: updateOrganization,
      },
      toast: "dialogs.deleteActive.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteOrganization,
      },
      toast: "dialogs.delete.toast",
    },
    invite: {
      kind: "form",
      icon: "mail",
      title: "dialogs.invite.title",
      callout: {
        tone: "info",
        body: "dialogs.invite.callout.body",
      },
      fields: [
        {
          id: "email",
          label: "dialogs.invite.fields.email.label",
          kind: "email",
          required: true,
          ltr: true,
        },
        {
          id: "role",
          label: "dialogs.invite.fields.role.label",
          kind: "select",
          help: "dialogs.invite.fields.role.help",
          options: [
            {
              id: "no-role",
              label: "dialogs.invite.fields.role.options.no-role.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.invite.confirm.label",
        operation: createOrganizationInvitation,
      },
      toast: "dialogs.invite.toast",
    },
    revokeInvite: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revokeInvite.title",
      body: "dialogs.revokeInvite.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revokeInvite.confirm.label",
        operation: revokeOrganizationInvitation,
      },
      toast: "dialogs.revokeInvite.toast",
    },
    memberRole: {
      kind: "form",
      icon: "shieldCheck",
      title: "dialogs.memberRole.title",
      body: "dialogs.memberRole.body",
      fields: [
        {
          id: "role",
          label: "dialogs.memberRole.fields.role.label",
          kind: "radio",
          options: [
            {
              id: "no-role",
              label: "dialogs.memberRole.fields.role.options.no-role.label",
              description: "dialogs.memberRole.fields.role.options.no-role.description",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.memberRole.confirm.label",
        operation: updateOrganizationMember,
      },
      toast: "dialogs.memberRole.toast",
    },
    memberUntil: {
      kind: "form",
      icon: "calendar",
      title: "dialogs.memberUntil.title",
      body: "dialogs.memberUntil.body",
      fields: [
        {
          id: "until",
          label: "dialogs.memberUntil.fields.until.label",
          kind: "datetime",
          help: "dialogs.memberUntil.fields.until.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.memberUntil.confirm.label",
        operation: updateOrganizationMember,
      },
      toast: "dialogs.memberUntil.toast",
    },
    memberSuspend: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.memberSuspend.title",
      body: "dialogs.memberSuspend.body",
      confirm: {
        id: "confirm",
        label: "dialogs.memberSuspend.confirm.label",
        operation: updateOrganizationMember,
      },
      toast: "dialogs.memberSuspend.toast",
    },
    memberRemove: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.memberRemove.title",
      body: "dialogs.memberRemove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.memberRemove.confirm.label",
        operation: removeOrganizationMember,
      },
      toast: "dialogs.memberRemove.toast",
    },
    issueKey: {
      kind: "form",
      icon: "key",
      title: "dialogs.issueKey.title",
      body: "dialogs.issueKey.body",
      fields: [
        {
          id: "label",
          label: "dialogs.issueKey.fields.label.label",
          kind: "text",
          required: true,
          help: "dialogs.issueKey.fields.label.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.issueKey.confirm.label",
        operation: issueStorefrontKey,
      },
      toast: "dialogs.issueKey.toast",
    },
    revokeKey: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.revokeKey.title",
      body: "dialogs.revokeKey.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revokeKey.confirm.label",
        operation: revokeStorefrontKey,
      },
      toast: "dialogs.revokeKey.toast",
    },
  },
};
