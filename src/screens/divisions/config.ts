/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createDivision,
  deleteDivision,
  getDivision,
  listDivisions,
  moveDivision,
  reorderDivisions,
  searchDivisions,
  setDivisionTranslation,
  updateDivision,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "divisions",
  nav: "system.divisions",
  title: "title",
  operations: [
    createDivision,
    deleteDivision,
    getDivision,
    listDivisions,
    moveDivision,
    reorderDivisions,
    searchDivisions,
    setDivisionTranslation,
    updateDivision,
  ],
  views: {
    tree: {
      kind: "custom",
      title: "views.tree.title",
      subtitle: "views.tree.subtitle",
      path: "/system/divisions",
      actions: [
        {
          id: "search",
          label: "views.tree.actions.search.label",
          icon: "search",
          operation: searchDivisions,
          to: "view:search",
        },
        {
          id: "reorder",
          label: "views.tree.actions.reorder.label",
          icon: "sort",
          operation: reorderDivisions,
          to: "dialog:reorder",
        },
        {
          id: "new-place",
          label: "views.tree.actions.new-place.label",
          icon: "plus",
          primary: true,
          operation: createDivision,
          to: "view:form",
        },
      ],
    },
    search: {
      kind: "list",
      title: "views.search.title",
      subtitle: "views.search.subtitle",
      path: "/system/divisions/search",
      back: "tree",
      search: "views.search.search",
      filters: [
        {
          id: "level",
          label: "views.search.filters.level.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.search.columns.name.label",
          kind: "title",
        },
        {
          id: "lv",
          label: "views.search.columns.lv.label",
          kind: "chip",
        },
        {
          id: "iso",
          label: "views.search.columns.iso.label",
          kind: "code",
        },
        {
          id: "cc",
          label: "views.search.columns.cc.label",
          kind: "code",
        },
      ],
      card: {
        title: "name",
        chips: ["lv"],
        meta: ["cc"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.search.rowActions.open.label",
          icon: "eye",
          operation: getDivision,
          to: "view:detail",
        },
        {
          id: "move",
          label: "views.search.rowActions.move.label",
          icon: "grip",
          operation: moveDivision,
          to: "dialog:move",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.search.empty.title",
        body: "views.search.empty.body",
        icon: "map",
        action: {
          id: "new-place",
          label: "views.search.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/system/divisions/[id]",
      back: "tree",
      actions: [
        {
          id: "move",
          label: "views.detail.actions.move.label",
          icon: "grip",
          operation: moveDivision,
          to: "dialog:move",
        },
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateDivision,
          to: "view:edit",
        },
      ],
      more: [
        {
          id: "name-in-another-language",
          label: "views.detail.more.name-in-another-language.label",
          icon: "languages",
          operation: setDivisionTranslation,
          to: "dialog:translation",
        },
        {
          id: "delete",
          label: "views.detail.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteDivision,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "details",
              type: "fields",
              title: "views.detail.tabs.overview.main.details.title",
              rows: [
                {
                  id: "name",
                  label: "views.detail.tabs.overview.main.details.rows.name.label",
                  kind: "text",
                },
                {
                  id: "level",
                  label: "views.detail.tabs.overview.main.details.rows.level.label",
                  kind: "text",
                },
                {
                  id: "country-code",
                  label: "views.detail.tabs.overview.main.details.rows.country-code.label",
                  kind: "code",
                },
                {
                  id: "iso-code",
                  label: "views.detail.tabs.overview.main.details.rows.iso-code.label",
                  kind: "code",
                },
                {
                  id: "latitude",
                  label: "views.detail.tabs.overview.main.details.rows.latitude.label",
                  kind: "text",
                },
                {
                  id: "longitude",
                  label: "views.detail.tabs.overview.main.details.rows.longitude.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "inside",
              type: "table",
              title: "views.detail.tabs.overview.main.inside.title",
              actions: [
                {
                  id: "reorder",
                  label: "views.detail.tabs.overview.main.inside.actions.reorder.label",
                  icon: "sort",
                  operation: reorderDivisions,
                  to: "dialog:reorder",
                },
                {
                  id: "add-inside",
                  label: "views.detail.tabs.overview.main.inside.actions.add-inside.label",
                  icon: "plus",
                  operation: createDivision,
                  to: "view:form",
                },
              ],
              columns: [
                {
                  id: "o",
                  label: "views.detail.tabs.overview.main.inside.columns.o.label",
                  kind: "num",
                },
                {
                  id: "n",
                  label: "views.detail.tabs.overview.main.inside.columns.n.label",
                  kind: "title",
                },
                {
                  id: "lv",
                  label: "views.detail.tabs.overview.main.inside.columns.lv.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "open",
                  label: "views.detail.tabs.overview.main.inside.rowActions.open.label",
                  icon: "eye",
                  operation: getDivision,
                  to: "view:detail",
                },
                {
                  id: "move",
                  label: "views.detail.tabs.overview.main.inside.rowActions.move.label",
                  icon: "grip",
                  operation: moveDivision,
                  to: "dialog:move",
                },
                {
                  id: "delete",
                  label: "views.detail.tabs.overview.main.inside.rowActions.delete.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteDivision,
                  to: "dialog:delete",
                },
              ],
            },
          ],
          side: [
            {
              id: "ancestors",
              type: "list",
              title: "views.detail.tabs.overview.side.ancestors.title",
              items: [],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.detail.tabs.overview.side.callout.body",
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/system/divisions/new",
      back: "tree",
      sections: [
        {
          id: "place",
          title: "views.form.sections.place.title",
          fields: [
            {
              id: "parent",
              label: "views.form.sections.place.fields.parent.label",
              kind: "select",
              help: "views.form.sections.place.fields.parent.help",
            },
            {
              id: "level",
              label: "views.form.sections.place.fields.level.label",
              kind: "select",
              required: true,
              width: "half",
              options: [
                {
                  id: "continent",
                  label: "views.form.sections.place.fields.level.options.continent.label",
                },
                {
                  id: "country",
                  label: "views.form.sections.place.fields.level.options.country.label",
                },
                {
                  id: "province",
                  label: "views.form.sections.place.fields.level.options.province.label",
                },
                {
                  id: "city",
                  label: "views.form.sections.place.fields.level.options.city.label",
                },
                {
                  id: "town",
                  label: "views.form.sections.place.fields.level.options.town.label",
                },
                {
                  id: "neighbourhood",
                  label: "views.form.sections.place.fields.level.options.neighbourhood.label",
                },
              ],
            },
            {
              id: "name",
              label: "views.form.sections.place.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "cc",
              label: "views.form.sections.place.fields.cc.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.place.fields.cc.help",
            },
            {
              id: "iso",
              label: "views.form.sections.place.fields.iso.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.place.fields.iso.help",
              placeholder: "views.form.sections.place.fields.iso.placeholder",
            },
            {
              id: "lat",
              label: "views.form.sections.place.fields.lat.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.place.fields.lat.help",
            },
            {
              id: "lng",
              label: "views.form.sections.place.fields.lng.label",
              kind: "number",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createDivision,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/system/divisions/[id]/edit",
      back: "detail",
      sections: [
        {
          id: "place",
          title: "views.edit.sections.place.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.place.fields.name.label",
              kind: "text",
              help: "views.edit.sections.place.fields.name.help",
            },
            {
              id: "level",
              label: "views.edit.sections.place.fields.level.label",
              kind: "select",
              width: "half",
            },
            {
              id: "cc",
              label: "views.edit.sections.place.fields.cc.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "iso",
              label: "views.edit.sections.place.fields.iso.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "lat",
              label: "views.edit.sections.place.fields.lat.label",
              kind: "number",
              width: "half",
            },
            {
              id: "lng",
              label: "views.edit.sections.place.fields.lng.label",
              kind: "number",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateDivision,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    move: {
      kind: "form",
      icon: "grip",
      title: "dialogs.move.title",
      body: "dialogs.move.body",
      callout: {
        tone: "warning",
        body: "dialogs.move.callout.body",
      },
      fields: [
        {
          id: "parent",
          label: "dialogs.move.fields.parent.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.move.confirm.label",
        operation: moveDivision,
      },
      toast: "dialogs.move.toast",
    },
    reorder: {
      kind: "form",
      icon: "sort",
      title: "dialogs.reorder.title",
      body: "dialogs.reorder.body",
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.reorder.confirm.label",
        operation: reorderDivisions,
      },
      toast: "dialogs.reorder.toast",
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
        operation: deleteDivision,
      },
      toast: "dialogs.delete.toast",
    },
    translation: {
      kind: "form",
      icon: "languages",
      title: "dialogs.translation.title",
      fields: [
        {
          id: "loc",
          label: "dialogs.translation.fields.loc.label",
          kind: "select",
          width: "half",
        },
        {
          id: "name",
          label: "dialogs.translation.fields.name.label",
          kind: "text",
          required: true,
          ltr: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.translation.confirm.label",
        operation: setDivisionTranslation,
      },
      toast: "dialogs.translation.toast",
    },
  },
};
