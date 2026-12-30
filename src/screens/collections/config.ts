/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  addCollectionItem,
  createCollection,
  deleteCollection,
  getCollection,
  listCollectionItems,
  listCollections,
  listTerms,
  removeCollectionItem,
  reorderCollectionItems,
  updateCollection,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "collections",
  nav: "content.collections",
  title: "title",
  operations: [
    addCollectionItem,
    createCollection,
    deleteCollection,
    getCollection,
    listCollectionItems,
    listCollections,
    listTerms,
    removeCollectionItem,
    reorderCollectionItems,
    updateCollection,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/content/collections",
      actions: [
        {
          id: "new-collection",
          label: "views.list.actions.new-collection.label",
          icon: "plus",
          primary: true,
          operation: createCollection,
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
          id: "title",
          label: "views.list.columns.title.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "num",
        },
        {
          id: "updated",
          label: "views.list.columns.updated.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        sub: "key",
        meta: ["updated"],
        end: "n",
      },
      more: [
        {
          id: "refresh",
          label: "views.list.more.refresh.label",
          icon: "refresh",
          operation: listCollections,
        },
      ],
      rowActions: [
        {
          id: "open-and-arrange",
          label: "views.list.rowActions.open-and-arrange.label",
          icon: "eye",
          operation: getCollection,
          to: "view:detail",
        },
        {
          id: "rename-or-change-purpose",
          label: "views.list.rowActions.rename-or-change-purpose.label",
          icon: "edit",
          operation: updateCollection,
          to: "view:edit",
        },
        {
          id: "copy-key",
          label: "views.list.rowActions.copy-key.label",
          icon: "copy",
          toast: "views.list.rowActions.copy-key.toast",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCollection,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "layers",
        action: {
          id: "new-collection",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/collections/[id]",
      back: "list",
      actions: [
        {
          id: "save-order",
          label: "views.detail.actions.save-order.label",
          icon: "sort",
          operation: reorderCollectionItems,
          to: "dialog:order",
        },
        {
          id: "add-member",
          label: "views.detail.actions.add-member.label",
          icon: "plus",
          primary: true,
          operation: addCollectionItem,
          to: "dialog:add",
        },
      ],
      more: [
        {
          id: "rename-or-change-purpose",
          label: "views.detail.more.rename-or-change-purpose.label",
          icon: "edit",
          operation: updateCollection,
          to: "view:edit",
        },
        {
          id: "copy-key",
          label: "views.detail.more.copy-key.label",
          icon: "copy",
          toast: "views.detail.more.copy-key.toast",
        },
        {
          id: "delete-collection",
          label: "views.detail.more.delete-collection.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCollection,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "members",
          label: "views.detail.tabs.members.label",
          main: [
            {
              id: "in-display-order",
              type: "table",
              title: "views.detail.tabs.members.main.in-display-order.title",
              actions: [
                {
                  id: "add-a-member-at-the-end",
                  label:
                    "views.detail.tabs.members.main.in-display-order.actions.add-a-member-at-the-end.label",
                  icon: "plus",
                  operation: addCollectionItem,
                  to: "dialog:add",
                },
                {
                  id: "refresh",
                  label: "views.detail.tabs.members.main.in-display-order.actions.refresh.label",
                  icon: "refresh",
                  operation: listCollectionItems,
                },
              ],
              columns: [
                {
                  id: "p",
                  label: "views.detail.tabs.members.main.in-display-order.columns.p.label",
                  kind: "num",
                },
                {
                  id: "m",
                  label: "views.detail.tabs.members.main.in-display-order.columns.m.label",
                  kind: "title",
                },
                {
                  id: "t",
                  label: "views.detail.tabs.members.main.in-display-order.columns.t.label",
                  kind: "chip",
                },
                {
                  id: "v",
                  label: "views.detail.tabs.members.main.in-display-order.columns.v.label",
                  kind: "chip",
                },
              ],
              card: {
                title: "m",
                sub: "p",
                chips: ["v"],
              },
              rowActions: [
                {
                  id: "open-the-record",
                  label:
                    "views.detail.tabs.members.main.in-display-order.rowActions.open-the-record.label",
                  icon: "external",
                },
                {
                  id: "remove-from-collection",
                  label:
                    "views.detail.tabs.members.main.in-display-order.rowActions.remove-from-collection.label",
                  icon: "x",
                  tone: "danger",
                  operation: removeCollectionItem,
                  to: "dialog:remove",
                },
              ],
              foot: "add-a-member-at-the-end",
            },
          ],
          side: [
            {
              id: "collection",
              type: "fields",
              title: "views.detail.tabs.members.side.collection.title",
              actions: [
                {
                  id: "copy-key",
                  label: "views.detail.tabs.members.side.collection.actions.copy-key.label",
                  icon: "copy",
                  toast: "views.detail.tabs.members.side.collection.actions.copy-key.toast",
                },
                {
                  id: "edit",
                  label: "views.detail.tabs.members.side.collection.actions.edit.label",
                  icon: "edit",
                  operation: updateCollection,
                  to: "view:edit",
                },
              ],
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.members.side.collection.rows.key.label",
                  kind: "code",
                },
                {
                  id: "title",
                  label: "views.detail.tabs.members.side.collection.rows.title.label",
                  kind: "text",
                },
                {
                  id: "purpose",
                  label: "views.detail.tabs.members.side.collection.rows.purpose.label",
                  kind: "text",
                },
                {
                  id: "order-version",
                  label: "views.detail.tabs.members.side.collection.rows.order-version.label",
                  kind: "text",
                },
                {
                  id: "created",
                  label: "views.detail.tabs.members.side.collection.rows.created.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "purpose-is-an-internal-note",
              type: "callout",
              title: "views.detail.tabs.members.side.purpose-is-an-internal-note.title",
              tone: "info",
              body: "views.detail.tabs.members.side.purpose-is-an-internal-note.body",
            },
            {
              id: "what-does-not-shown-to-everybody-mean",
              type: "callout",
              title: "views.detail.tabs.members.side.what-does-not-shown-to-everybody-mean.title",
              tone: "warning",
              body: "views.detail.tabs.members.side.what-does-not-shown-to-everybody-mean.body",
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.members.side.callout.body",
            },
          ],
        },
        {
          id: "what-the-site-reads",
          label: "views.detail.tabs.what-the-site-reads.label",
          main: [
            {
              id: "address",
              type: "custom",
              design: "code",
              title: "views.detail.tabs.what-the-site-reads.main.address.title",
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.detail.tabs.what-the-site-reads.main.callout.body",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/content/collections/new",
      back: "list",
      sections: [
        {
          id: "collection",
          title: "views.form.sections.collection.title",
          fields: [
            {
              id: "title",
              label: "views.form.sections.collection.fields.title.label",
              kind: "text",
              required: true,
              help: "views.form.sections.collection.fields.title.help",
            },
            {
              id: "key",
              label: "views.form.sections.collection.fields.key.label",
              kind: "slug",
              required: true,
              ltr: true,
              prefix: "/collections/",
            },
            {
              id: "purpose",
              label: "views.form.sections.collection.fields.purpose.label",
              kind: "textarea",
              help: "views.form.sections.collection.fields.purpose.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "after-creating",
          type: "callout",
          title: "views.form.side.after-creating.title",
          tone: "info",
          body: "views.form.side.after-creating.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createCollection,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/content/collections/[id]/edit",
      back: "detail",
      editPath: "/content/collections/[id]/edit",
      sections: [
        {
          id: "collection",
          title: "views.edit.sections.collection.title",
          fields: [
            {
              id: "key",
              label: "views.edit.sections.collection.fields.key.label",
              kind: "readonly",
              help: "views.edit.sections.collection.fields.key.help",
            },
            {
              id: "title",
              label: "views.edit.sections.collection.fields.title.label",
              kind: "text",
              required: true,
            },
            {
              id: "purpose",
              label: "views.edit.sections.collection.fields.purpose.label",
              kind: "textarea",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateCollection,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    add: {
      kind: "form",
      icon: "plus",
      title: "dialogs.add.title",
      callout: {
        tone: "info",
        body: "dialogs.add.callout.body",
      },
      fields: [
        {
          id: "memberType",
          label: "dialogs.add.fields.memberType.label",
          kind: "radio",
          options: [
            {
              id: "entry",
              label: "dialogs.add.fields.memberType.options.entry.label",
              description: "dialogs.add.fields.memberType.options.entry.description",
            },
            {
              id: "term",
              label: "dialogs.add.fields.memberType.options.term.label",
              description: "dialogs.add.fields.memberType.options.term.description",
            },
            {
              id: "person",
              label: "dialogs.add.fields.memberType.options.person.label",
              description: "dialogs.add.fields.memberType.options.person.description",
            },
          ],
        },
        {
          id: "entry",
          label: "dialogs.add.fields.entry.label",
          kind: "select",
          required: true,
        },
        {
          id: "person",
          label: "dialogs.add.fields.person.label",
          kind: "select",
          required: true,
        },
        {
          id: "memberId",
          label: "dialogs.add.fields.memberId.label",
          kind: "select",
          required: true,
          help: "dialogs.add.fields.memberId.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.add.confirm.label",
        operation: addCollectionItem,
      },
      toast: "dialogs.add.toast",
    },
    remove: {
      kind: "confirm",
      icon: "x",
      title: "dialogs.remove.title",
      body: "dialogs.remove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.remove.confirm.label",
        operation: removeCollectionItem,
      },
      toast: "dialogs.remove.toast",
    },
    order: {
      kind: "confirm",
      icon: "sort",
      title: "dialogs.order.title",
      body: "dialogs.order.body",
      confirm: {
        id: "confirm",
        label: "dialogs.order.confirm.label",
        operation: reorderCollectionItems,
      },
      toast: "dialogs.order.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteCollection,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
