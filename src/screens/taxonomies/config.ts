/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createTaxonomy,
  createTaxonomyTerm,
  deleteTaxonomy,
  deleteTaxonomyTerm,
  getMedia,
  getTaxonomy,
  getTranslatableFields,
  listLabels,
  listMedia,
  listTaxonomies,
  listTerms,
  reorderTaxonomyTerms,
  saveTranslations,
  setTaxonomyTermTranslation,
  updateTaxonomy,
  updateTaxonomyTerm,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "taxonomies",
  nav: "content.taxonomy",
  title: "title",
  operations: [
    createTaxonomy,
    createTaxonomyTerm,
    deleteTaxonomy,
    deleteTaxonomyTerm,
    getMedia,
    getTaxonomy,
    getTranslatableFields,
    listLabels,
    listMedia,
    listTaxonomies,
    listTerms,
    reorderTaxonomyTerms,
    saveTranslations,
    setTaxonomyTermTranslation,
    updateTaxonomy,
    updateTaxonomyTerm,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/content/taxonomy",
      actions: [
        {
          id: "all-terms",
          label: "views.list.actions.all-terms.label",
          icon: "search",
          operation: listTerms,
          to: "view:terms",
        },
        {
          id: "new-taxonomy",
          label: "views.list.actions.new-taxonomy.label",
          icon: "plus",
          primary: true,
          operation: createTaxonomy,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "structure",
          label: "views.list.filters.structure.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.list.columns.n.label",
          kind: "title",
        },
        {
          id: "k",
          label: "views.list.columns.k.label",
          kind: "code",
        },
        {
          id: "s",
          label: "views.list.columns.s.label",
          kind: "chip",
        },
        {
          id: "t",
          label: "views.list.columns.t.label",
          kind: "text",
        },
        {
          id: "a",
          label: "views.list.columns.a.label",
          kind: "chip",
        },
        {
          id: "u",
          label: "views.list.columns.u.label",
          kind: "date",
        },
      ],
      card: {
        title: "n",
        sub: "k",
        chips: ["s"],
        meta: ["t", "a"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getTaxonomy,
          to: "view:detail",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateTaxonomy,
          to: "view:edit",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteTaxonomy,
          to: "dialog:delete",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "tags",
        action: {
          id: "new-taxonomy",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/taxonomy/[id]",
      back: "list",
      actions: [
        {
          id: "edit",
          label: "views.detail.actions.edit.label",
          icon: "edit",
          operation: updateTaxonomy,
          to: "view:edit",
        },
        {
          id: "new-term",
          label: "views.detail.actions.new-term.label",
          icon: "plus",
          primary: true,
          operation: createTaxonomyTerm,
          to: "view:termForm",
        },
      ],
      more: [
        {
          id: "delete-taxonomy",
          label: "views.detail.more.delete-taxonomy.label",
          icon: "trash",
          tone: "danger",
          operation: deleteTaxonomy,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "terms",
          label: "views.detail.tabs.terms.label",
          main: [
            {
              id: "term-tree",
              type: "custom",
              design: "tree",
              title: "views.detail.tabs.terms.main.term-tree.title",
              actions: [
                {
                  id: "new-term",
                  label: "views.detail.tabs.terms.main.term-tree.actions.new-term.label",
                  icon: "plus",
                  to: "view:termForm",
                },
              ],
            },
          ],
        },
        {
          id: "settings",
          label: "views.detail.tabs.settings.label",
          main: [
            {
              id: "fields",
              type: "fields",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.settings.main.fields.actions.edit.label",
                  icon: "edit",
                  to: "view:edit",
                },
              ],
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.settings.main.fields.rows.key.label",
                  kind: "code",
                },
                {
                  id: "structure",
                  label: "views.detail.tabs.settings.main.fields.rows.structure.label",
                  kind: "text",
                },
                {
                  id: "for-types",
                  label: "views.detail.tabs.settings.main.fields.rows.for-types.label",
                  kind: "text",
                },
                {
                  id: "term-page-address",
                  label: "views.detail.tabs.settings.main.fields.rows.term-page-address.label",
                  kind: "code",
                },
                {
                  id: "description",
                  label: "views.detail.tabs.settings.main.fields.rows.description.label",
                  kind: "text",
                },
                {
                  id: "active-on-the-site",
                  label: "views.detail.tabs.settings.main.fields.rows.active-on-the-site.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "translations",
              type: "list",
              title: "views.detail.tabs.settings.main.translations.title",
              items: [],
            },
          ],
        },
      ],
    },
    terms: {
      kind: "list",
      title: "views.terms.title",
      subtitle: "views.terms.subtitle",
      path: "/content/taxonomy/terms",
      back: "list",
      search: "views.terms.search",
      filters: [
        {
          id: "taxonomy",
          label: "views.terms.filters.taxonomy.label",
        },
        {
          id: "active",
          label: "views.terms.filters.active.label",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.terms.columns.n.label",
          kind: "title",
        },
        {
          id: "x",
          label: "views.terms.columns.x.label",
          kind: "text",
        },
        {
          id: "a",
          label: "views.terms.columns.a.label",
          kind: "chip",
        },
      ],
      card: {
        title: "n",
        sub: "x",
        chips: ["a"],
      },
      rowActions: [
        {
          id: "edit",
          label: "views.terms.rowActions.edit.label",
          icon: "edit",
          operation: updateTaxonomyTerm,
          to: "view:termEdit",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.terms.empty.title",
      },
    },
    form: {
      kind: "form",
      title: "views.form.title",
      path: "/content/taxonomy/new",
      back: "list",
      sections: [
        {
          id: "basics",
          title: "views.form.sections.basics.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.basics.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.form.sections.basics.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.basics.fields.key.help",
            },
            {
              id: "desc",
              label: "views.form.sections.basics.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "tree",
              label: "views.form.sections.basics.fields.tree.label",
              kind: "toggle",
              help: "views.form.sections.basics.fields.tree.help",
            },
            {
              id: "types",
              label: "views.form.sections.basics.fields.types.label",
              kind: "multiselect",
              help: "views.form.sections.basics.fields.types.help",
            },
            {
              id: "path",
              label: "views.form.sections.basics.fields.path.label",
              kind: "text",
              ltr: true,
              help: "views.form.sections.basics.fields.path.help",
              placeholder: "views.form.sections.basics.fields.path.placeholder",
            },
            {
              id: "active",
              label: "views.form.sections.basics.fields.active.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createTaxonomy,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/content/taxonomy/[id]/edit",
      back: "detail",
      editPath: "/content/taxonomy/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.edit.sections.basics.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.basics.fields.name.label",
              kind: "text",
              required: true,
            },
            {
              id: "key",
              label: "views.edit.sections.basics.fields.key.label",
              kind: "readonly",
            },
            {
              id: "desc",
              label: "views.edit.sections.basics.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "tree",
              label: "views.edit.sections.basics.fields.tree.label",
              kind: "toggle",
              help: "views.edit.sections.basics.fields.tree.help",
            },
            {
              id: "types",
              label: "views.edit.sections.basics.fields.types.label",
              kind: "multiselect",
              help: "views.edit.sections.basics.fields.types.help",
            },
            {
              id: "path",
              label: "views.edit.sections.basics.fields.path.label",
              kind: "text",
              ltr: true,
              help: "views.edit.sections.basics.fields.path.help",
              placeholder: "views.edit.sections.basics.fields.path.placeholder",
            },
            {
              id: "keepOld",
              label: "views.edit.sections.basics.fields.keepOld.label",
              kind: "toggle",
              help: "views.edit.sections.basics.fields.keepOld.help",
            },
            {
              id: "active",
              label: "views.edit.sections.basics.fields.active.label",
              kind: "toggle",
              help: "views.edit.sections.basics.fields.active.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateTaxonomy,
        toast: "views.edit.submit.toast",
      },
    },
    termForm: {
      kind: "form",
      title: "views.termForm.title",
      path: "/content/taxonomy/[id]/terms/new",
      back: "detail",
      sections: [
        {
          id: "term",
          title: "views.termForm.sections.term.title",
          fields: [
            {
              id: "name",
              label: "views.termForm.sections.term.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "slug",
              label: "views.termForm.sections.term.fields.slug.label",
              kind: "slug",
              required: true,
              width: "half",
              prefix: "/c/",
              help: "views.termForm.sections.term.fields.slug.help",
            },
            {
              id: "parent",
              label: "views.termForm.sections.term.fields.parent.label",
              kind: "select",
              help: "views.termForm.sections.term.fields.parent.help",
            },
            {
              id: "desc",
              label: "views.termForm.sections.term.fields.desc.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "display",
          title: "views.termForm.sections.display.title",
          description: "views.termForm.sections.display.description",
          fields: [
            {
              id: "img",
              label: "views.termForm.sections.display.fields.img.label",
              kind: "text",
            },
            {
              id: "icon",
              label: "views.termForm.sections.display.fields.icon.label",
              kind: "text",
              ltr: true,
            },
            {
              id: "spec",
              label: "views.termForm.sections.display.fields.spec.label",
              kind: "select",
              help: "views.termForm.sections.display.fields.spec.help",
            },
            {
              id: "meta",
              label: "views.termForm.sections.display.fields.meta.label",
              kind: "keyvalue",
            },
            {
              id: "active",
              label: "views.termForm.sections.display.fields.active.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.termForm.submit.label",
        operation: createTaxonomyTerm,
        toast: "views.termForm.submit.toast",
      },
    },
    termEdit: {
      kind: "form",
      title: "views.termEdit.title",
      path: "/content/taxonomy/[id]/terms/[termId]",
      back: "detail",
      editPath: "/content/taxonomy/[id]/terms/[termId]",
      sections: [
        {
          id: "term",
          title: "views.termEdit.sections.term.title",
          fields: [
            {
              id: "name",
              label: "views.termEdit.sections.term.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "slug",
              label: "views.termEdit.sections.term.fields.slug.label",
              kind: "slug",
              width: "half",
              prefix: "/c/",
              help: "views.termEdit.sections.term.fields.slug.help",
            },
            {
              id: "desc",
              label: "views.termEdit.sections.term.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "icon",
              label: "views.termEdit.sections.term.fields.icon.label",
              kind: "text",
              ltr: true,
            },
            {
              id: "parent",
              label: "views.termEdit.sections.term.fields.parent.label",
              kind: "select",
              help: "views.termEdit.sections.term.fields.parent.help",
            },
            {
              id: "img",
              label: "views.termEdit.sections.term.fields.img.label",
              kind: "text",
            },
            {
              id: "spec",
              label: "views.termEdit.sections.term.fields.spec.label",
              kind: "select",
            },
            {
              id: "active",
              label: "views.termEdit.sections.term.fields.active.label",
              kind: "toggle",
              help: "views.termEdit.sections.term.fields.active.help",
            },
            {
              id: "meta",
              label: "views.termEdit.sections.term.fields.meta.label",
              kind: "keyvalue",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.termEdit.submit.label",
        operation: updateTaxonomyTerm,
        toast: "views.termEdit.submit.toast",
      },
    },
  },
  dialogs: {
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      callout: {
        tone: "danger",
        body: "dialogs.delete.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteTaxonomy,
      },
      toast: "dialogs.delete.toast",
    },
    deleteTerm: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteTerm.title",
      body: "dialogs.deleteTerm.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteTerm.confirm.label",
        operation: deleteTaxonomyTerm,
      },
      toast: "dialogs.deleteTerm.toast",
    },
    translate: {
      kind: "form",
      icon: "languages",
      title: "dialogs.translate.title",
      fields: [
        {
          id: "loc",
          label: "dialogs.translate.fields.loc.label",
          kind: "select",
          required: true,
        },
        {
          id: "name",
          label: "dialogs.translate.fields.name.label",
          kind: "text",
          required: true,
        },
        {
          id: "desc",
          label: "dialogs.translate.fields.desc.label",
          kind: "textarea",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.translate.confirm.label",
        operation: setTaxonomyTermTranslation,
      },
      toast: "dialogs.translate.toast",
    },
    translateTaxonomy: {
      kind: "form",
      icon: "languages",
      title: "dialogs.translateTaxonomy.title",
      fields: [
        {
          id: "loc",
          label: "dialogs.translateTaxonomy.fields.loc.label",
          kind: "select",
          required: true,
        },
        {
          id: "name",
          label: "dialogs.translateTaxonomy.fields.name.label",
          kind: "text",
        },
        {
          id: "desc",
          label: "dialogs.translateTaxonomy.fields.desc.label",
          kind: "textarea",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.translateTaxonomy.confirm.label",
        operation: saveTranslations,
      },
      toast: "dialogs.translateTaxonomy.toast",
    },
    clearTranslation: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.clearTranslation.title",
      body: "dialogs.clearTranslation.body",
      confirm: {
        id: "confirm",
        label: "dialogs.clearTranslation.confirm.label",
        operation: saveTranslations,
      },
      toast: "dialogs.clearTranslation.toast",
    },
  },
};
