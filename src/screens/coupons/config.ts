/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCoupon,
  createCouponRulebook,
  deleteCoupon,
  getCoupon,
  getCouponRulebook,
  listCouponRuleTypes,
  listCouponRulebooks,
  listCoupons,
  mintRulebookCoupons,
  previewCouponRulebook,
  publishCouponRulebook,
  runBulkAction,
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
    listCouponRuleTypes,
    listCouponRulebooks,
    listCoupons,
    mintRulebookCoupons,
    previewCouponRulebook,
    publishCouponRulebook,
    runBulkAction,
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
          id: "promotion",
          label: "views.list.filters.promotion.label",
        },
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
          id: "promo",
          label: "views.list.columns.promo.label",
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
        meta: ["promo"],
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
      bulk: [
        {
          id: "delete",
          label: "views.list.bulk.delete.label",
          icon: "trash",
          tone: "danger",
          operation: runBulkAction,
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
          id: "copy-the-code",
          label: "views.detail.more.copy-the-code.label",
          icon: "copy",
          toast: "views.detail.more.copy-the-code.toast",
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
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "info",
        body: "views.detail.callout.body",
        action: {
          id: "open-the-promotion",
          label: "views.detail.callout.action.label",
          icon: "external",
          to: "view:rulebook",
        },
      },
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
            {
              id: "rules-in-force-version-3",
              type: "list",
              title: "views.detail.tabs.overview.main.rules-in-force-version-3.title",
              note: "views.detail.tabs.overview.main.rules-in-force-version-3.note",
              items: [],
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
                  id: "promotion",
                  label: "views.detail.tabs.overview.side.code.rows.promotion.label",
                  kind: "text",
                },
                {
                  id: "updated",
                  label: "views.detail.tabs.overview.side.code.rows.updated.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "a-code-leaked",
              type: "callout",
              title: "views.detail.tabs.overview.side.a-code-leaked.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.a-code-leaked.body",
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
        {
          id: "history",
          label: "views.detail.tabs.history.label",
          main: [
            {
              id: "from-the-audit-log",
              type: "timeline",
              title: "views.detail.tabs.history.main.from-the-audit-log.title",
              note: "views.detail.tabs.history.main.from-the-audit-log.note",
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
      side: [
        {
          id: "no-limit",
          type: "callout",
          title: "views.form.side.no-limit.title",
          tone: "warning",
          body: "views.form.side.no-limit.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.form.side.callout.body",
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
      side: [
        {
          id: "free-delivery",
          type: "callout",
          title: "views.edit.side.free-delivery.title",
          tone: "info",
          body: "views.edit.side.free-delivery.body",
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
          id: "try-on-a-sample-cart",
          label: "views.rulebooks.rowActions.try-on-a-sample-cart.label",
          icon: "play",
          operation: previewCouponRulebook,
          to: "dialog:preview",
        },
        {
          id: "mint-codes",
          label: "views.rulebooks.rowActions.mint-codes.label",
          icon: "ticket",
          operation: mintRulebookCoupons,
          to: "dialog:mint",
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
          id: "try-it",
          label: "views.rulebook.actions.try-it.label",
          icon: "play",
          operation: previewCouponRulebook,
          to: "dialog:preview",
        },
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
          id: "mint-codes",
          label: "views.rulebook.more.mint-codes.label",
          icon: "ticket",
          operation: mintRulebookCoupons,
          to: "dialog:mint",
        },
        {
          id: "rename",
          label: "views.rulebook.more.rename.label",
          icon: "edit",
          operation: updateCouponRulebook,
          to: "dialog:rename",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.rulebook.callout.title",
        tone: "warning",
        body: "views.rulebook.callout.body",
        action: {
          id: "try-it",
          label: "views.rulebook.callout.action.label",
          icon: "play",
          to: "dialog:preview",
        },
      },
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
                  id: "published-by",
                  label:
                    "views.rulebook.tabs.published-version.main.version-3.rows.published-by.label",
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
        {
          id: "codes",
          label: "views.rulebook.tabs.codes.label",
          main: [
            {
              id: "this-promotion-s-codes",
              type: "table",
              title: "views.rulebook.tabs.codes.main.this-promotion-s-codes.title",
              actions: [
                {
                  id: "mint-codes",
                  label:
                    "views.rulebook.tabs.codes.main.this-promotion-s-codes.actions.mint-codes.label",
                  icon: "ticket",
                  operation: mintRulebookCoupons,
                  to: "dialog:mint",
                },
                {
                  id: "all-in-the-codes-list",
                  label:
                    "views.rulebook.tabs.codes.main.this-promotion-s-codes.actions.all-in-the-codes-list.label",
                  icon: "external",
                  operation: listCoupons,
                  to: "view:list",
                },
              ],
              columns: [
                {
                  id: "c",
                  label: "views.rulebook.tabs.codes.main.this-promotion-s-codes.columns.c.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label: "views.rulebook.tabs.codes.main.this-promotion-s-codes.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "u",
                  label: "views.rulebook.tabs.codes.main.this-promotion-s-codes.columns.u.label",
                  kind: "num",
                },
              ],
              open: "view:detail",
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
              kind: "code",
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
    rulesGoverned: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.rulesGoverned.title",
      body: "dialogs.rulesGoverned.body",
      confirm: {
        id: "confirm",
        label: "dialogs.rulesGoverned.confirm.label",
        operation: getCouponRulebook,
        to: "view:rulebook",
      },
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
    preview: {
      kind: "form",
      icon: "play",
      title: "dialogs.preview.title",
      body: "dialogs.preview.body",
      fields: [
        {
          id: "cur",
          label: "dialogs.preview.fields.cur.label",
          kind: "select",
          width: "half",
        },
        {
          id: "at",
          label: "dialogs.preview.fields.at.label",
          kind: "datetime",
          width: "half",
          help: "dialogs.preview.fields.at.help",
        },
        {
          id: "lines",
          label: "dialogs.preview.fields.lines.label",
          kind: "repeater",
          columns: [
            {
              id: "unit-price",
              label: "dialogs.preview.fields.lines.columns.unit-price.label",
            },
            {
              id: "qty",
              label: "dialogs.preview.fields.lines.columns.qty.label",
            },
            {
              id: "collections",
              label: "dialogs.preview.fields.lines.columns.collections.label",
            },
            {
              id: "brand",
              label: "dialogs.preview.fields.lines.columns.brand.label",
            },
          ],
          add: "dialogs.preview.fields.lines.add",
        },
        {
          id: "grp",
          label: "dialogs.preview.fields.grp.label",
          kind: "select",
          width: "half",
        },
        {
          id: "vip",
          label: "dialogs.preview.fields.vip.label",
          kind: "toggle",
          width: "half",
        },
        {
          id: "prior",
          label: "dialogs.preview.fields.prior.label",
          kind: "toggle",
          width: "half",
        },
        {
          id: "aud",
          label: "dialogs.preview.fields.aud.label",
          kind: "toggle",
          width: "half",
        },
        {
          id: "used",
          label: "dialogs.preview.fields.used.label",
          kind: "range",
        },
        {
          id: "dest",
          label: "dialogs.preview.fields.dest.label",
          kind: "text",
          ltr: true,
        },
      ],
      design: ["stats", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.preview.confirm.label",
        operation: previewCouponRulebook,
      },
      toast: "dialogs.preview.toast",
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
    publishEmpty: {
      kind: "confirm",
      icon: "send",
      title: "dialogs.publishEmpty.title",
      callout: {
        tone: "warning",
        body: "dialogs.publishEmpty.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.publishEmpty.confirm.label",
        operation: publishCouponRulebook,
      },
      toast: "dialogs.publishEmpty.toast",
    },
    mint: {
      kind: "form",
      icon: "ticket",
      title: "dialogs.mint.title",
      callout: {
        tone: "info",
        body: "dialogs.mint.callout.body",
      },
      fields: [
        {
          id: "prefix",
          label: "dialogs.mint.fields.prefix.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "count",
          label: "dialogs.mint.fields.count.label",
          kind: "number",
          width: "half",
          help: "dialogs.mint.fields.count.help",
        },
        {
          id: "codes",
          label: "dialogs.mint.fields.codes.label",
          kind: "code",
        },
        {
          id: "desc",
          label: "dialogs.mint.fields.desc.label",
          kind: "text",
        },
        {
          id: "on",
          label: "dialogs.mint.fields.on.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.mint.confirm.label",
        operation: mintRulebookCoupons,
      },
      toast: "dialogs.mint.toast",
    },
  },
};
