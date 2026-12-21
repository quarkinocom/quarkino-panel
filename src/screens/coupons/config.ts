/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCoupon,
  deleteCoupon,
  getCoupon,
  listCoupons,
  updateCoupon,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "coupons",
  nav: "commerce.coupons",
  title: "title",
  operations: [createCoupon, deleteCoupon, getCoupon, listCoupons, updateCoupon],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/commerce/coupons",
      actions: [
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
          to: "dialog:off",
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
          to: "dialog:off",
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
  },
  dialogs: {
    off: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.off.title",
      body: "dialogs.off.body",
      confirm: {
        id: "confirm",
        label: "dialogs.off.confirm.label",
        operation: updateCoupon,
      },
      toast: "dialogs.off.toast",
    },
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
  },
};
