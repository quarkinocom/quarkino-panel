/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCoupon,
  createCouponRulebook,
  deleteCoupon,
  getCoupon,
  getCouponRulebook,
  listCouponRulebooks,
  listCoupons,
  publishCouponRulebook,
  updateCoupon,
  updateCouponRulebook,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "coupons",
  nav: "commerce.coupons",
  title: "title",
  operations: [
    createCoupon,
    createCouponRulebook,
    deleteCoupon,
    getCoupon,
    getCouponRulebook,
    listCouponRulebooks,
    listCoupons,
    publishCouponRulebook,
    updateCoupon,
    updateCouponRulebook,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/commerce/coupons",
      actions: [
        {
          id: "promotions",
          label: "views.list.actions.promotions.label",
          icon: "layers",
          operation: listCouponRulebooks,
          to: "view:rulebooks",
        },
        {
          id: "new-code",
          label: "views.list.actions.new-code.label",
          icon: "plus",
          primary: true,
          operation: createCoupon,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "code",
          label: "views.list.columns.code.label",
          kind: "code",
        },
        {
          id: "desc",
          label: "views.list.columns.desc.label",
          kind: "text",
        },
        {
          id: "used",
          label: "views.list.columns.used.label",
          kind: "num",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "created",
          label: "views.list.columns.created.label",
          kind: "date",
        },
        {
          id: "on",
          label: "views.list.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "code",
        sub: "desc",
        chips: ["status"],
        end: "used",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getCoupon,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateCoupon,
          to: "view:edit",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "pause",
          operation: updateCoupon,
          toast: "views.list.rowActions.switch-off.toast",
        },
        {
          id: "switch-on",
          label: "views.list.rowActions.switch-on.label",
          icon: "play",
          operation: updateCoupon,
          toast: "views.list.rowActions.switch-on.toast",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCoupon,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "ticket",
        action: {
          id: "new-code",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/commerce/coupons/[id]",
      back: "list",
      actions: [
        {
          id: "switch-off",
          label: "views.detail.actions.switch-off.label",
          icon: "pause",
          operation: updateCoupon,
          toast: "views.detail.actions.switch-off.toast",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateCoupon,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "open-the-promotion",
          label: "views.detail.more.open-the-promotion.label",
          icon: "layers",
          operation: getCouponRulebook,
          to: "view:rulebook",
        },
        {
          id: "delete",
          label: "views.detail.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCoupon,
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
                  id: "times-used",
                  label: "views.detail.tabs.overview.main.stats.items.times-used.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "code",
              type: "fields",
              title: "views.detail.tabs.overview.side.code.title",
              rows: [
                {
                  id: "code",
                  label: "views.detail.tabs.overview.side.code.rows.code.label",
                  kind: "code",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.overview.side.code.rows.description.label",
                  kind: "text",
                },
                {
                  id: "on",
                  label: "views.detail.tabs.overview.side.code.rows.on.label",
                  kind: "bool",
                },
                {
                  id: "updated",
                  label: "views.detail.tabs.overview.side.code.rows.updated.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "the-code-s-own-rules",
          label: "views.detail.tabs.the-code-s-own-rules.label",
          main: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.the-code-s-own-rules.main.callout.body",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/commerce/coupons/new",
      back: "list",
      sections: [
        {
          id: "code",
          title: "views.form.sections.code.title",
          fields: [
            {
              id: "code",
              label: "views.form.sections.code.fields.code.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.code.fields.code.help",
            },
            {
              id: "active",
              label: "views.form.sections.code.fields.active.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "desc",
              label: "views.form.sections.code.fields.desc.label",
              kind: "textarea",
              help: "views.form.sections.code.fields.desc.help",
            },
          ],
        },
        {
          id: "what-for",
          title: "views.form.sections.what-for.title",
          description: "views.form.sections.what-for.description",
          fields: [
            {
              id: "effects",
              label: "views.form.sections.what-for.fields.effects.label",
              kind: "code",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createCoupon,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/commerce/coupons/[id]/edit",
      back: "detail",
      editPath: "/commerce/coupons/[id]/edit",
      sections: [
        {
          id: "code",
          title: "views.edit.sections.code.title",
          fields: [
            {
              id: "code",
              label: "views.edit.sections.code.fields.code.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.edit.sections.code.fields.code.help",
            },
            {
              id: "active",
              label: "views.edit.sections.code.fields.active.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "desc",
              label: "views.edit.sections.code.fields.desc.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "rules",
          title: "views.edit.sections.rules.title",
          description: "views.edit.sections.rules.description",
          fields: [
            {
              id: "rules",
              label: "views.edit.sections.rules.fields.rules.label",
              kind: "code",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateCoupon,
        toast: "views.edit.submit.toast",
      },
    },
    rulebooks: {
      kind: "list",
      title: "views.rulebooks.title",
      subtitle: "views.rulebooks.subtitle",
      path: "/commerce/coupons/promotions",
      back: "list",
      actions: [
        {
          id: "codes",
          label: "views.rulebooks.actions.codes.label",
          icon: "ticket",
          operation: listCoupons,
          to: "view:list",
        },
        {
          id: "new-promotion",
          label: "views.rulebooks.actions.new-promotion.label",
          icon: "plus",
          primary: true,
          operation: createCouponRulebook,
          to: "dialog:newRulebook",
        },
      ],
      search: "views.rulebooks.search",
      filters: [
        {
          id: "created",
          label: "views.rulebooks.filters.created.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.rulebooks.columns.name.label",
          kind: "title",
        },
        {
          id: "state",
          label: "views.rulebooks.columns.state.label",
          kind: "chips",
        },
        {
          id: "rules",
          label: "views.rulebooks.columns.rules.label",
          kind: "num",
        },
        {
          id: "aud",
          label: "views.rulebooks.columns.aud.label",
          kind: "text",
        },
        {
          id: "pub",
          label: "views.rulebooks.columns.pub.label",
          kind: "date",
        },
        {
          id: "upd",
          label: "views.rulebooks.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        chips: ["state"],
        meta: ["pub"],
        end: "rules",
      },
      rowActions: [
        {
          id: "open",
          label: "views.rulebooks.rowActions.open.label",
          icon: "eye",
          operation: getCouponRulebook,
          to: "view:rulebook",
        },
        {
          id: "edit-the-draft",
          label: "views.rulebooks.rowActions.edit-the-draft.label",
          icon: "edit",
          operation: updateCouponRulebook,
          to: "view:rulebookEdit",
        },
        {
          id: "publish",
          label: "views.rulebooks.rowActions.publish.label",
          icon: "send",
          operation: publishCouponRulebook,
          to: "dialog:publish",
        },
      ],
      open: "view:rulebook",
      empty: {
        title: "views.rulebooks.empty.title",
        body: "views.rulebooks.empty.body",
        icon: "layers",
        action: {
          id: "new-promotion",
          label: "views.rulebooks.empty.action.label",
          icon: "plus",
          to: "dialog:newRulebook",
        },
      },
    },
    rulebook: {
      kind: "detail",
      title: "title",
      path: "/commerce/coupons/promotions/[id]",
      back: "rulebooks",
      actions: [
        {
          id: "edit-the-draft",
          label: "views.rulebook.actions.edit-the-draft.label",
          icon: "edit",
          operation: updateCouponRulebook,
          to: "view:rulebookEdit",
        },
        {
          id: "publish-version-4",
          label: "views.rulebook.actions.publish-version-4.label",
          icon: "send",
          primary: true,
          operation: publishCouponRulebook,
          to: "dialog:publish",
        },
      ],
      more: [
        {
          id: "rename",
          label: "views.rulebook.more.rename.label",
          icon: "edit",
          operation: updateCouponRulebook,
          to: "dialog:rename",
        },
      ],
      tabs: [
        {
          id: "draft",
          label: "views.rulebook.tabs.draft.label",
          main: [
            {
              id: "draft-rules",
              type: "list",
              title: "views.rulebook.tabs.draft.main.draft-rules.title",
              actions: [
                {
                  id: "edit",
                  label: "views.rulebook.tabs.draft.main.draft-rules.actions.edit.label",
                  icon: "edit",
                  operation: updateCouponRulebook,
                  to: "view:rulebookEdit",
                },
              ],
              items: [],
            },
          ],
          side: [
            {
              id: "audience",
              type: "fields",
              title: "views.rulebook.tabs.draft.side.audience.title",
              note: "views.rulebook.tabs.draft.side.audience.note",
              rows: [
                {
                  id: "saved-view",
                  label: "views.rulebook.tabs.draft.side.audience.rows.saved-view.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "who-publishes",
              type: "callout",
              title: "views.rulebook.tabs.draft.side.who-publishes.title",
              tone: "info",
              body: "views.rulebook.tabs.draft.side.who-publishes.body",
            },
          ],
        },
        {
          id: "published-version",
          label: "views.rulebook.tabs.published-version.label",
          main: [
            {
              id: "version-3",
              type: "fields",
              title: "views.rulebook.tabs.published-version.main.version-3.title",
              rows: [
                {
                  id: "published",
                  label:
                    "views.rulebook.tabs.published-version.main.version-3.rows.published.label",
                  kind: "text",
                },
                {
                  id: "audience",
                  label: "views.rulebook.tabs.published-version.main.version-3.rows.audience.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "rules-of-this-version-immutable",
              type: "list",
              title:
                "views.rulebook.tabs.published-version.main.rules-of-this-version-immutable.title",
              note: "views.rulebook.tabs.published-version.main.rules-of-this-version-immutable.note",
              items: [],
            },
          ],
        },
      ],
    },
    rulebookEdit: {
      kind: "form",
      title: "views.rulebookEdit.title",
      path: "/commerce/coupons/promotions/[id]/edit",
      back: "rulebook",
      sections: [
        {
          id: "promotion",
          title: "views.rulebookEdit.sections.promotion.title",
          fields: [
            {
              id: "name",
              label: "views.rulebookEdit.sections.promotion.fields.name.label",
              kind: "text",
              required: true,
              help: "views.rulebookEdit.sections.promotion.fields.name.help",
            },
            {
              id: "aud",
              label: "views.rulebookEdit.sections.promotion.fields.aud.label",
              kind: "select",
              help: "views.rulebookEdit.sections.promotion.fields.aud.help",
            },
          ],
        },
        {
          id: "rules",
          title: "views.rulebookEdit.sections.rules.title",
          description: "views.rulebookEdit.sections.rules.description",
          fields: [
            {
              id: "rules",
              label: "views.rulebookEdit.sections.rules.fields.rules.label",
              kind: "repeater",
              columns: [
                {
                  id: "rule",
                  label: "views.rulebookEdit.sections.rules.fields.rules.columns.rule.label",
                },
                {
                  id: "setting",
                  label: "views.rulebookEdit.sections.rules.fields.rules.columns.setting.label",
                },
              ],
              add: "views.rulebookEdit.sections.rules.fields.rules.add",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.rulebookEdit.submit.label",
        operation: updateCouponRulebook,
        toast: "views.rulebookEdit.submit.toast",
      },
    },
  },
  dialogs: {
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteCoupon,
      },
      toast: "dialogs.delete.toast",
    },
    newRulebook: {
      kind: "form",
      icon: "layers",
      title: "dialogs.newRulebook.title",
      fields: [
        {
          id: "name",
          label: "dialogs.newRulebook.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.newRulebook.fields.name.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newRulebook.confirm.label",
        operation: createCouponRulebook,
      },
      toast: "dialogs.newRulebook.toast",
    },
    rename: {
      kind: "form",
      icon: "edit",
      title: "dialogs.rename.title",
      fields: [
        {
          id: "name",
          label: "dialogs.rename.fields.name.label",
          kind: "text",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.rename.confirm.label",
        operation: updateCouponRulebook,
      },
      toast: "dialogs.rename.toast",
    },
    publish: {
      kind: "confirm",
      icon: "send",
      title: "dialogs.publish.title",
      body: "dialogs.publish.body",
      callout: {
        tone: "danger",
        body: "dialogs.publish.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.publish.confirm.label",
        operation: publishCouponRulebook,
      },
      toast: "dialogs.publish.toast",
    },
  },
};
