/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  attachContentTypeField,
  createContentField,
  createContentType,
  createFieldSet,
  deactivateContentField,
  deleteContentField,
  deleteFieldSet,
  detachContentTypeField,
  getContentField,
  getContentType,
  getContentTypeSaleRules,
  getFieldSet,
  listContentFields,
  listContentTypes,
  listFieldOptionSources,
  listFieldSets,
  listSpecForms,
  listTaxonomies,
  listUploadPolicies,
  previewContentTypeSaleRules,
  reorderContentTypeFields,
  setContentTypeSaleRules,
  updateContentField,
  updateContentType,
  updateContentTypeField,
  updateFieldSet,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "content-types",
  nav: "content.types",
  title: "title",
  operations: [
    attachContentTypeField,
    createContentField,
    createContentType,
    createFieldSet,
    deactivateContentField,
    deleteContentField,
    deleteFieldSet,
    detachContentTypeField,
    getContentField,
    getContentType,
    getContentTypeSaleRules,
    getFieldSet,
    listContentFields,
    listContentTypes,
    listFieldOptionSources,
    listFieldSets,
    listSpecForms,
    listTaxonomies,
    listUploadPolicies,
    previewContentTypeSaleRules,
    reorderContentTypeFields,
    setContentTypeSaleRules,
    updateContentField,
    updateContentType,
    updateContentTypeField,
    updateFieldSet,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/content/types",
      actions: [
        {
          id: "field-library",
          label: "views.list.actions.field-library.label",
          icon: "list",
          operation: listContentFields,
          to: "view:fields",
        },
        {
          id: "field-sets",
          label: "views.list.actions.field-sets.label",
          icon: "boxes",
          operation: listFieldSets,
          to: "view:fieldSets",
        },
        {
          id: "new-type",
          label: "views.list.actions.new-type.label",
          icon: "plus",
          primary: true,
          operation: createContentType,
          to: "view:form",
        },
      ],
      filters: [
        {
          id: "kind",
          label: "views.list.filters.kind.label",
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
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chip",
        },
        {
          id: "route",
          label: "views.list.columns.route.label",
          kind: "bool",
        },
        {
          id: "active",
          label: "views.list.columns.active.label",
          kind: "chip",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        chips: ["kind"],
        meta: ["active"],
      },
      more: [
        {
          id: "reload",
          label: "views.list.more.reload.label",
          icon: "refresh",
          operation: listContentTypes,
        },
      ],
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getContentType,
          to: "view:detail",
        },
        {
          id: "settings",
          label: "views.list.rowActions.settings.label",
          icon: "settings",
          operation: updateContentType,
          to: "view:settings",
        },
        {
          id: "sale-rules",
          label: "views.list.rowActions.sale-rules.label",
          icon: "coins",
          operation: getContentTypeSaleRules,
          to: "view:saleRules",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "layers",
        action: {
          id: "new-type",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/types/[id]",
      back: "list",
      actions: [
        {
          id: "sale-rules",
          label: "views.detail.actions.sale-rules.label",
          icon: "coins",
          operation: getContentTypeSaleRules,
          to: "view:saleRules",
        },
        {
          id: "attach-a-field",
          label: "views.detail.actions.attach-a-field.label",
          icon: "plus",
          primary: true,
          operation: attachContentTypeField,
          to: "dialog:attach",
        },
      ],
      more: [
        {
          id: "type-settings",
          label: "views.detail.more.type-settings.label",
          icon: "settings",
          operation: updateContentType,
          to: "view:settings",
        },
        {
          id: "deactivate-type",
          label: "views.detail.more.deactivate-type.label",
          icon: "eyeOff",
          tone: "danger",
          operation: updateContentType,
          to: "dialog:deactivateType",
        },
      ],
      tabs: [
        {
          id: "fields",
          label: "views.detail.tabs.fields.label",
          main: [
            {
              id: "fields-in-form-order",
              type: "table",
              title: "views.detail.tabs.fields.main.fields-in-form-order.title",
              actions: [
                {
                  id: "attach-a-field",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.actions.attach-a-field.label",
                  icon: "plus",
                  to: "dialog:attach",
                },
              ],
              columns: [
                {
                  id: "l",
                  label: "views.detail.tabs.fields.main.fields-in-form-order.columns.l.label",
                  kind: "title",
                },
                {
                  id: "ty",
                  label: "views.detail.tabs.fields.main.fields-in-form-order.columns.ty.label",
                  kind: "chip",
                },
                {
                  id: "g",
                  label: "views.detail.tabs.fields.main.fields-in-form-order.columns.g.label",
                  kind: "text",
                },
                {
                  id: "r",
                  label: "views.detail.tabs.fields.main.fields-in-form-order.columns.r.label",
                  kind: "bool",
                },
                {
                  id: "x",
                  label: "views.detail.tabs.fields.main.fields-in-form-order.columns.x.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "edit-the-field-definition",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.edit-the-field-definition.label",
                  icon: "edit",
                  operation: updateContentField,
                  to: "view:fieldForm",
                },
                {
                  id: "edit-in-this-type",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.edit-in-this-type.label",
                  icon: "edit",
                  operation: updateContentTypeField,
                  to: "dialog:fieldHere",
                },
                {
                  id: "move-down",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.move-down.label",
                  icon: "chevDown",
                  operation: reorderContentTypeFields,
                  toast:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.move-down.toast",
                },
                {
                  id: "move-up",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.move-up.label",
                  icon: "chevUp",
                  operation: reorderContentTypeFields,
                  toast:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.move-up.toast",
                },
                {
                  id: "detach-from-this-type",
                  label:
                    "views.detail.tabs.fields.main.fields-in-form-order.rowActions.detach-from-this-type.label",
                  icon: "x",
                  tone: "danger",
                  operation: detachContentTypeField,
                  to: "dialog:detach",
                },
              ],
              foot: "attach-a-field",
            },
          ],
          side: [
            {
              id: "edit-without-detaching",
              type: "callout",
              title: "views.detail.tabs.fields.side.edit-without-detaching.title",
              tone: "info",
              body: "views.detail.tabs.fields.side.edit-without-detaching.body",
            },
            {
              id: "type-shape",
              type: "fields",
              title: "views.detail.tabs.fields.side.type-shape.title",
              rows: [
                {
                  id: "key",
                  label: "views.detail.tabs.fields.side.type-shape.rows.key.label",
                  kind: "code",
                },
                {
                  id: "kind",
                  label: "views.detail.tabs.fields.side.type-shape.rows.kind.label",
                  kind: "text",
                },
                {
                  id: "public-pages",
                  label: "views.detail.tabs.fields.side.type-shape.rows.public-pages.label",
                  kind: "bool",
                },
                {
                  id: "in-site-search",
                  label: "views.detail.tabs.fields.side.type-shape.rows.in-site-search.label",
                  kind: "bool",
                },
              ],
            },
          ],
        },
        {
          id: "configuration",
          label: "views.detail.tabs.configuration.label",
          main: [
            {
              id: "behaviour",
              type: "fields",
              title: "views.detail.tabs.configuration.main.behaviour.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.configuration.main.behaviour.actions.edit.label",
                  icon: "edit",
                  to: "view:settings",
                },
              ],
              rows: [
                {
                  id: "page-address",
                  label: "views.detail.tabs.configuration.main.behaviour.rows.page-address.label",
                  kind: "code",
                },
                {
                  id: "list-card-fields",
                  label:
                    "views.detail.tabs.configuration.main.behaviour.rows.list-card-fields.label",
                  kind: "text",
                },
                {
                  id: "inherits-from",
                  label: "views.detail.tabs.configuration.main.behaviour.rows.inherits-from.label",
                  kind: "text",
                },
                {
                  id: "page-tree",
                  label: "views.detail.tabs.configuration.main.behaviour.rows.page-tree.label",
                  kind: "text",
                },
                {
                  id: "row-and-column-layout",
                  label:
                    "views.detail.tabs.configuration.main.behaviour.rows.row-and-column-layout.label",
                  kind: "bool",
                },
                {
                  id: "pinning",
                  label: "views.detail.tabs.configuration.main.behaviour.rows.pinning.label",
                  kind: "bool",
                },
                {
                  id: "default-spec-form",
                  label:
                    "views.detail.tabs.configuration.main.behaviour.rows.default-spec-form.label",
                  kind: "text",
                },
                {
                  id: "reviews-and-ratings",
                  label:
                    "views.detail.tabs.configuration.main.behaviour.rows.reviews-and-ratings.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "reverse-relations",
              type: "table",
              title: "views.detail.tabs.configuration.main.reverse-relations.title",
              columns: [
                {
                  id: "k",
                  label: "views.detail.tabs.configuration.main.reverse-relations.columns.k.label",
                  kind: "code",
                },
                {
                  id: "f",
                  label: "views.detail.tabs.configuration.main.reverse-relations.columns.f.label",
                  kind: "code",
                },
              ],
            },
          ],
        },
      ],
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/content/types/new",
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
              width: "half",
            },
            {
              id: "key",
              label: "views.form.sections.identity.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.identity.fields.key.help",
            },
            {
              id: "kind",
              label: "views.form.sections.identity.fields.kind.label",
              kind: "radio",
              options: [
                {
                  id: "collection",
                  label: "views.form.sections.identity.fields.kind.options.collection.label",
                  description:
                    "views.form.sections.identity.fields.kind.options.collection.description",
                },
                {
                  id: "singleton",
                  label: "views.form.sections.identity.fields.kind.options.singleton.label",
                  description:
                    "views.form.sections.identity.fields.kind.options.singleton.description",
                },
                {
                  id: "block",
                  label: "views.form.sections.identity.fields.kind.options.block.label",
                  description: "views.form.sections.identity.fields.kind.options.block.description",
                },
              ],
            },
            {
              id: "desc",
              label: "views.form.sections.identity.fields.desc.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "visibility",
          title: "views.form.sections.visibility.title",
          fields: [
            {
              id: "route",
              label: "views.form.sections.visibility.fields.route.label",
              kind: "toggle",
              help: "views.form.sections.visibility.fields.route.help",
            },
            {
              id: "search",
              label: "views.form.sections.visibility.fields.search.label",
              kind: "toggle",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createContentType,
        toast: "views.form.submit.toast",
      },
    },
    settings: {
      kind: "form",
      title: "views.settings.title",
      path: "/content/types/[id]/settings",
      back: "detail",
      sections: [
        {
          id: "general",
          title: "views.settings.sections.general.title",
          fields: [
            {
              id: "name",
              label: "views.settings.sections.general.fields.name.label",
              kind: "text",
              required: true,
            },
            {
              id: "key",
              label: "views.settings.sections.general.fields.key.label",
              kind: "readonly",
            },
            {
              id: "desc",
              label: "views.settings.sections.general.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "route",
              label: "views.settings.sections.general.fields.route.label",
              kind: "toggle",
            },
            {
              id: "pathPattern",
              label: "views.settings.sections.general.fields.pathPattern.label",
              kind: "text",
              ltr: true,
              help: "views.settings.sections.general.fields.pathPattern.help",
              placeholder: "views.settings.sections.general.fields.pathPattern.placeholder",
            },
            {
              id: "keepOld",
              label: "views.settings.sections.general.fields.keepOld.label",
              kind: "toggle",
              help: "views.settings.sections.general.fields.keepOld.help",
            },
            {
              id: "search",
              label: "views.settings.sections.general.fields.search.label",
              kind: "toggle",
            },
            {
              id: "active",
              label: "views.settings.sections.general.fields.active.label",
              kind: "toggle",
              help: "views.settings.sections.general.fields.active.help",
            },
          ],
        },
        {
          id: "list-card",
          title: "views.settings.sections.list-card.title",
          description: "views.settings.sections.list-card.description",
          fields: [
            {
              id: "card",
              label: "views.settings.sections.list-card.fields.card.label",
              kind: "repeater",
              help: "views.settings.sections.list-card.fields.card.help",
              columns: [
                {
                  id: "field",
                  label: "views.settings.sections.list-card.fields.card.columns.field.label",
                },
              ],
              add: "views.settings.sections.list-card.fields.card.add",
            },
          ],
        },
        {
          id: "inheritance-and-relations",
          title: "views.settings.sections.inheritance-and-relations.title",
          fields: [
            {
              id: "inh",
              label: "views.settings.sections.inheritance-and-relations.fields.inh.label",
              kind: "select",
              help: "views.settings.sections.inheritance-and-relations.fields.inh.help",
            },
            {
              id: "crumb",
              label: "views.settings.sections.inheritance-and-relations.fields.crumb.label",
              kind: "select",
            },
            {
              id: "rev",
              label: "views.settings.sections.inheritance-and-relations.fields.rev.label",
              kind: "repeater",
              columns: [
                {
                  id: "key",
                  label:
                    "views.settings.sections.inheritance-and-relations.fields.rev.columns.key.label",
                },
                {
                  id: "from-type",
                  label:
                    "views.settings.sections.inheritance-and-relations.fields.rev.columns.from-type.label",
                },
                {
                  id: "from-field",
                  label:
                    "views.settings.sections.inheritance-and-relations.fields.rev.columns.from-field.label",
                },
              ],
              add: "views.settings.sections.inheritance-and-relations.fields.rev.add",
            },
            {
              id: "spec",
              label: "views.settings.sections.inheritance-and-relations.fields.spec.label",
              kind: "select",
            },
          ],
        },
        {
          id: "tree-and-layout",
          title: "views.settings.sections.tree-and-layout.title",
          fields: [
            {
              id: "tree",
              label: "views.settings.sections.tree-and-layout.fields.tree.label",
              kind: "toggle",
            },
            {
              id: "depth",
              label: "views.settings.sections.tree-and-layout.fields.depth.label",
              kind: "number",
              width: "half",
              help: "views.settings.sections.tree-and-layout.fields.depth.help",
            },
            {
              id: "composed",
              label: "views.settings.sections.tree-and-layout.fields.composed.label",
              kind: "toggle",
              help: "views.settings.sections.tree-and-layout.fields.composed.help",
            },
            {
              id: "keepOldTree",
              label: "views.settings.sections.tree-and-layout.fields.keepOldTree.label",
              kind: "toggle",
              help: "views.settings.sections.tree-and-layout.fields.keepOldTree.help",
            },
            {
              id: "layout",
              label: "views.settings.sections.tree-and-layout.fields.layout.label",
              kind: "toggle",
            },
            {
              id: "pin",
              label: "views.settings.sections.tree-and-layout.fields.pin.label",
              kind: "toggle",
            },
          ],
        },
        {
          id: "reviews",
          title: "views.settings.sections.reviews.title",
          fields: [
            {
              id: "ugc",
              label: "views.settings.sections.reviews.fields.ugc.label",
              kind: "toggle",
            },
            {
              id: "scale",
              label: "views.settings.sections.reviews.fields.scale.label",
              kind: "number",
              width: "half",
            },
            {
              id: "reply",
              label: "views.settings.sections.reviews.fields.reply.label",
              kind: "number",
              width: "half",
              help: "views.settings.sections.reviews.fields.reply.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "configuration-saves-as-a-whole",
          type: "callout",
          title: "views.settings.side.configuration-saves-as-a-whole.title",
          tone: "warning",
          body: "views.settings.side.configuration-saves-as-a-whole.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.settings.submit.label",
        operation: updateContentType,
        toast: "views.settings.submit.toast",
      },
    },
    fields: {
      kind: "list",
      title: "views.fields.title",
      subtitle: "views.fields.subtitle",
      path: "/content/types/fields",
      back: "list",
      actions: [
        {
          id: "new-field",
          label: "views.fields.actions.new-field.label",
          icon: "plus",
          primary: true,
          operation: createContentField,
          to: "view:fieldForm",
        },
      ],
      filters: [
        {
          id: "inactive-fields",
          label: "views.fields.filters.inactive-fields.label",
        },
        {
          id: "created",
          label: "views.fields.filters.created.label",
        },
      ],
      columns: [
        {
          id: "l",
          label: "views.fields.columns.l.label",
          kind: "title",
        },
        {
          id: "ty",
          label: "views.fields.columns.ty.label",
          kind: "chip",
        },
        {
          id: "set",
          label: "views.fields.columns.set.label",
          kind: "code",
        },
        {
          id: "a",
          label: "views.fields.columns.a.label",
          kind: "chip",
        },
      ],
      card: {
        title: "l",
        chips: ["ty"],
        meta: ["a"],
      },
      rowActions: [
        {
          id: "edit-field",
          label: "views.fields.rowActions.edit-field.label",
          icon: "edit",
          operation: updateContentField,
          to: "view:fieldForm",
        },
        {
          id: "deactivate",
          label: "views.fields.rowActions.deactivate.label",
          icon: "eyeOff",
          operation: deactivateContentField,
          to: "dialog:deactivateField",
        },
        {
          id: "delete",
          label: "views.fields.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteContentField,
          to: "dialog:deleteField",
        },
      ],
      empty: {
        title: "views.fields.empty.title",
        body: "views.fields.empty.body",
        icon: "list",
        action: {
          id: "new-field",
          label: "views.fields.empty.action.label",
          icon: "plus",
          to: "view:fieldForm",
        },
      },
    },
    fieldForm: {
      kind: "form",
      title: "views.fieldForm.title",
      subtitle: "views.fieldForm.subtitle",
      path: "/content/types/fields/new",
      back: "fields",
      editPath: "/content/types/fields/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.fieldForm.sections.basics.title",
          fields: [
            {
              id: "label",
              label: "views.fieldForm.sections.basics.fields.label.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.fieldForm.sections.basics.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.fieldForm.sections.basics.fields.key.help",
            },
            {
              id: "type",
              label: "views.fieldForm.sections.basics.fields.type.label",
              kind: "select",
              required: true,
              help: "views.fieldForm.sections.basics.fields.type.help",
            },
            {
              id: "ref",
              label: "views.fieldForm.sections.basics.fields.ref.label",
              kind: "select",
              required: true,
            },
            {
              id: "taxonomy",
              label: "views.fieldForm.sections.basics.fields.taxonomy.label",
              kind: "select",
              required: true,
            },
            {
              id: "multiple",
              label: "views.fieldForm.sections.basics.fields.multiple.label",
              kind: "toggle",
            },
            {
              id: "kind",
              label: "views.fieldForm.sections.basics.fields.kind.label",
              kind: "select",
            },
            {
              id: "access",
              label: "views.fieldForm.sections.basics.fields.access.label",
              kind: "select",
            },
            {
              id: "policy",
              label: "views.fieldForm.sections.basics.fields.policy.label",
              kind: "select",
            },
            {
              id: "ph",
              label: "views.fieldForm.sections.basics.fields.ph.label",
              kind: "text",
              width: "half",
            },
            {
              id: "help",
              label: "views.fieldForm.sections.basics.fields.help.label",
              kind: "text",
              width: "half",
            },
          ],
        },
        {
          id: "options",
          title: "views.fieldForm.sections.options.title",
          description: "views.fieldForm.sections.options.description",
          fields: [
            {
              id: "opts",
              label: "views.fieldForm.sections.options.fields.opts.label",
              kind: "repeater",
              columns: [
                {
                  id: "value",
                  label: "views.fieldForm.sections.options.fields.opts.columns.value.label",
                },
                {
                  id: "label",
                  label: "views.fieldForm.sections.options.fields.opts.columns.label.label",
                },
              ],
              add: "views.fieldForm.sections.options.fields.opts.add",
            },
            {
              id: "from",
              label: "views.fieldForm.sections.options.fields.from.label",
              kind: "select",
              help: "views.fieldForm.sections.options.fields.from.help",
              options: [
                {
                  id: "item",
                  label: "views.fieldForm.sections.options.fields.from.options.item.label",
                },
                {
                  id: "kinds-of-item-this-shop-sells",
                  label:
                    "views.fieldForm.sections.options.fields.from.options.kinds-of-item-this-shop-sells.label",
                },
              ],
            },
            {
              id: "facet",
              label: "views.fieldForm.sections.options.fields.facet.label",
              kind: "toggle",
              help: "views.fieldForm.sections.options.fields.facet.help",
            },
            {
              id: "variant",
              label: "views.fieldForm.sections.options.fields.variant.label",
              kind: "toggle",
            },
          ],
        },
        {
          id: "text-format",
          title: "views.fieldForm.sections.text-format.title",
          description: "views.fieldForm.sections.text-format.description",
          fields: [
            {
              id: "pattern",
              label: "views.fieldForm.sections.text-format.fields.pattern.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.fieldForm.sections.text-format.fields.pattern.help",
              placeholder: "views.fieldForm.sections.text-format.fields.pattern.placeholder",
            },
            {
              id: "checksum",
              label: "views.fieldForm.sections.text-format.fields.checksum.label",
              kind: "select",
              width: "half",
              help: "views.fieldForm.sections.text-format.fields.checksum.help",
              options: [
                {
                  id: "none",
                  label: "views.fieldForm.sections.text-format.fields.checksum.options.none.label",
                },
                {
                  id: "card-number-luhn",
                  label:
                    "views.fieldForm.sections.text-format.fields.checksum.options.card-number-luhn.label",
                },
                {
                  id: "weighted-remainder-by-11-mod11-descending",
                  label:
                    "views.fieldForm.sections.text-format.fields.checksum.options.weighted-remainder-by-11-mod11-descending.label",
                },
              ],
            },
            {
              id: "least",
              label: "views.fieldForm.sections.text-format.fields.least.label",
              kind: "number",
              width: "half",
            },
            {
              id: "most",
              label: "views.fieldForm.sections.text-format.fields.most.label",
              kind: "number",
              width: "half",
            },
          ],
        },
        {
          id: "rules",
          title: "views.fieldForm.sections.rules.title",
          fields: [
            {
              id: "shared",
              label: "views.fieldForm.sections.rules.fields.shared.label",
              kind: "toggle",
              help: "views.fieldForm.sections.rules.fields.shared.help",
            },
            {
              id: "unique",
              label: "views.fieldForm.sections.rules.fields.unique.label",
              kind: "toggle",
              help: "views.fieldForm.sections.rules.fields.unique.help",
            },
            {
              id: "min",
              label: "views.fieldForm.sections.rules.fields.min.label",
              kind: "number",
              width: "half",
            },
            {
              id: "max",
              label: "views.fieldForm.sections.rules.fields.max.label",
              kind: "number",
              width: "half",
            },
            {
              id: "set",
              label: "views.fieldForm.sections.rules.fields.set.label",
              kind: "select",
              help: "views.fieldForm.sections.rules.fields.set.help",
            },
            {
              id: "active",
              label: "views.fieldForm.sections.rules.fields.active.label",
              kind: "toggle",
            },
          ],
        },
      ],
      side: [
        {
          id: "settings-by-type",
          type: "list",
          title: "views.fieldForm.side.settings-by-type.title",
          items: [
            {
              id: "text-textarea",
              label: "views.fieldForm.side.settings-by-type.items.text-textarea.label",
              description: "views.fieldForm.side.settings-by-type.items.text-textarea.description",
              icon: "fileText",
            },
            {
              id: "reference",
              label: "views.fieldForm.side.settings-by-type.items.reference.label",
              description: "views.fieldForm.side.settings-by-type.items.reference.description",
              icon: "link",
            },
            {
              id: "taxonomy",
              label: "views.fieldForm.side.settings-by-type.items.taxonomy.label",
              description: "views.fieldForm.side.settings-by-type.items.taxonomy.description",
              icon: "tags",
            },
            {
              id: "group",
              label: "views.fieldForm.side.settings-by-type.items.group.label",
              description: "views.fieldForm.side.settings-by-type.items.group.description",
              icon: "boxes",
            },
            {
              id: "number",
              label: "views.fieldForm.side.settings-by-type.items.number.label",
              description: "views.fieldForm.side.settings-by-type.items.number.description",
              icon: "sliders",
            },
            {
              id: "image-video-gallery-album",
              label: "views.fieldForm.side.settings-by-type.items.image-video-gallery-album.label",
              description:
                "views.fieldForm.side.settings-by-type.items.image-video-gallery-album.description",
              icon: "image",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.fieldForm.submit.label",
        operation: createContentField,
        toast: "views.fieldForm.submit.toast",
      },
    },
    fieldSets: {
      kind: "list",
      title: "views.fieldSets.title",
      subtitle: "views.fieldSets.subtitle",
      path: "/content/types/field-sets",
      back: "list",
      actions: [
        {
          id: "new-set",
          label: "views.fieldSets.actions.new-set.label",
          icon: "plus",
          primary: true,
          operation: createFieldSet,
          to: "view:fieldSetForm",
        },
      ],
      search: "views.fieldSets.search",
      filters: [
        {
          id: "inactive-ones",
          label: "views.fieldSets.filters.inactive-ones.label",
        },
      ],
      columns: [
        {
          id: "n",
          label: "views.fieldSets.columns.n.label",
          kind: "title",
        },
        {
          id: "m",
          label: "views.fieldSets.columns.m.label",
          kind: "num",
        },
        {
          id: "u",
          label: "views.fieldSets.columns.u.label",
          kind: "num",
        },
        {
          id: "a",
          label: "views.fieldSets.columns.a.label",
          kind: "chip",
        },
      ],
      card: {
        title: "n",
        chips: ["a"],
        end: "u",
      },
      rowActions: [
        {
          id: "open",
          label: "views.fieldSets.rowActions.open.label",
          icon: "eye",
          operation: getFieldSet,
          to: "view:fieldSet",
        },
        {
          id: "edit-set",
          label: "views.fieldSets.rowActions.edit-set.label",
          icon: "edit",
          operation: updateFieldSet,
          to: "view:fieldSetForm",
        },
        {
          id: "delete",
          label: "views.fieldSets.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteFieldSet,
          to: "dialog:deleteFieldSet",
        },
      ],
      open: "view:fieldSet",
      empty: {
        title: "views.fieldSets.empty.title",
        body: "views.fieldSets.empty.body",
        icon: "boxes",
        action: {
          id: "new-set",
          label: "views.fieldSets.empty.action.label",
          icon: "plus",
          to: "view:fieldSetForm",
        },
      },
    },
    fieldSet: {
      kind: "detail",
      title: "title",
      path: "/content/types/field-sets/[id]",
      back: "fieldSets",
      actions: [
        {
          id: "edit-set",
          label: "views.fieldSet.actions.edit-set.label",
          icon: "edit",
          primary: true,
          operation: updateFieldSet,
          to: "view:fieldSetForm",
        },
      ],
      more: [
        {
          id: "delete",
          label: "views.fieldSet.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteFieldSet,
          to: "dialog:deleteFieldSet",
        },
      ],
      tabs: [
        {
          id: "members",
          label: "views.fieldSet.tabs.members.label",
          main: [
            {
              id: "table",
              type: "table",
              columns: [
                {
                  id: "l",
                  label: "views.fieldSet.tabs.members.main.table.columns.l.label",
                  kind: "title",
                },
                {
                  id: "t",
                  label: "views.fieldSet.tabs.members.main.table.columns.t.label",
                  kind: "chip",
                },
                {
                  id: "r",
                  label: "views.fieldSet.tabs.members.main.table.columns.r.label",
                  kind: "bool",
                },
              ],
            },
          ],
          side: [
            {
              id: "everywhere",
              type: "callout",
              title: "views.fieldSet.tabs.members.side.everywhere.title",
              tone: "info",
              body: "views.fieldSet.tabs.members.side.everywhere.body",
            },
          ],
        },
      ],
    },
    fieldSetForm: {
      kind: "form",
      title: "views.fieldSetForm.title",
      path: "/content/types/field-sets/new",
      back: "fieldSets",
      editPath: "/content/types/field-sets/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.fieldSetForm.sections.basics.title",
          fields: [
            {
              id: "name",
              label: "views.fieldSetForm.sections.basics.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.fieldSetForm.sections.basics.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
            },
            {
              id: "desc",
              label: "views.fieldSetForm.sections.basics.fields.desc.label",
              kind: "textarea",
            },
            {
              id: "active",
              label: "views.fieldSetForm.sections.basics.fields.active.label",
              kind: "toggle",
            },
          ],
        },
        {
          id: "members",
          title: "views.fieldSetForm.sections.members.title",
          description: "views.fieldSetForm.sections.members.description",
          fields: [
            {
              id: "m",
              label: "views.fieldSetForm.sections.members.fields.m.label",
              kind: "repeater",
              columns: [
                {
                  id: "key",
                  label: "views.fieldSetForm.sections.members.fields.m.columns.key.label",
                },
                {
                  id: "label",
                  label: "views.fieldSetForm.sections.members.fields.m.columns.label.label",
                },
                {
                  id: "type",
                  label: "views.fieldSetForm.sections.members.fields.m.columns.type.label",
                },
                {
                  id: "choices",
                  label: "views.fieldSetForm.sections.members.fields.m.columns.choices.label",
                },
                {
                  id: "required",
                  label: "views.fieldSetForm.sections.members.fields.m.columns.required.label",
                },
              ],
              add: "views.fieldSetForm.sections.members.fields.m.add",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.fieldSetForm.submit.label",
        operation: createFieldSet,
        toast: "views.fieldSetForm.submit.toast",
      },
    },
    saleRules: {
      kind: "custom",
      title: "views.saleRules.title",
      subtitle: "views.saleRules.subtitle",
      path: "/content/types/[id]/sale-rules",
      back: "detail",
      submit: {
        id: "submit",
        label: "views.saleRules.submit.label",
        operation: setContentTypeSaleRules,
        toast: "views.saleRules.submit.toast",
      },
    },
  },
  dialogs: {
    attach: {
      kind: "form",
      icon: "plus",
      title: "dialogs.attach.title",
      callout: {
        tone: "info",
        body: "dialogs.attach.callout.body",
      },
      fields: [
        {
          id: "field",
          label: "dialogs.attach.fields.field.label",
          kind: "select",
          required: true,
        },
        {
          id: "label",
          label: "dialogs.attach.fields.label.label",
          kind: "text",
          width: "half",
        },
        {
          id: "group",
          label: "dialogs.attach.fields.group.label",
          kind: "select",
          width: "half",
          help: "dialogs.attach.fields.group.help",
          options: [
            {
              id: "general",
              label: "dialogs.attach.fields.group.options.general.label",
            },
            {
              id: "contact",
              label: "dialogs.attach.fields.group.options.contact.label",
            },
            {
              id: "address",
              label: "dialogs.attach.fields.group.options.address.label",
            },
            {
              id: "billing",
              label: "dialogs.attach.fields.group.options.billing.label",
            },
            {
              id: "preferences",
              label: "dialogs.attach.fields.group.options.preferences.label",
            },
            {
              id: "internal",
              label: "dialogs.attach.fields.group.options.internal.label",
            },
          ],
        },
        {
          id: "req",
          label: "dialogs.attach.fields.req.label",
          kind: "toggle",
          help: "dialogs.attach.fields.req.help",
        },
        {
          id: "when",
          label: "dialogs.attach.fields.when.label",
          kind: "select",
          ltr: true,
          help: "dialogs.attach.fields.when.help",
        },
        {
          id: "equals",
          label: "dialogs.attach.fields.equals.label",
          kind: "text",
          help: "dialogs.attach.fields.equals.help",
        },
        {
          id: "perm",
          label: "dialogs.attach.fields.perm.label",
          kind: "text",
          ltr: true,
          help: "dialogs.attach.fields.perm.help",
        },
        {
          id: "write",
          label: "dialogs.attach.fields.write.label",
          kind: "text",
          ltr: true,
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.attach.confirm.label",
        operation: attachContentTypeField,
      },
      toast: "dialogs.attach.toast",
    },
    fieldHere: {
      kind: "form",
      icon: "edit",
      title: "dialogs.fieldHere.title",
      body: "dialogs.fieldHere.body",
      fields: [
        {
          id: "label",
          label: "dialogs.fieldHere.fields.label.label",
          kind: "text",
          width: "half",
          help: "dialogs.fieldHere.fields.label.help",
          placeholder: "dialogs.fieldHere.fields.label.placeholder",
        },
        {
          id: "group",
          label: "dialogs.fieldHere.fields.group.label",
          kind: "select",
          width: "half",
          options: [
            {
              id: "general",
              label: "dialogs.fieldHere.fields.group.options.general.label",
            },
            {
              id: "contact",
              label: "dialogs.fieldHere.fields.group.options.contact.label",
            },
            {
              id: "address",
              label: "dialogs.fieldHere.fields.group.options.address.label",
            },
            {
              id: "billing",
              label: "dialogs.fieldHere.fields.group.options.billing.label",
            },
            {
              id: "preferences",
              label: "dialogs.fieldHere.fields.group.options.preferences.label",
            },
            {
              id: "internal",
              label: "dialogs.fieldHere.fields.group.options.internal.label",
            },
          ],
        },
        {
          id: "req",
          label: "dialogs.fieldHere.fields.req.label",
          kind: "toggle",
          help: "dialogs.fieldHere.fields.req.help",
        },
        {
          id: "when",
          label: "dialogs.fieldHere.fields.when.label",
          kind: "select",
          ltr: true,
          help: "dialogs.fieldHere.fields.when.help",
        },
        {
          id: "equals",
          label: "dialogs.fieldHere.fields.equals.label",
          kind: "text",
          help: "dialogs.fieldHere.fields.equals.help",
        },
        {
          id: "read",
          label: "dialogs.fieldHere.fields.read.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.fieldHere.fields.read.help",
        },
        {
          id: "write",
          label: "dialogs.fieldHere.fields.write.label",
          kind: "text",
          ltr: true,
          width: "half",
          help: "dialogs.fieldHere.fields.write.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.fieldHere.confirm.label",
        operation: updateContentTypeField,
      },
      toast: "dialogs.fieldHere.toast",
    },
    detach: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.detach.title",
      body: "dialogs.detach.body",
      callout: {
        tone: "warning",
        body: "dialogs.detach.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.detach.confirm.label",
        operation: detachContentTypeField,
      },
      toast: "dialogs.detach.toast",
    },
    deactivateType: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deactivateType.title",
      body: "dialogs.deactivateType.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deactivateType.confirm.label",
        operation: updateContentType,
      },
      toast: "dialogs.deactivateType.toast",
    },
    composedOff: {
      kind: "confirm",
      tone: "danger",
      icon: "link",
      title: "dialogs.composedOff.title",
      body: "dialogs.composedOff.body",
      confirm: {
        id: "confirm",
        label: "dialogs.composedOff.confirm.label",
        operation: updateContentType,
      },
      toast: "dialogs.composedOff.toast",
    },
    deactivateField: {
      kind: "confirm",
      title: "dialogs.deactivateField.title",
      body: "dialogs.deactivateField.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deactivateField.confirm.label",
        operation: deactivateContentField,
      },
      toast: "dialogs.deactivateField.toast",
    },
    deleteField: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteField.title",
      body: "dialogs.deleteField.body",
      callout: {
        tone: "danger",
        body: "dialogs.deleteField.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deleteField.confirm.label",
        operation: deleteContentField,
      },
      toast: "dialogs.deleteField.toast",
    },
    renameForce: {
      kind: "confirm",
      tone: "danger",
      icon: "alert",
      title: "dialogs.renameForce.title",
      body: "dialogs.renameForce.body",
      callout: {
        tone: "info",
        body: "dialogs.renameForce.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.renameForce.confirm.label",
        operation: updateContentField,
      },
      toast: "dialogs.renameForce.toast",
    },
    optionForce: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.optionForce.title",
      body: "dialogs.optionForce.body",
      callout: {
        tone: "warning",
        body: "dialogs.optionForce.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.optionForce.confirm.label",
        operation: updateContentField,
      },
      toast: "dialogs.optionForce.toast",
    },
    deleteFieldSet: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteFieldSet.title",
      body: "dialogs.deleteFieldSet.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteFieldSet.confirm.label",
        operation: deleteFieldSet,
      },
      toast: "dialogs.deleteFieldSet.toast",
    },
    fieldSetForce: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.fieldSetForce.title",
      body: "dialogs.fieldSetForce.body",
      confirm: {
        id: "confirm",
        label: "dialogs.fieldSetForce.confirm.label",
        operation: updateFieldSet,
      },
      toast: "dialogs.fieldSetForce.toast",
    },
    salePreview: {
      kind: "confirm",
      icon: "eye",
      title: "dialogs.salePreview.title",
      body: "dialogs.salePreview.body",
      confirm: {
        id: "confirm",
        label: "dialogs.salePreview.confirm.label",
        operation: setContentTypeSaleRules,
      },
      toast: "dialogs.salePreview.toast",
    },
  },
};
