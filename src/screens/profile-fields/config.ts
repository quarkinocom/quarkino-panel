/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createProfileField,
  deactivateProfileField,
  deleteProfileField,
  getProfileField,
  listProfileFields,
  updateProfileField,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "profile-fields",
  nav: "people.profile_fields",
  title: "title",
  operations: [
    createProfileField,
    deactivateProfileField,
    deleteProfileField,
    getProfileField,
    listProfileFields,
    updateProfileField,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/people/profile-fields",
      actions: [
        {
          id: "new-field",
          label: "views.list.actions.new-field.label",
          icon: "plus",
          primary: true,
          operation: createProfileField,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "switched-off",
          label: "views.list.filters.switched-off.label",
        },
        {
          id: "created",
          label: "views.list.filters.created.label",
        },
      ],
      columns: [
        {
          id: "label",
          label: "views.list.columns.label.label",
          kind: "title",
        },
        {
          id: "type",
          label: "views.list.columns.type.label",
          kind: "chip",
        },
        {
          id: "where",
          label: "views.list.columns.where.label",
          kind: "chips",
        },
        {
          id: "req",
          label: "views.list.columns.req.label",
          kind: "text",
        },
        {
          id: "uniq",
          label: "views.list.columns.uniq.label",
          kind: "bool",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
      ],
      card: {
        title: "label",
        chips: ["status"],
        meta: ["type", "req"],
      },
      rowActions: [
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: getProfileField,
          to: "view:edit",
        },
        {
          id: "switch-off",
          label: "views.list.rowActions.switch-off.label",
          icon: "eyeOff",
          operation: deactivateProfileField,
          to: "dialog:deactivate",
        },
        {
          id: "switch-back-on",
          label: "views.list.rowActions.switch-back-on.label",
          icon: "eye",
          operation: updateProfileField,
          toast: "views.list.rowActions.switch-back-on.toast",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteProfileField,
          to: "dialog:delete",
        },
      ],
      open: "view:edit",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "idCard",
        action: {
          id: "new-field",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/people/profile-fields/new",
      back: "list",
      sections: [
        {
          id: "the-question",
          title: "views.form.sections.the-question.title",
          fields: [
            {
              id: "label",
              label: "views.form.sections.the-question.fields.label.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.the-question.fields.label.help",
            },
            {
              id: "key",
              label: "views.form.sections.the-question.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.the-question.fields.key.help",
            },
            {
              id: "type",
              label: "views.form.sections.the-question.fields.type.label",
              kind: "select",
              required: true,
              width: "half",
              options: [
                {
                  id: "text",
                  label: "views.form.sections.the-question.fields.type.options.text.label",
                },
                {
                  id: "long-text",
                  label: "views.form.sections.the-question.fields.type.options.long-text.label",
                },
                {
                  id: "number",
                  label: "views.form.sections.the-question.fields.type.options.number.label",
                },
                {
                  id: "yes-no",
                  label: "views.form.sections.the-question.fields.type.options.yes-no.label",
                },
                {
                  id: "date",
                  label: "views.form.sections.the-question.fields.type.options.date.label",
                },
                {
                  id: "select",
                  label: "views.form.sections.the-question.fields.type.options.select.label",
                },
                {
                  id: "multi-select",
                  label: "views.form.sections.the-question.fields.type.options.multi-select.label",
                },
                {
                  id: "email",
                  label: "views.form.sections.the-question.fields.type.options.email.label",
                },
                {
                  id: "phone",
                  label: "views.form.sections.the-question.fields.type.options.phone.label",
                },
                {
                  id: "url",
                  label: "views.form.sections.the-question.fields.type.options.url.label",
                },
                {
                  id: "image",
                  label: "views.form.sections.the-question.fields.type.options.image.label",
                },
                {
                  id: "file",
                  label: "views.form.sections.the-question.fields.type.options.file.label",
                },
              ],
            },
            {
              id: "group",
              label: "views.form.sections.the-question.fields.group.label",
              kind: "text",
              ltr: true,
              width: "half",
              help: "views.form.sections.the-question.fields.group.help",
              placeholder: "views.form.sections.the-question.fields.group.placeholder",
            },
            {
              id: "help",
              label: "views.form.sections.the-question.fields.help.label",
              kind: "textarea",
            },
            {
              id: "ph",
              label: "views.form.sections.the-question.fields.ph.label",
              kind: "text",
              width: "half",
            },
            {
              id: "order",
              label: "views.form.sections.the-question.fields.order.label",
              kind: "number",
              width: "half",
            },
          ],
        },
        {
          id: "type-settings",
          title: "views.form.sections.type-settings.title",
          description: "views.form.sections.type-settings.description",
          fields: [
            {
              id: "minLength",
              label: "views.form.sections.type-settings.fields.minLength.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.type-settings.fields.minLength.help",
            },
            {
              id: "maxLength",
              label: "views.form.sections.type-settings.fields.maxLength.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.type-settings.fields.maxLength.help",
            },
            {
              id: "pattern",
              label: "views.form.sections.type-settings.fields.pattern.label",
              kind: "text",
              ltr: true,
              help: "views.form.sections.type-settings.fields.pattern.help",
              placeholder: "views.form.sections.type-settings.fields.pattern.placeholder",
            },
            {
              id: "min",
              label: "views.form.sections.type-settings.fields.min.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.type-settings.fields.min.help",
            },
            {
              id: "max",
              label: "views.form.sections.type-settings.fields.max.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.type-settings.fields.max.help",
            },
            {
              id: "integer",
              label: "views.form.sections.type-settings.fields.integer.label",
              kind: "toggle",
              help: "views.form.sections.type-settings.fields.integer.help",
            },
            {
              id: "options",
              label: "views.form.sections.type-settings.fields.options.label",
              kind: "repeater",
              required: true,
              help: "views.form.sections.type-settings.fields.options.help",
              columns: [
                {
                  id: "label-people-see",
                  label:
                    "views.form.sections.type-settings.fields.options.columns.label-people-see.label",
                },
                {
                  id: "stored-value",
                  label:
                    "views.form.sections.type-settings.fields.options.columns.stored-value.label",
                },
              ],
              add: "views.form.sections.type-settings.fields.options.add",
            },
            {
              id: "upload",
              label: "views.form.sections.type-settings.fields.upload.label",
              kind: "select",
              help: "views.form.sections.type-settings.fields.upload.help",
            },
          ],
        },
        {
          id: "of-whom-and-where",
          title: "views.form.sections.of-whom-and-where.title",
          fields: [
            {
              id: "surfaces",
              label: "views.form.sections.of-whom-and-where.fields.surfaces.label",
              kind: "checks",
              help: "views.form.sections.of-whom-and-where.fields.surfaces.help",
              options: [
                {
                  id: "the-person-s-own-profile-form-on-the-site",
                  label:
                    "views.form.sections.of-whom-and-where.fields.surfaces.options.the-person-s-own-profile-form-on-the-site.label",
                },
                {
                  id: "the-admin-panel",
                  label:
                    "views.form.sections.of-whom-and-where.fields.surfaces.options.the-admin-panel.label",
                },
              ],
            },
            {
              id: "roles",
              label: "views.form.sections.of-whom-and-where.fields.roles.label",
              kind: "multiselect",
              placeholder: "views.form.sections.of-whom-and-where.fields.roles.placeholder",
            },
            {
              id: "required",
              label: "views.form.sections.of-whom-and-where.fields.required.label",
              kind: "toggle",
              help: "views.form.sections.of-whom-and-where.fields.required.help",
            },
            {
              id: "reqRoles",
              label: "views.form.sections.of-whom-and-where.fields.reqRoles.label",
              kind: "multiselect",
            },
          ],
        },
        {
          id: "search-and-uniqueness",
          title: "views.form.sections.search-and-uniqueness.title",
          fields: [
            {
              id: "unique",
              label: "views.form.sections.search-and-uniqueness.fields.unique.label",
              kind: "toggle",
              help: "views.form.sections.search-and-uniqueness.fields.unique.help",
            },
            {
              id: "search",
              label: "views.form.sections.search-and-uniqueness.fields.search.label",
              kind: "toggle",
            },
          ],
        },
      ],
      side: [
        {
          id: "the-person-sees-every-answer",
          type: "callout",
          title: "views.form.side.the-person-sees-every-answer.title",
          tone: "warning",
          body: "views.form.side.the-person-sees-every-answer.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createProfileField,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/people/profile-fields/[id]/edit",
      back: "list",
      editPath: "/people/profile-fields/[id]/edit",
      sections: [
        {
          id: "the-question",
          title: "views.edit.sections.the-question.title",
          fields: [
            {
              id: "key",
              label: "views.edit.sections.the-question.fields.key.label",
              kind: "readonly",
              help: "views.edit.sections.the-question.fields.key.help",
            },
            {
              id: "label",
              label: "views.edit.sections.the-question.fields.label.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "type",
              label: "views.edit.sections.the-question.fields.type.label",
              kind: "select",
              width: "half",
            },
            {
              id: "help",
              label: "views.edit.sections.the-question.fields.help.label",
              kind: "textarea",
            },
            {
              id: "group",
              label: "views.edit.sections.the-question.fields.group.label",
              kind: "text",
              ltr: true,
              width: "half",
            },
            {
              id: "order",
              label: "views.edit.sections.the-question.fields.order.label",
              kind: "number",
              width: "half",
            },
          ],
        },
        {
          id: "type-settings",
          title: "views.edit.sections.type-settings.title",
          description: "views.edit.sections.type-settings.description",
          fields: [
            {
              id: "minLength",
              label: "views.edit.sections.type-settings.fields.minLength.label",
              kind: "number",
              width: "half",
              help: "views.edit.sections.type-settings.fields.minLength.help",
            },
            {
              id: "maxLength",
              label: "views.edit.sections.type-settings.fields.maxLength.label",
              kind: "number",
              width: "half",
              help: "views.edit.sections.type-settings.fields.maxLength.help",
            },
            {
              id: "pattern",
              label: "views.edit.sections.type-settings.fields.pattern.label",
              kind: "text",
              ltr: true,
              help: "views.edit.sections.type-settings.fields.pattern.help",
              placeholder: "views.edit.sections.type-settings.fields.pattern.placeholder",
            },
            {
              id: "min",
              label: "views.edit.sections.type-settings.fields.min.label",
              kind: "number",
              width: "half",
              help: "views.edit.sections.type-settings.fields.min.help",
            },
            {
              id: "max",
              label: "views.edit.sections.type-settings.fields.max.label",
              kind: "number",
              width: "half",
              help: "views.edit.sections.type-settings.fields.max.help",
            },
            {
              id: "integer",
              label: "views.edit.sections.type-settings.fields.integer.label",
              kind: "toggle",
              help: "views.edit.sections.type-settings.fields.integer.help",
            },
            {
              id: "options",
              label: "views.edit.sections.type-settings.fields.options.label",
              kind: "repeater",
              required: true,
              help: "views.edit.sections.type-settings.fields.options.help",
              columns: [
                {
                  id: "label-people-see",
                  label:
                    "views.edit.sections.type-settings.fields.options.columns.label-people-see.label",
                },
                {
                  id: "stored-value",
                  label:
                    "views.edit.sections.type-settings.fields.options.columns.stored-value.label",
                },
              ],
              add: "views.edit.sections.type-settings.fields.options.add",
            },
            {
              id: "upload",
              label: "views.edit.sections.type-settings.fields.upload.label",
              kind: "select",
              help: "views.edit.sections.type-settings.fields.upload.help",
            },
          ],
        },
        {
          id: "of-whom-and-where",
          title: "views.edit.sections.of-whom-and-where.title",
          fields: [
            {
              id: "surfaces",
              label: "views.edit.sections.of-whom-and-where.fields.surfaces.label",
              kind: "checks",
              options: [
                {
                  id: "the-person-s-own-profile-form-on-the-site",
                  label:
                    "views.edit.sections.of-whom-and-where.fields.surfaces.options.the-person-s-own-profile-form-on-the-site.label",
                },
                {
                  id: "the-admin-panel",
                  label:
                    "views.edit.sections.of-whom-and-where.fields.surfaces.options.the-admin-panel.label",
                },
              ],
            },
            {
              id: "roles",
              label: "views.edit.sections.of-whom-and-where.fields.roles.label",
              kind: "multiselect",
            },
            {
              id: "required",
              label: "views.edit.sections.of-whom-and-where.fields.required.label",
              kind: "toggle",
            },
            {
              id: "reqRoles",
              label: "views.edit.sections.of-whom-and-where.fields.reqRoles.label",
              kind: "multiselect",
            },
            {
              id: "unique",
              label: "views.edit.sections.of-whom-and-where.fields.unique.label",
              kind: "toggle",
            },
            {
              id: "search",
              label: "views.edit.sections.of-whom-and-where.fields.search.label",
              kind: "toggle",
            },
            {
              id: "active",
              label: "views.edit.sections.of-whom-and-where.fields.active.label",
              kind: "toggle",
              help: "views.edit.sections.of-whom-and-where.fields.active.help",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateProfileField,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    deactivate: {
      kind: "confirm",
      icon: "eyeOff",
      title: "dialogs.deactivate.title",
      body: "dialogs.deactivate.body",
      callout: {
        tone: "info",
        body: "dialogs.deactivate.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deactivate.confirm.label",
        operation: deactivateProfileField,
      },
      toast: "dialogs.deactivate.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deactivateProfileField,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
