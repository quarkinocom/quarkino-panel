/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  addMenuItem,
  createMenu,
  deleteMenu,
  deleteMenuItem,
  getMedia,
  getMenu,
  listMedia,
  listMenus,
  reorderMenuItems,
  updateMenu,
  updateMenuItem,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "menus",
  nav: "content.menus",
  title: "title",
  operations: [
    addMenuItem,
    createMenu,
    deleteMenu,
    deleteMenuItem,
    getMedia,
    getMenu,
    listMedia,
    listMenus,
    reorderMenuItems,
    updateMenu,
    updateMenuItem,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/content/menus",
      actions: [
        {
          id: "new-menu",
          label: "views.list.actions.new-menu.label",
          icon: "plus",
          primary: true,
          operation: createMenu,
          to: "view:form",
        },
      ],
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
          id: "slug",
          label: "views.list.columns.slug.label",
          kind: "code",
        },
        {
          id: "loc",
          label: "views.list.columns.loc.label",
          kind: "code",
        },
        {
          id: "layout",
          label: "views.list.columns.layout.label",
          kind: "chip",
        },
        {
          id: "locale",
          label: "views.list.columns.locale.label",
          kind: "code",
        },
        {
          id: "updated",
          label: "views.list.columns.updated.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "slug",
        chips: ["layout"],
        meta: ["loc", "updated"],
      },
      more: [
        {
          id: "refresh",
          label: "views.list.more.refresh.label",
          icon: "refresh",
          operation: listMenus,
        },
      ],
      rowActions: [
        {
          id: "open-and-edit-items",
          label: "views.list.rowActions.open-and-edit-items.label",
          icon: "eye",
          operation: getMenu,
          to: "view:detail",
        },
        {
          id: "menu-settings",
          label: "views.list.rowActions.menu-settings.label",
          icon: "settings",
          operation: updateMenu,
          to: "view:edit",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "eyeOff",
          operation: updateMenu,
          to: "dialog:off",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteMenu,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "menu",
        action: {
          id: "new-menu",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/menus/[id]",
      back: "list",
      actions: [
        {
          id: "menu-settings",
          label: "views.detail.actions.menu-settings.label",
          icon: "settings",
          operation: updateMenu,
          to: "view:edit",
        },
        {
          id: "new-item",
          label: "views.detail.actions.new-item.label",
          icon: "plus",
          primary: true,
          operation: addMenuItem,
          to: "dialog:item",
        },
      ],
      more: [
        {
          id: "switch-the-menu-off",
          label: "views.detail.more.switch-the-menu-off.label",
          icon: "eyeOff",
          operation: updateMenu,
          to: "dialog:off",
        },
        {
          id: "copy-slug",
          label: "views.detail.more.copy-slug.label",
          icon: "copy",
          toast: "views.detail.more.copy-slug.toast",
        },
        {
          id: "delete-menu",
          label: "views.detail.more.delete-menu.label",
          icon: "trash",
          tone: "danger",
          operation: deleteMenu,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "items",
          label: "views.detail.tabs.items.label",
          main: [
            {
              id: "menu-tree",
              type: "custom",
              design: "tree",
              title: "views.detail.tabs.items.main.menu-tree.title",
              note: "views.detail.tabs.items.main.menu-tree.note",
              actions: [
                {
                  id: "new-item-at-the-end-of-this-level",
                  label:
                    "views.detail.tabs.items.main.menu-tree.actions.new-item-at-the-end-of-this-level.label",
                  icon: "plus",
                  operation: addMenuItem,
                  to: "dialog:item",
                },
              ],
            },
          ],
          side: [
            {
              id: "old-page-has-no-valid-address",
              type: "callout",
              title: "views.detail.tabs.items.side.old-page-has-no-valid-address.title",
              tone: "danger",
              body: "views.detail.tabs.items.side.old-page-has-no-valid-address.body",
              action: {
                id: "correct-the-address",
                label: "views.detail.tabs.items.side.old-page-has-no-valid-address.action.label",
                icon: "edit",
                operation: updateMenuItem,
                to: "dialog:fixItem",
              },
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/content/menus/new",
      back: "list",
      sections: [
        {
          id: "identity",
          title: "views.form.sections.identity.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.identity.fields.name.label",
              kind: "text",
              required: true,
              help: "views.form.sections.identity.fields.name.help",
            },
            {
              id: "slug",
              label: "views.form.sections.identity.fields.slug.label",
              kind: "slug",
              required: true,
              ltr: true,
              prefix: "/menus/",
              help: "views.form.sections.identity.fields.slug.help",
            },
          ],
        },
        {
          id: "place-and-look",
          title: "views.form.sections.place-and-look.title",
          fields: [
            {
              id: "location",
              label: "views.form.sections.place-and-look.fields.location.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.place-and-look.fields.location.help",
            },
            {
              id: "locale",
              label: "views.form.sections.place-and-look.fields.locale.label",
              kind: "select",
              width: "half",
              help: "views.form.sections.place-and-look.fields.locale.help",
              options: [
                {
                  id: "no-language",
                  label:
                    "views.form.sections.place-and-look.fields.locale.options.no-language.label",
                },
                {
                  id: "persian-fa",
                  label:
                    "views.form.sections.place-and-look.fields.locale.options.persian-fa.label",
                },
                {
                  id: "english-en",
                  label:
                    "views.form.sections.place-and-look.fields.locale.options.english-en.label",
                },
              ],
            },
            {
              id: "layout",
              label: "views.form.sections.place-and-look.fields.layout.label",
              kind: "radio",
              options: [
                {
                  id: "standard",
                  label: "views.form.sections.place-and-look.fields.layout.options.standard.label",
                  description:
                    "views.form.sections.place-and-look.fields.layout.options.standard.description",
                },
                {
                  id: "mega",
                  label: "views.form.sections.place-and-look.fields.layout.options.mega.label",
                  description:
                    "views.form.sections.place-and-look.fields.layout.options.mega.description",
                },
                {
                  id: "multi-column",
                  label:
                    "views.form.sections.place-and-look.fields.layout.options.multi-column.label",
                  description:
                    "views.form.sections.place-and-look.fields.layout.options.multi-column.description",
                },
              ],
            },
            {
              id: "isActive",
              label: "views.form.sections.place-and-look.fields.isActive.label",
              kind: "toggle",
              help: "views.form.sections.place-and-look.fields.isActive.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createMenu,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/content/menus/[id]/edit",
      back: "detail",
      editPath: "/content/menus/[id]/edit",
      sections: [
        {
          id: "menu",
          title: "views.edit.sections.menu.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.menu.fields.name.label",
              kind: "text",
              required: true,
            },
            {
              id: "slug",
              label: "views.edit.sections.menu.fields.slug.label",
              kind: "readonly",
              help: "views.edit.sections.menu.fields.slug.help",
            },
            {
              id: "location",
              label: "views.edit.sections.menu.fields.location.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.edit.sections.menu.fields.location.help",
            },
            {
              id: "locale",
              label: "views.edit.sections.menu.fields.locale.label",
              kind: "select",
              width: "half",
            },
            {
              id: "layout",
              label: "views.edit.sections.menu.fields.layout.label",
              kind: "select",
              help: "views.edit.sections.menu.fields.layout.help",
              options: [
                {
                  id: "standard",
                  label: "views.edit.sections.menu.fields.layout.options.standard.label",
                },
                {
                  id: "mega",
                  label: "views.edit.sections.menu.fields.layout.options.mega.label",
                },
                {
                  id: "multi-column",
                  label: "views.edit.sections.menu.fields.layout.options.multi-column.label",
                },
              ],
            },
            {
              id: "isActive",
              label: "views.edit.sections.menu.fields.isActive.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateMenu,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    item: {
      kind: "form",
      icon: "plus",
      title: "dialogs.item.title",
      fields: [
        {
          id: "label",
          label: "dialogs.item.fields.label.label",
          kind: "text",
          required: true,
          help: "dialogs.item.fields.label.help",
        },
        {
          id: "linkType",
          label: "dialogs.item.fields.linkType.label",
          kind: "radio",
          options: [
            {
              id: "a-page-of-this-site",
              label: "dialogs.item.fields.linkType.options.a-page-of-this-site.label",
              description: "dialogs.item.fields.linkType.options.a-page-of-this-site.description",
            },
            {
              id: "another-site",
              label: "dialogs.item.fields.linkType.options.another-site.label",
              description: "dialogs.item.fields.linkType.options.another-site.description",
            },
            {
              id: "heading",
              label: "dialogs.item.fields.linkType.options.heading.label",
              description: "dialogs.item.fields.linkType.options.heading.description",
            },
          ],
        },
        {
          id: "href",
          label: "dialogs.item.fields.href.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.item.fields.href.help",
        },
        {
          id: "target",
          label: "dialogs.item.fields.target.label",
          kind: "select",
          width: "half",
          options: [
            {
              id: "same-tab",
              label: "dialogs.item.fields.target.options.same-tab.label",
            },
            {
              id: "new-tab-blank",
              label: "dialogs.item.fields.target.options.new-tab-blank.label",
            },
          ],
        },
        {
          id: "rel",
          label: "dialogs.item.fields.rel.label",
          kind: "text",
          ltr: true,
          width: "half",
          placeholder: "dialogs.item.fields.rel.placeholder",
        },
        {
          id: "icon",
          label: "dialogs.item.fields.icon.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.item.fields.icon.help",
          placeholder: "dialogs.item.fields.icon.placeholder",
        },
        {
          id: "iconFile",
          label: "dialogs.item.fields.iconFile.label",
          kind: "text",
          help: "dialogs.item.fields.iconFile.help",
        },
        {
          id: "config",
          label: "dialogs.item.fields.config.label",
          kind: "keyvalue",
        },
        {
          id: "isActive",
          label: "dialogs.item.fields.isActive.label",
          kind: "toggle",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.item.confirm.label",
        operation: addMenuItem,
      },
      toast: "dialogs.item.toast",
    },
    editItem: {
      kind: "form",
      icon: "edit",
      title: "dialogs.editItem.title",
      fields: [
        {
          id: "label",
          label: "dialogs.editItem.fields.label.label",
          kind: "text",
          required: true,
        },
        {
          id: "linkType",
          label: "dialogs.editItem.fields.linkType.label",
          kind: "select",
          help: "dialogs.editItem.fields.linkType.help",
          options: [
            {
              id: "a-page-of-this-site",
              label: "dialogs.editItem.fields.linkType.options.a-page-of-this-site.label",
            },
            {
              id: "another-site",
              label: "dialogs.editItem.fields.linkType.options.another-site.label",
            },
            {
              id: "heading",
              label: "dialogs.editItem.fields.linkType.options.heading.label",
            },
          ],
        },
        {
          id: "href",
          label: "dialogs.editItem.fields.href.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "target",
          label: "dialogs.editItem.fields.target.label",
          kind: "select",
          width: "half",
        },
        {
          id: "iconSlug",
          label: "dialogs.editItem.fields.iconSlug.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
        {
          id: "iconFile",
          label: "dialogs.editItem.fields.iconFile.label",
          kind: "text",
          help: "dialogs.editItem.fields.iconFile.help",
        },
        {
          id: "rel",
          label: "dialogs.editItem.fields.rel.label",
          kind: "text",
          ltr: true,
        },
        {
          id: "isActive",
          label: "dialogs.editItem.fields.isActive.label",
          kind: "toggle",
          help: "dialogs.editItem.fields.isActive.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.editItem.confirm.label",
        operation: updateMenuItem,
      },
      toast: "dialogs.editItem.toast",
    },
    fixItem: {
      kind: "form",
      icon: "edit",
      title: "dialogs.fixItem.title",
      callout: {
        tone: "warning",
        body: "dialogs.fixItem.callout.body",
      },
      fields: [
        {
          id: "label",
          label: "dialogs.fixItem.fields.label.label",
          kind: "text",
          required: true,
        },
        {
          id: "href",
          label: "dialogs.fixItem.fields.href.label",
          kind: "text",
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.fixItem.confirm.label",
        operation: updateMenuItem,
      },
      toast: "dialogs.fixItem.toast",
    },
    deleteItem: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteItem.title",
      body: "dialogs.deleteItem.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteItem.confirm.label",
        operation: deleteMenuItem,
      },
      toast: "dialogs.deleteItem.toast",
    },
    off: {
      kind: "confirm",
      icon: "eyeOff",
      title: "dialogs.off.title",
      body: "dialogs.off.body",
      confirm: {
        id: "confirm",
        label: "dialogs.off.confirm.label",
        operation: updateMenu,
      },
      toast: "dialogs.off.toast",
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
        operation: deleteMenu,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
