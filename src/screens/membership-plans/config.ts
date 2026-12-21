/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createMembershipPlan,
  createMembershipPlanCategory,
  deleteMembershipPlan,
  deleteMembershipPlanCategory,
  getMembershipPlan,
  listMembershipPlanCategories,
  listMembershipPlanEntitlements,
  listMembershipPlans,
  updateMembershipPlan,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "membership-plans",
  nav: "commerce.membership_plans",
  title: "title",
  operations: [
    createMembershipPlan,
    createMembershipPlanCategory,
    deleteMembershipPlan,
    deleteMembershipPlanCategory,
    getMembershipPlan,
    listMembershipPlanCategories,
    listMembershipPlanEntitlements,
    listMembershipPlans,
    updateMembershipPlan,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/membership-plans",
      actions: [
        {
          id: "categories",
          label: "views.list.actions.categories.label",
          icon: "folder",
          operation: listMembershipPlanCategories,
          to: "view:categories",
        },
        {
          id: "new-plan",
          label: "views.list.actions.new-plan.label",
          icon: "plus",
          primary: true,
          operation: createMembershipPlan,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "category",
          label: "views.list.filters.category.label",
        },
        {
          id: "active",
          label: "views.list.filters.active.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "cat",
          label: "views.list.columns.cat.label",
          kind: "text",
        },
        {
          id: "vol",
          label: "views.list.columns.vol.label",
          kind: "text",
        },
        {
          id: "ent",
          label: "views.list.columns.ent.label",
          kind: "num",
        },
        {
          id: "vis",
          label: "views.list.columns.vis.label",
          kind: "chip",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chips",
        },
      ],
      card: {
        title: "name",
        sub: "vol",
        chips: ["status"],
        meta: ["cat"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getMembershipPlan,
          to: "view:plan",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateMembershipPlan,
          to: "view:edit",
        },
        {
          id: "deactivate",
          label: "views.list.rowActions.deactivate.label",
          icon: "pause",
          operation: updateMembershipPlan,
          to: "dialog:deactivate",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteMembershipPlan,
          to: "dialog:deletePlan",
        },
      ],
      open: "view:plan",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "badge",
        action: {
          id: "make-a-category",
          label: "views.list.empty.action.label",
          icon: "folder",
          to: "dialog:newCategory",
        },
      },
    },
    plan: {
      kind: "detail",
      title: "title",
      path: "/commerce/membership-plans/[id]",
      back: "list",
      actions: [
        {
          id: "edit",
          label: "views.plan.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateMembershipPlan,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "deactivate",
          label: "views.plan.more.deactivate.label",
          icon: "pause",
          operation: updateMembershipPlan,
          to: "dialog:deactivate",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.plan.tabs.overview.label",
          main: [
            {
              id: "membership",
              type: "fields",
              title: "views.plan.tabs.overview.main.membership.title",
              rows: [
                {
                  id: "kind",
                  label: "views.plan.tabs.overview.main.membership.rows.kind.label",
                  kind: "text",
                },
                {
                  id: "term",
                  label: "views.plan.tabs.overview.main.membership.rows.term.label",
                  kind: "text",
                },
                {
                  id: "grace-days",
                  label: "views.plan.tabs.overview.main.membership.rows.grace-days.label",
                  kind: "text",
                },
                {
                  id: "product-that-sells-it",
                  label:
                    "views.plan.tabs.overview.main.membership.rows.product-that-sells-it.label",
                  kind: "text",
                },
                {
                  id: "customer-group",
                  label: "views.plan.tabs.overview.main.membership.rows.customer-group.label",
                  kind: "text",
                },
                {
                  id: "trial-offered",
                  label: "views.plan.tabs.overview.main.membership.rows.trial-offered.label",
                  kind: "bool",
                },
              ],
            },
          ],
          side: [
            {
              id: "shelf",
              type: "fields",
              title: "views.plan.tabs.overview.side.shelf.title",
              note: "views.plan.tabs.overview.side.shelf.note",
              rows: [
                {
                  id: "visibility",
                  label: "views.plan.tabs.overview.side.shelf.rows.visibility.label",
                  kind: "text",
                },
                {
                  id: "on-the-shelf",
                  label: "views.plan.tabs.overview.side.shelf.rows.on-the-shelf.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "changes-and-holders",
              type: "callout",
              title: "views.plan.tabs.overview.side.changes-and-holders.title",
              tone: "info",
              body: "views.plan.tabs.overview.side.changes-and-holders.body",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      path: "/commerce/membership-plans/new",
      back: "list",
      sections: [
        {
          id: "plan",
          title: "views.form.sections.plan.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.plan.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.plan.fields.name.help",
            },
            {
              id: "key",
              label: "views.form.sections.plan.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.plan.fields.key.help",
            },
            {
              id: "cat",
              label: "views.form.sections.plan.fields.cat.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.form.sections.plan.fields.cat.help",
            },
            {
              id: "vis",
              label: "views.form.sections.plan.fields.vis.label",
              kind: "select",
              width: "half",
              help: "views.form.sections.plan.fields.vis.help",
            },
            {
              id: "desc",
              label: "views.form.sections.plan.fields.desc.label",
              kind: "textarea",
              help: "views.form.sections.plan.fields.desc.help",
            },
          ],
        },
        {
          id: "term-or-allowance",
          title: "views.form.sections.term-or-allowance.title",
          fields: [
            {
              id: "count",
              label: "views.form.sections.term-or-allowance.fields.count.label",
              kind: "number",
              width: "half",
            },
            {
              id: "unit",
              label: "views.form.sections.term-or-allowance.fields.unit.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "day",
                  label: "views.form.sections.term-or-allowance.fields.unit.options.day.label",
                },
                {
                  id: "week",
                  label: "views.form.sections.term-or-allowance.fields.unit.options.week.label",
                },
                {
                  id: "month",
                  label: "views.form.sections.term-or-allowance.fields.unit.options.month.label",
                },
                {
                  id: "year",
                  label: "views.form.sections.term-or-allowance.fields.unit.options.year.label",
                },
              ],
            },
            {
              id: "grace",
              label: "views.form.sections.term-or-allowance.fields.grace.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.term-or-allowance.fields.grace.help",
              placeholder: "views.form.sections.term-or-allowance.fields.grace.placeholder",
            },
          ],
        },
        {
          id: "selling-and-benefits",
          title: "views.form.sections.selling-and-benefits.title",
          fields: [
            {
              id: "product",
              label: "views.form.sections.selling-and-benefits.fields.product.label",
              kind: "text",
              ltr: true,
              help: "views.form.sections.selling-and-benefits.fields.product.help",
            },
            {
              id: "ents",
              label: "views.form.sections.selling-and-benefits.fields.ents.label",
              kind: "multiselect",
              help: "views.form.sections.selling-and-benefits.fields.ents.help",
            },
            {
              id: "group",
              label: "views.form.sections.selling-and-benefits.fields.group.label",
              kind: "select",
              help: "views.form.sections.selling-and-benefits.fields.group.help",
            },
            {
              id: "trial",
              label: "views.form.sections.selling-and-benefits.fields.trial.label",
              kind: "toggle",
              help: "views.form.sections.selling-and-benefits.fields.trial.help",
            },
            {
              id: "active",
              label: "views.form.sections.selling-and-benefits.fields.active.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createMembershipPlan,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/commerce/membership-plans/[id]/edit",
      back: "plan",
      editPath: "/commerce/membership-plans/[id]/edit",
      sections: [
        {
          id: "plan",
          title: "views.edit.sections.plan.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.plan.fields.name.label",
              kind: "text",
              width: "half",
            },
            {
              id: "key",
              label: "views.edit.sections.plan.fields.key.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "count",
              label: "views.edit.sections.plan.fields.count.label",
              kind: "number",
              width: "half",
            },
            {
              id: "unit",
              label: "views.edit.sections.plan.fields.unit.label",
              kind: "select",
              width: "half",
            },
            {
              id: "ents",
              label: "views.edit.sections.plan.fields.ents.label",
              kind: "multiselect",
            },
            {
              id: "product",
              label: "views.edit.sections.plan.fields.product.label",
              kind: "select",
              width: "half",
            },
            {
              id: "active",
              label: "views.edit.sections.plan.fields.active.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateMembershipPlan,
        toast: "views.edit.submit.toast",
      },
    },
    categories: {
      kind: "custom",
      title: "views.categories.title",
      subtitle: "views.categories.subtitle",
      path: "/commerce/membership-plans/categories",
      back: "list",
      actions: [
        {
          id: "new-category",
          label: "views.categories.actions.new-category.label",
          icon: "plus",
          primary: true,
          operation: createMembershipPlanCategory,
          to: "dialog:newCategory",
        },
      ],
    },
  },
  dialogs: {
    deactivate: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.deactivate.title",
      body: "dialogs.deactivate.body",
      callout: {
        tone: "danger",
        body: "dialogs.deactivate.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deactivate.confirm.label",
        operation: updateMembershipPlan,
      },
      toast: "dialogs.deactivate.toast",
    },
    deletePlan: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deletePlan.title",
      body: "dialogs.deletePlan.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deletePlan.confirm.label",
        operation: deleteMembershipPlan,
      },
      toast: "dialogs.deletePlan.toast",
    },
    newCategory: {
      kind: "form",
      icon: "folder",
      title: "dialogs.newCategory.title",
      fields: [
        {
          id: "name",
          label: "dialogs.newCategory.fields.name.label",
          kind: "text",
          required: true,
          help: "dialogs.newCategory.fields.name.help",
        },
        {
          id: "key",
          label: "dialogs.newCategory.fields.key.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "desc",
          label: "dialogs.newCategory.fields.desc.label",
          kind: "textarea",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newCategory.confirm.label",
        operation: createMembershipPlanCategory,
      },
      toast: "dialogs.newCategory.toast",
    },
    deleteCategory: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteCategory.title",
      body: "dialogs.deleteCategory.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteCategory.confirm.label",
        operation: deleteMembershipPlanCategory,
      },
      toast: "dialogs.deleteCategory.toast",
    },
  },
};
