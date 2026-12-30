/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCustomerGroup,
  createPriceList,
  deleteCustomerGroup,
  deletePriceList,
  getCustomerGroup,
  getPriceList,
  grantCustomerMembership,
  listCustomerGroupMemberships,
  listCustomerGroups,
  listCustomerMemberships,
  listPriceLists,
  listUsers,
  recordCustomerMembershipUsage,
  revokeCustomerMembership,
  setCustomerGroupMembership,
  updateCustomerGroup,
  updatePriceList,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "customer-groups",
  nav: "commerce.customer_groups",
  title: "title",
  operations: [
    createCustomerGroup,
    createPriceList,
    deleteCustomerGroup,
    deletePriceList,
    getCustomerGroup,
    getPriceList,
    grantCustomerMembership,
    listCustomerGroupMemberships,
    listCustomerGroups,
    listCustomerMemberships,
    listPriceLists,
    listUsers,
    recordCustomerMembershipUsage,
    revokeCustomerMembership,
    setCustomerGroupMembership,
    updateCustomerGroup,
    updatePriceList,
  ],
  views: {
    list: {
      kind: "list",
      title: "views.list.title",
      subtitle: "views.list.subtitle",
      path: "/commerce/customer-groups",
      actions: [
        {
          id: "a-customer-s-groups-and-memberships",
          label: "views.list.actions.a-customer-s-groups-and-memberships.label",
          icon: "user",
          operation: listCustomerGroupMemberships,
          to: "dialog:lookup",
        },
        {
          id: "price-lists",
          label: "views.list.actions.price-lists.label",
          icon: "tags",
          operation: listPriceLists,
          to: "view:priceLists",
        },
        {
          id: "new-group",
          label: "views.list.actions.new-group.label",
          icon: "plus",
          primary: true,
          operation: createCustomerGroup,
          to: "view:groupForm",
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
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "flags",
          label: "views.list.columns.flags.label",
          kind: "chips",
        },
        {
          id: "show",
          label: "views.list.columns.show.label",
          kind: "text",
        },
        {
          id: "order",
          label: "views.list.columns.order.label",
          kind: "num",
        },
        {
          id: "members",
          label: "views.list.columns.members.label",
          kind: "num",
        },
      ],
      card: {
        title: "name",
        sub: "show",
        chips: ["flags"],
        end: "members",
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getCustomerGroup,
          to: "view:group",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateCustomerGroup,
          to: "view:groupEdit",
        },
        {
          id: "make-default",
          label: "views.list.rowActions.make-default.label",
          icon: "star",
          operation: updateCustomerGroup,
          to: "dialog:makeDefault",
        },
        {
          id: "this-group-s-price-lists",
          label: "views.list.rowActions.this-group-s-price-lists.label",
          icon: "tags",
          operation: listPriceLists,
          to: "view:priceLists",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCustomerGroup,
          to: "dialog:deleteGroup",
        },
      ],
      open: "view:group",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "users",
        action: {
          id: "new-group",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:groupForm",
        },
      },
    },
    group: {
      kind: "detail",
      title: "title",
      path: "/commerce/customer-groups/[id]",
      back: "list",
      actions: [
        {
          id: "edit",
          label: "views.group.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateCustomerGroup,
          to: "view:groupEdit",
        },
      ],
      more: [
        {
          id: "charge-tax-again",
          label: "views.group.more.charge-tax-again.label",
          icon: "percent",
          operation: updateCustomerGroup,
          to: "dialog:taxExempt",
        },
        {
          id: "make-default",
          label: "views.group.more.make-default.label",
          icon: "star",
          operation: updateCustomerGroup,
          to: "dialog:makeDefault",
        },
        {
          id: "delete",
          label: "views.group.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCustomerGroup,
          to: "dialog:deleteGroup",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.group.tabs.overview.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "members",
                  label: "views.group.tabs.overview.main.stats.items.members.label",
                  kind: "text",
                },
                {
                  id: "price-lists",
                  label: "views.group.tabs.overview.main.stats.items.price-lists.label",
                  kind: "text",
                },
                {
                  id: "plans-that-give-this-group",
                  label:
                    "views.group.tabs.overview.main.stats.items.plans-that-give-this-group.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "this-group-s-price-lists",
              type: "table",
              title: "views.group.tabs.overview.main.this-group-s-price-lists.title",
              actions: [
                {
                  id: "new-list",
                  label:
                    "views.group.tabs.overview.main.this-group-s-price-lists.actions.new-list.label",
                  icon: "plus",
                  operation: createPriceList,
                  to: "view:priceListForm",
                },
              ],
              columns: [
                {
                  id: "n",
                  label: "views.group.tabs.overview.main.this-group-s-price-lists.columns.n.label",
                  kind: "title",
                },
                {
                  id: "c",
                  label: "views.group.tabs.overview.main.this-group-s-price-lists.columns.c.label",
                  kind: "code",
                },
                {
                  id: "p",
                  label: "views.group.tabs.overview.main.this-group-s-price-lists.columns.p.label",
                  kind: "num",
                },
                {
                  id: "s",
                  label: "views.group.tabs.overview.main.this-group-s-price-lists.columns.s.label",
                  kind: "chip",
                },
              ],
            },
          ],
          side: [
            {
              id: "settings",
              type: "fields",
              title: "views.group.tabs.overview.side.settings.title",
              rows: [
                {
                  id: "key",
                  label: "views.group.tabs.overview.side.settings.rows.key.label",
                  kind: "code",
                },
                {
                  id: "tax-exempt",
                  label: "views.group.tabs.overview.side.settings.rows.tax-exempt.label",
                  kind: "bool",
                },
                {
                  id: "price-display",
                  label: "views.group.tabs.overview.side.settings.rows.price-display.label",
                  kind: "text",
                },
                {
                  id: "strength",
                  label: "views.group.tabs.overview.side.settings.rows.strength.label",
                  kind: "text",
                },
                {
                  id: "default",
                  label: "views.group.tabs.overview.side.settings.rows.default.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "which-group-counts",
              type: "callout",
              title: "views.group.tabs.overview.side.which-group-counts.title",
              tone: "info",
              body: "views.group.tabs.overview.side.which-group-counts.body",
            },
          ],
        },
        {
          id: "members",
          label: "views.group.tabs.members.label",
          main: [
            {
              id: "members-of-this-group",
              type: "table",
              title: "views.group.tabs.members.main.members-of-this-group.title",
              actions: [
                {
                  id: "all-with-the-users-filters",
                  label:
                    "views.group.tabs.members.main.members-of-this-group.actions.all-with-the-users-filters.label",
                  icon: "external",
                  operation: listUsers,
                },
              ],
              columns: [
                {
                  id: "name",
                  label: "views.group.tabs.members.main.members-of-this-group.columns.name.label",
                  kind: "person",
                },
                {
                  id: "mail",
                  label: "views.group.tabs.members.main.members-of-this-group.columns.mail.label",
                  kind: "code",
                },
                {
                  id: "st",
                  label: "views.group.tabs.members.main.members-of-this-group.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "last",
                  label: "views.group.tabs.members.main.members-of-this-group.columns.last.label",
                  kind: "date",
                },
              ],
              card: {
                title: "name",
                sub: "mail",
                chips: ["st"],
                meta: ["last"],
              },
              rowActions: [
                {
                  id: "their-groups-and-memberships",
                  label:
                    "views.group.tabs.members.main.members-of-this-group.rowActions.their-groups-and-memberships.label",
                  icon: "user",
                  operation: listCustomerGroupMemberships,
                  to: "view:customer",
                },
                {
                  id: "remove-from-the-group",
                  label:
                    "views.group.tabs.members.main.members-of-this-group.rowActions.remove-from-the-group.label",
                  icon: "x",
                  tone: "danger",
                  operation: setCustomerGroupMembership,
                  to: "dialog:removeMember",
                },
              ],
            },
          ],
        },
        {
          id: "history",
          label: "views.group.tabs.history.label",
          main: [
            {
              id: "timeline",
              type: "timeline",
              note: "views.group.tabs.history.main.timeline.note",
            },
          ],
        },
      ],
    },
    groupForm: {
      kind: "form",
      title: "views.groupForm.title",
      path: "/commerce/customer-groups/new",
      back: "list",
      sections: [
        {
          id: "group",
          title: "views.groupForm.sections.group.title",
          fields: [
            {
              id: "name",
              label: "views.groupForm.sections.group.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.groupForm.sections.group.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.groupForm.sections.group.fields.key.help",
            },
            {
              id: "order",
              label: "views.groupForm.sections.group.fields.order.label",
              kind: "number",
              width: "half",
              help: "views.groupForm.sections.group.fields.order.help",
            },
          ],
        },
        {
          id: "tax-and-price-display",
          title: "views.groupForm.sections.tax-and-price-display.title",
          fields: [
            {
              id: "tax",
              label: "views.groupForm.sections.tax-and-price-display.fields.tax.label",
              kind: "toggle",
              help: "views.groupForm.sections.tax-and-price-display.fields.tax.help",
            },
            {
              id: "mode",
              label: "views.groupForm.sections.tax-and-price-display.fields.mode.label",
              kind: "radio",
              options: [
                {
                  id: "including-tax",
                  label:
                    "views.groupForm.sections.tax-and-price-display.fields.mode.options.including-tax.label",
                  description:
                    "views.groupForm.sections.tax-and-price-display.fields.mode.options.including-tax.description",
                },
                {
                  id: "excluding-tax",
                  label:
                    "views.groupForm.sections.tax-and-price-display.fields.mode.options.excluding-tax.label",
                  description:
                    "views.groupForm.sections.tax-and-price-display.fields.mode.options.excluding-tax.description",
                },
              ],
            },
          ],
        },
        {
          id: "default",
          title: "views.groupForm.sections.default.title",
          fields: [
            {
              id: "def",
              label: "views.groupForm.sections.default.fields.def.label",
              kind: "toggle",
              help: "views.groupForm.sections.default.fields.def.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "next",
          type: "callout",
          title: "views.groupForm.side.next.title",
          tone: "info",
          body: "views.groupForm.side.next.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.groupForm.submit.label",
        operation: createCustomerGroup,
        toast: "views.groupForm.submit.toast",
      },
    },
    groupEdit: {
      kind: "form",
      title: "views.groupEdit.title",
      path: "/commerce/customer-groups/[id]/edit",
      back: "group",
      editPath: "/commerce/customer-groups/[id]/edit",
      sections: [
        {
          id: "group",
          title: "views.groupEdit.sections.group.title",
          fields: [
            {
              id: "name",
              label: "views.groupEdit.sections.group.fields.name.label",
              kind: "text",
              width: "half",
            },
            {
              id: "key",
              label: "views.groupEdit.sections.group.fields.key.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "order",
              label: "views.groupEdit.sections.group.fields.order.label",
              kind: "number",
              width: "half",
            },
            {
              id: "tax",
              label: "views.groupEdit.sections.group.fields.tax.label",
              kind: "toggle",
              help: "views.groupEdit.sections.group.fields.tax.help",
            },
            {
              id: "mode",
              label: "views.groupEdit.sections.group.fields.mode.label",
              kind: "radio",
              width: "half",
            },
            {
              id: "def",
              label: "views.groupEdit.sections.group.fields.def.label",
              kind: "toggle",
              help: "views.groupEdit.sections.group.fields.def.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.groupEdit.submit.label",
        operation: updateCustomerGroup,
        toast: "views.groupEdit.submit.toast",
      },
    },
    priceLists: {
      kind: "list",
      title: "views.priceLists.title",
      subtitle: "views.priceLists.subtitle",
      path: "/commerce/customer-groups/price-lists",
      back: "list",
      actions: [
        {
          id: "new-price-list",
          label: "views.priceLists.actions.new-price-list.label",
          icon: "plus",
          primary: true,
          operation: createPriceList,
          to: "view:priceListForm",
        },
      ],
      search: "views.priceLists.search",
      filters: [
        {
          id: "group",
          label: "views.priceLists.filters.group.label",
        },
        {
          id: "state",
          label: "views.priceLists.filters.state.label",
        },
        {
          id: "currency",
          label: "views.priceLists.filters.currency.label",
        },
        {
          id: "created",
          label: "views.priceLists.filters.created.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.priceLists.columns.name.label",
          kind: "title",
        },
        {
          id: "grp",
          label: "views.priceLists.columns.grp.label",
          kind: "text",
        },
        {
          id: "cur",
          label: "views.priceLists.columns.cur.label",
          kind: "code",
        },
        {
          id: "prio",
          label: "views.priceLists.columns.prio.label",
          kind: "num",
        },
        {
          id: "when",
          label: "views.priceLists.columns.when.label",
          kind: "text",
        },
        {
          id: "status",
          label: "views.priceLists.columns.status.label",
          kind: "chip",
        },
        {
          id: "on",
          label: "views.priceLists.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "grp",
        chips: ["status"],
        meta: ["when"],
        end: "prio",
      },
      rowActions: [
        {
          id: "open",
          label: "views.priceLists.rowActions.open.label",
          icon: "eye",
          operation: getPriceList,
          to: "view:priceListEdit",
        },
        {
          id: "switch-off",
          label: "views.priceLists.rowActions.switch-off.label",
          icon: "pause",
          operation: updatePriceList,
          toast: "views.priceLists.rowActions.switch-off.toast",
        },
        {
          id: "switch-on",
          label: "views.priceLists.rowActions.switch-on.label",
          icon: "play",
          operation: updatePriceList,
          toast: "views.priceLists.rowActions.switch-on.toast",
        },
        {
          id: "delete-with-its-prices",
          label: "views.priceLists.rowActions.delete-with-its-prices.label",
          icon: "trash",
          tone: "danger",
          operation: deletePriceList,
          to: "dialog:deletePriceList",
        },
      ],
      open: "view:priceListEdit",
      empty: {
        title: "views.priceLists.empty.title",
        body: "views.priceLists.empty.body",
        icon: "tags",
        action: {
          id: "new-price-list",
          label: "views.priceLists.empty.action.label",
          icon: "plus",
          to: "view:priceListForm",
        },
      },
    },
    priceListForm: {
      kind: "form",
      title: "views.priceListForm.title",
      path: "/commerce/customer-groups/price-lists/new",
      back: "priceLists",
      sections: [
        {
          id: "list",
          title: "views.priceListForm.sections.list.title",
          fields: [
            {
              id: "name",
              label: "views.priceListForm.sections.list.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.priceListForm.sections.list.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.priceListForm.sections.list.fields.key.help",
            },
            {
              id: "cur",
              label: "views.priceListForm.sections.list.fields.cur.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.priceListForm.sections.list.fields.cur.help",
            },
            {
              id: "grp",
              label: "views.priceListForm.sections.list.fields.grp.label",
              kind: "select",
              width: "half",
              help: "views.priceListForm.sections.list.fields.grp.help",
            },
          ],
        },
        {
          id: "priority-and-time",
          title: "views.priceListForm.sections.priority-and-time.title",
          description: "views.priceListForm.sections.priority-and-time.description",
          fields: [
            {
              id: "prio",
              label: "views.priceListForm.sections.priority-and-time.fields.prio.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.priceListForm.sections.priority-and-time.fields.on.label",
              kind: "toggle",
              width: "half",
              help: "views.priceListForm.sections.priority-and-time.fields.on.help",
            },
            {
              id: "from",
              label: "views.priceListForm.sections.priority-and-time.fields.from.label",
              kind: "datetime",
              width: "half",
              placeholder: "views.priceListForm.sections.priority-and-time.fields.from.placeholder",
            },
            {
              id: "to",
              label: "views.priceListForm.sections.priority-and-time.fields.to.label",
              kind: "datetime",
              width: "half",
              placeholder: "views.priceListForm.sections.priority-and-time.fields.to.placeholder",
            },
          ],
        },
      ],
      side: [
        {
          id: "no-group-means-everybody",
          type: "callout",
          title: "views.priceListForm.side.no-group-means-everybody.title",
          tone: "warning",
          body: "views.priceListForm.side.no-group-means-everybody.body",
        },
        {
          id: "next",
          type: "list",
          title: "views.priceListForm.side.next.title",
          items: [
            {
              id: "type-the-prices-on-each-product",
              label: "views.priceListForm.side.next.items.type-the-prices-on-each-product.label",
              description:
                "views.priceListForm.side.next.items.type-the-prices-on-each-product.description",
              icon: "tags",
            },
            {
              id: "switch-the-list-on",
              label: "views.priceListForm.side.next.items.switch-the-list-on.label",
              icon: "play",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.priceListForm.submit.label",
        operation: createPriceList,
        toast: "views.priceListForm.submit.toast",
      },
    },
    priceListEdit: {
      kind: "form",
      title: "views.priceListEdit.title",
      subtitle: "views.priceListEdit.subtitle",
      path: "/commerce/customer-groups/price-lists/[id]",
      back: "priceLists",
      editPath: "/commerce/customer-groups/price-lists/[id]",
      sections: [
        {
          id: "list",
          title: "views.priceListEdit.sections.list.title",
          fields: [
            {
              id: "name",
              label: "views.priceListEdit.sections.list.fields.name.label",
              kind: "text",
              width: "half",
            },
            {
              id: "key",
              label: "views.priceListEdit.sections.list.fields.key.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "cur",
              label: "views.priceListEdit.sections.list.fields.cur.label",
              kind: "readonly",
              width: "half",
            },
            {
              id: "grp",
              label: "views.priceListEdit.sections.list.fields.grp.label",
              kind: "select",
              width: "half",
            },
            {
              id: "prio",
              label: "views.priceListEdit.sections.list.fields.prio.label",
              kind: "number",
              width: "half",
            },
            {
              id: "on",
              label: "views.priceListEdit.sections.list.fields.on.label",
              kind: "toggle",
              width: "half",
              help: "views.priceListEdit.sections.list.fields.on.help",
            },
            {
              id: "from",
              label: "views.priceListEdit.sections.list.fields.from.label",
              kind: "datetime",
              width: "half",
              placeholder: "views.priceListEdit.sections.list.fields.from.placeholder",
            },
            {
              id: "to",
              label: "views.priceListEdit.sections.list.fields.to.label",
              kind: "datetime",
              width: "half",
              help: "views.priceListEdit.sections.list.fields.to.help",
              placeholder: "views.priceListEdit.sections.list.fields.to.placeholder",
            },
          ],
        },
      ],
      side: [
        {
          id: "history",
          type: "timeline",
          title: "views.priceListEdit.side.history.title",
        },
      ],
      submit: {
        id: "submit",
        label: "views.priceListEdit.submit.label",
        operation: updatePriceList,
        toast: "views.priceListEdit.submit.toast",
      },
    },
    customer: {
      kind: "detail",
      title: "title",
      path: "/commerce/customer-groups/customers/[userId]",
      back: "list",
      actions: [
        {
          id: "add-to-a-group",
          label: "views.customer.actions.add-to-a-group.label",
          icon: "users",
          operation: setCustomerGroupMembership,
          to: "dialog:addGroup",
        },
        {
          id: "give-a-membership",
          label: "views.customer.actions.give-a-membership.label",
          icon: "badge",
          primary: true,
          operation: grantCustomerMembership,
          to: "dialog:grant",
        },
      ],
      tabs: [
        {
          id: "groups",
          label: "views.customer.tabs.groups.label",
          main: [
            {
              id: "groups-strongest-first",
              type: "table",
              title: "views.customer.tabs.groups.main.groups-strongest-first.title",
              note: "views.customer.tabs.groups.main.groups-strongest-first.note",
              columns: [
                {
                  id: "g",
                  label: "views.customer.tabs.groups.main.groups-strongest-first.columns.g.label",
                  kind: "title",
                },
                {
                  id: "s",
                  label: "views.customer.tabs.groups.main.groups-strongest-first.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "tax",
                  label: "views.customer.tabs.groups.main.groups-strongest-first.columns.tax.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "remove-from-the-group",
                  label:
                    "views.customer.tabs.groups.main.groups-strongest-first.rowActions.remove-from-the-group.label",
                  icon: "x",
                  tone: "danger",
                  operation: setCustomerGroupMembership,
                  to: "dialog:removeGroup",
                },
              ],
            },
          ],
          side: [
            {
              id: "group-in-force",
              type: "fields",
              title: "views.customer.tabs.groups.side.group-in-force.title",
              rows: [
                {
                  id: "group",
                  label: "views.customer.tabs.groups.side.group-in-force.rows.group.label",
                  kind: "text",
                },
                {
                  id: "only-the-shop-s-default",
                  label:
                    "views.customer.tabs.groups.side.group-in-force.rows.only-the-shop-s-default.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.customer.tabs.groups.side.callout.body",
            },
          ],
        },
        {
          id: "memberships",
          label: "views.customer.tabs.memberships.label",
          main: [
            {
              id: "bought-and-given-newest-first",
              type: "table",
              title: "views.customer.tabs.memberships.main.bought-and-given-newest-first.title",
              note: "views.customer.tabs.memberships.main.bought-and-given-newest-first.note",
              columns: [
                {
                  id: "p",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.columns.p.label",
                  kind: "title",
                },
                {
                  id: "src",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.columns.src.label",
                  kind: "chip",
                },
                {
                  id: "st",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.columns.st.label",
                  kind: "chip",
                },
                {
                  id: "from",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.columns.from.label",
                  kind: "date",
                },
                {
                  id: "to",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.columns.to.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "record-use-of-the-allowance",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.rowActions.record-use-of-the-allowance.label",
                  icon: "edit",
                  operation: recordCustomerMembershipUsage,
                  to: "dialog:usage",
                },
                {
                  id: "renewals",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.rowActions.renewals.label",
                  icon: "refresh",
                  operation: listCustomerMemberships,
                  to: "dialog:renewals",
                },
                {
                  id: "revoke",
                  label:
                    "views.customer.tabs.memberships.main.bought-and-given-newest-first.rowActions.revoke.label",
                  icon: "x",
                  tone: "danger",
                  operation: revokeCustomerMembership,
                  to: "dialog:revoke",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    makeDefault: {
      kind: "confirm",
      tone: "danger",
      icon: "star",
      title: "dialogs.makeDefault.title",
      body: "dialogs.makeDefault.body",
      confirm: {
        id: "confirm",
        label: "dialogs.makeDefault.confirm.label",
        operation: updateCustomerGroup,
      },
      toast: "dialogs.makeDefault.toast",
    },
    taxExempt: {
      kind: "confirm",
      icon: "percent",
      title: "dialogs.taxExempt.title",
      body: "dialogs.taxExempt.body",
      confirm: {
        id: "confirm",
        label: "dialogs.taxExempt.confirm.label",
        operation: updateCustomerGroup,
      },
      toast: "dialogs.taxExempt.toast",
    },
    deleteGroup: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteGroup.title",
      body: "dialogs.deleteGroup.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteGroup.confirm.label",
        operation: deleteCustomerGroup,
      },
      toast: "dialogs.deleteGroup.toast",
    },
    inUse: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.inUse.title",
      callout: {
        tone: "warning",
        body: "dialogs.inUse.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.inUse.confirm.label",
      },
    },
    deletePriceList: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deletePriceList.title",
      body: "dialogs.deletePriceList.body",
      callout: {
        tone: "info",
        body: "dialogs.deletePriceList.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deletePriceList.confirm.label",
        operation: deletePriceList,
      },
      toast: "dialogs.deletePriceList.toast",
    },
    addGroup: {
      kind: "form",
      icon: "users",
      title: "dialogs.addGroup.title",
      callout: {
        tone: "info",
        body: "dialogs.addGroup.callout.body",
      },
      fields: [
        {
          id: "g",
          label: "dialogs.addGroup.fields.g.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addGroup.confirm.label",
        operation: setCustomerGroupMembership,
      },
      toast: "dialogs.addGroup.toast",
    },
    removeGroup: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeGroup.title",
      body: "dialogs.removeGroup.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeGroup.confirm.label",
        operation: setCustomerGroupMembership,
      },
      toast: "dialogs.removeGroup.toast",
    },
    removeMember: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeMember.title",
      body: "dialogs.removeMember.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeMember.confirm.label",
        operation: setCustomerGroupMembership,
      },
      toast: "dialogs.removeMember.toast",
    },
    grant: {
      kind: "form",
      icon: "badge",
      title: "dialogs.grant.title",
      callout: {
        tone: "info",
        body: "dialogs.grant.callout.body",
      },
      fields: [
        {
          id: "plan",
          label: "dialogs.grant.fields.plan.label",
          kind: "select",
          required: true,
          help: "dialogs.grant.fields.plan.help",
        },
        {
          id: "end",
          label: "dialogs.grant.fields.end.label",
          kind: "date",
          help: "dialogs.grant.fields.end.help",
          placeholder: "dialogs.grant.fields.end.placeholder",
        },
        {
          id: "reason",
          label: "dialogs.grant.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.grant.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.grant.confirm.label",
        operation: grantCustomerMembership,
      },
      toast: "dialogs.grant.toast",
    },
    usage: {
      kind: "form",
      icon: "edit",
      title: "dialogs.usage.title",
      body: "dialogs.usage.body",
      fields: [
        {
          id: "amount",
          label: "dialogs.usage.fields.amount.label",
          kind: "number",
          required: true,
          width: "half",
          help: "dialogs.usage.fields.amount.help",
        },
        {
          id: "reason",
          label: "dialogs.usage.fields.reason.label",
          kind: "textarea",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.usage.confirm.label",
        operation: recordCustomerMembershipUsage,
      },
      toast: "dialogs.usage.toast",
    },
    renewals: {
      kind: "form",
      icon: "refresh",
      title: "dialogs.renewals.title",
      design: ["table", "timeline"],
      confirm: {
        id: "confirm",
        label: "dialogs.renewals.confirm.label",
      },
    },
    revoke: {
      kind: "form",
      tone: "danger",
      title: "dialogs.revoke.title",
      body: "dialogs.revoke.body",
      callout: {
        tone: "warning",
        body: "dialogs.revoke.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.revoke.fields.reason.label",
          kind: "textarea",
          required: true,
          placeholder: "dialogs.revoke.fields.reason.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.revoke.confirm.label",
        operation: revokeCustomerMembership,
      },
      toast: "dialogs.revoke.toast",
    },
    lookup: {
      kind: "form",
      icon: "user",
      title: "dialogs.lookup.title",
      fields: [
        {
          id: "who",
          label: "dialogs.lookup.fields.who.label",
          kind: "select",
          required: true,
          help: "dialogs.lookup.fields.who.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.lookup.confirm.label",
        operation: listCustomerGroupMemberships,
      },
    },
  },
};
