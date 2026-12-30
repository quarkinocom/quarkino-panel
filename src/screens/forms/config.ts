/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createForm,
  createFormField,
  deleteForm,
  deleteFormField,
  exportFormSubmissions,
  getForm,
  getFormField,
  listFormFieldForms,
  listFormFields,
  listForms,
  listSubmissions,
  updateForm,
  updateFormField,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "forms",
  nav: "engagement.forms",
  title: "title",
  operations: [
    createForm,
    createFormField,
    deleteForm,
    deleteFormField,
    exportFormSubmissions,
    getForm,
    getFormField,
    listFormFieldForms,
    listFormFields,
    listForms,
    listSubmissions,
    updateForm,
    updateFormField,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/engagement/forms",
      actions: [
        {
          id: "form-fields",
          label: "views.list.actions.form-fields.label",
          icon: "list",
          operation: listFormFields,
          to: "view:fields",
        },
        {
          id: "new-form",
          label: "views.list.actions.new-form.label",
          icon: "plus",
          primary: true,
          operation: createForm,
          to: "view:form",
        },
      ],
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
      ],
      columns: [
        {
          id: "title",
          label: "views.list.columns.title.label",
          kind: "title",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "fields",
          label: "views.list.columns.fields.label",
          kind: "num",
        },
        {
          id: "notify",
          label: "views.list.columns.notify.label",
          kind: "code",
        },
        {
          id: "created",
          label: "views.list.columns.created.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        chips: ["status"],
        meta: ["notify"],
        end: "fields",
      },
      rowActions: [
        {
          id: "open-and-edit",
          label: "views.list.rowActions.open-and-edit.label",
          icon: "edit",
          operation: getForm,
          to: "view:edit",
        },
        {
          id: "publish",
          label: "views.list.rowActions.publish.label",
          icon: "play",
          operation: updateForm,
          to: "dialog:publish",
        },
        {
          id: "disable",
          label: "views.list.rowActions.disable.label",
          icon: "pause",
          operation: updateForm,
          to: "dialog:disable",
        },
        {
          id: "export-leads",
          label: "views.list.rowActions.export-leads.label",
          icon: "download",
          operation: exportFormSubmissions,
          to: "dialog:export",
        },
        {
          id: "see-its-leads",
          label: "views.list.rowActions.see-its-leads.label",
          icon: "inbox",
          operation: listSubmissions,
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteForm,
          to: "dialog:delete",
        },
      ],
      open: "view:edit",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "clipboard",
        action: {
          id: "new-form",
          label: "views.list.empty.action.label",
          icon: "plus",
          to: "view:form",
        },
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      path: "/engagement/forms/[id]",
      back: "list",
      actions: [
        {
          id: "export-leads",
          label: "views.edit.actions.export-leads.label",
          icon: "download",
          operation: exportFormSubmissions,
          to: "dialog:export",
        },
      ],
      editPath: "/engagement/forms/[id]",
      more: [
        {
          id: "disable",
          label: "views.edit.more.disable.label",
          icon: "pause",
          operation: updateForm,
          to: "dialog:disableUsed",
        },
        {
          id: "back-to-draft",
          label: "views.edit.more.back-to-draft.label",
          icon: "undo",
          operation: updateForm,
          toast: "views.edit.more.back-to-draft.toast",
        },
        {
          id: "delete-2",
          label: "views.edit.more.delete-2.label",
          icon: "trash",
          tone: "danger",
          operation: deleteForm,
          to: "dialog:delete",
        },
      ],
      sections: [
        {
          id: "basics",
          title: "views.edit.sections.basics.title",
          fields: [
            {
              id: "title",
              label: "views.edit.sections.basics.fields.title.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "slug",
              label: "views.edit.sections.basics.fields.slug.label",
              kind: "slug",
              required: true,
              width: "half",
              prefix: "/forms/",
              help: "views.edit.sections.basics.fields.slug.help",
            },
            {
              id: "description",
              label: "views.edit.sections.basics.fields.description.label",
              kind: "textarea",
            },
            {
              id: "status",
              label: "views.edit.sections.basics.fields.status.label",
              kind: "radio",
              options: [
                {
                  id: "draft",
                  label: "views.edit.sections.basics.fields.status.options.draft.label",
                  description: "views.edit.sections.basics.fields.status.options.draft.description",
                },
                {
                  id: "published",
                  label: "views.edit.sections.basics.fields.status.options.published.label",
                  description:
                    "views.edit.sections.basics.fields.status.options.published.description",
                },
                {
                  id: "disabled",
                  label: "views.edit.sections.basics.fields.status.options.disabled.label",
                  description:
                    "views.edit.sections.basics.fields.status.options.disabled.description",
                },
              ],
            },
          ],
        },
        {
          id: "thank-you",
          title: "views.edit.sections.thank-you.title",
          description: "views.edit.sections.thank-you.description",
          fields: [
            {
              id: "ackHeadline",
              label: "views.edit.sections.thank-you.fields.ackHeadline.label",
              kind: "text",
            },
            {
              id: "ackSubject",
              label: "views.edit.sections.thank-you.fields.ackSubject.label",
              kind: "text",
            },
            {
              id: "ackBody",
              label: "views.edit.sections.thank-you.fields.ackBody.label",
              kind: "textarea",
            },
          ],
        },
        {
          id: "notifications",
          title: "views.edit.sections.notifications.title",
          fields: [
            {
              id: "notifyEmails",
              label: "views.edit.sections.notifications.fields.notifyEmails.label",
              kind: "tags",
              help: "views.edit.sections.notifications.fields.notifyEmails.help",
            },
          ],
        },
        {
          id: "spam-trap",
          title: "views.edit.sections.spam-trap.title",
          fields: [
            {
              id: "honeypotKey",
              label: "views.edit.sections.spam-trap.fields.honeypotKey.label",
              kind: "text",
              ltr: true,
              help: "views.edit.sections.spam-trap.fields.honeypotKey.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "questions-in-this-form",
          type: "custom",
          design: "questions",
          title: "views.edit.side.questions-in-this-form.title",
          note: "views.edit.side.questions-in-this-form.note",
        },
        {
          id: "where-this-form-is-used",
          type: "custom",
          design: "uses",
          title: "views.edit.side.where-this-form-is-used.title",
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateForm,
        toast: "views.edit.submit.toast",
      },
    },
    form: {
      kind: "form",
      title: "views.form.title",
      subtitle: "views.form.subtitle",
      path: "/engagement/forms/new",
      back: "list",
      sections: [
        {
          id: "basics",
          title: "views.form.sections.basics.title",
          fields: [
            {
              id: "title",
              label: "views.form.sections.basics.fields.title.label",
              kind: "text",
              required: true,
            },
            {
              id: "slug",
              label: "views.form.sections.basics.fields.slug.label",
              kind: "slug",
              required: true,
              prefix: "/forms/",
            },
            {
              id: "description",
              label: "views.form.sections.basics.fields.description.label",
              kind: "textarea",
            },
          ],
        },
      ],
      side: [
        {
          id: "questions-are-shared",
          type: "callout",
          title: "views.form.side.questions-are-shared.title",
          tone: "info",
          body: "views.form.side.questions-are-shared.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createForm,
        toast: "views.form.submit.toast",
      },
    },
    fields: {
      kind: "list",
      title: "views.fields.title",
      subtitle: "views.fields.subtitle",
      path: "/engagement/forms/fields",
      back: "list",
      actions: [
        {
          id: "new-question",
          label: "views.fields.actions.new-question.label",
          icon: "plus",
          primary: true,
          operation: createFormField,
          to: "view:field",
        },
      ],
      filters: [
        {
          id: "type",
          label: "views.fields.filters.type.label",
        },
        {
          id: "active",
          label: "views.fields.filters.active.label",
        },
      ],
      columns: [
        {
          id: "label",
          label: "views.fields.columns.label.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.fields.columns.key.label",
          kind: "code",
        },
        {
          id: "type",
          label: "views.fields.columns.type.label",
          kind: "chip",
        },
        {
          id: "opts",
          label: "views.fields.columns.opts.label",
          kind: "num",
        },
        {
          id: "active",
          label: "views.fields.columns.active.label",
          kind: "bool",
        },
      ],
      card: {
        title: "label",
        sub: "key",
        chips: ["type"],
        end: "opts",
      },
      rowActions: [
        {
          id: "open-and-edit",
          label: "views.fields.rowActions.open-and-edit.label",
          icon: "edit",
          operation: getFormField,
          to: "view:field",
        },
        {
          id: "forms-with-this-question",
          label: "views.fields.rowActions.forms-with-this-question.label",
          icon: "clipboard",
          operation: listFormFieldForms,
          to: "dialog:fieldForms",
        },
        {
          id: "retire",
          label: "views.fields.rowActions.retire.label",
          icon: "archive",
          operation: updateFormField,
          toast: "views.fields.rowActions.retire.toast",
        },
        {
          id: "delete",
          label: "views.fields.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteFormField,
          to: "dialog:deleteField",
        },
      ],
      open: "view:field",
      empty: {
        title: "views.fields.empty.title",
        body: "views.fields.empty.body",
        icon: "list",
        action: {
          id: "new-question",
          label: "views.fields.empty.action.label",
          icon: "plus",
          to: "view:field",
        },
      },
    },
    field: {
      kind: "form",
      title: "views.field.title",
      path: "/engagement/forms/fields/new",
      back: "fields",
      actions: [
        {
          id: "forms-with-this-question",
          label: "views.field.actions.forms-with-this-question.label",
          icon: "clipboard",
          operation: listFormFieldForms,
          to: "dialog:fieldForms",
        },
      ],
      editPath: "/engagement/forms/fields/[id]",
      more: [
        {
          id: "delete-2",
          label: "views.field.more.delete-2.label",
          icon: "trash",
          tone: "danger",
          operation: deleteFormField,
          to: "dialog:deleteField",
        },
      ],
      sections: [
        {
          id: "question",
          title: "views.field.sections.question.title",
          fields: [
            {
              id: "label",
              label: "views.field.sections.question.fields.label.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "key",
              label: "views.field.sections.question.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.field.sections.question.fields.key.help",
            },
            {
              id: "type",
              label: "views.field.sections.question.fields.type.label",
              kind: "select",
              required: true,
              width: "half",
              help: "views.field.sections.question.fields.type.help",
            },
            {
              id: "placeholder",
              label: "views.field.sections.question.fields.placeholder.label",
              kind: "text",
              width: "half",
            },
            {
              id: "helpText",
              label: "views.field.sections.question.fields.helpText.label",
              kind: "text",
            },
          ],
        },
        {
          id: "options",
          title: "views.field.sections.options.title",
          description: "views.field.sections.options.description",
          fields: [
            {
              id: "options",
              label: "views.field.sections.options.fields.options.label",
              kind: "repeater",
              columns: [
                {
                  id: "label",
                  label: "views.field.sections.options.fields.options.columns.label.label",
                },
                {
                  id: "value",
                  label: "views.field.sections.options.fields.options.columns.value.label",
                },
              ],
              add: "views.field.sections.options.fields.options.add",
            },
          ],
        },
        {
          id: "rules",
          title: "views.field.sections.rules.title",
          fields: [
            {
              id: "minLength",
              label: "views.field.sections.rules.fields.minLength.label",
              kind: "number",
              width: "half",
            },
            {
              id: "maxLength",
              label: "views.field.sections.rules.fields.maxLength.label",
              kind: "number",
              width: "half",
            },
            {
              id: "uploadPolicyKey",
              label: "views.field.sections.rules.fields.uploadPolicyKey.label",
              kind: "select",
              placeholder: "views.field.sections.rules.fields.uploadPolicyKey.placeholder",
            },
            {
              id: "requiredByDefault",
              label: "views.field.sections.rules.fields.requiredByDefault.label",
              kind: "toggle",
            },
            {
              id: "isActive",
              label: "views.field.sections.rules.fields.isActive.label",
              kind: "toggle",
              help: "views.field.sections.rules.fields.isActive.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "an-edit-reaches-everywhere",
          type: "callout",
          title: "views.field.side.an-edit-reaches-everywhere.title",
          tone: "warning",
          body: "views.field.side.an-edit-reaches-everywhere.body",
          action: {
            id: "see-the-forms",
            label: "views.field.side.an-edit-reaches-everywhere.action.label",
            icon: "clipboard",
            operation: listFormFieldForms,
            to: "dialog:fieldForms",
          },
        },
      ],
      submit: {
        id: "submit",
        label: "views.field.submit.label",
        operation: updateFormField,
        toast: "views.field.submit.toast",
      },
    },
  },
  dialogs: {
    publish: {
      kind: "confirm",
      icon: "play",
      title: "dialogs.publish.title",
      body: "dialogs.publish.body",
      callout: {
        tone: "warning",
        body: "dialogs.publish.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.publish.confirm.label",
        operation: updateForm,
      },
      toast: "dialogs.publish.toast",
    },
    disable: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.disable.title",
      body: "dialogs.disable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.disable.confirm.label",
        operation: updateForm,
      },
      toast: "dialogs.disable.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteForm,
      },
      toast: "dialogs.delete.toast",
    },
    hasLeads: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.hasLeads.title",
      body: "dialogs.hasLeads.body",
      confirm: {
        id: "confirm",
        label: "dialogs.hasLeads.confirm.label",
        operation: updateForm,
      },
      toast: "dialogs.hasLeads.toast",
    },
    disableUsed: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.disableUsed.title",
      callout: {
        tone: "warning",
        body: "dialogs.disableUsed.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.disableUsed.confirm.label",
        operation: updateForm,
      },
      toast: "dialogs.disableUsed.toast",
    },
    fieldForms: {
      kind: "confirm",
      icon: "clipboard",
      title: "dialogs.fieldForms.title",
      confirm: {
        id: "confirm",
        label: "dialogs.fieldForms.confirm.label",
      },
    },
    fieldElsewhere: {
      kind: "confirm",
      tone: "danger",
      icon: "alert",
      title: "dialogs.fieldElsewhere.title",
      body: "dialogs.fieldElsewhere.body",
      confirm: {
        id: "confirm",
        label: "dialogs.fieldElsewhere.confirm.label",
        operation: updateFormField,
      },
      toast: "dialogs.fieldElsewhere.toast",
    },
    deleteField: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteField.title",
      body: "dialogs.deleteField.body",
      callout: {
        tone: "info",
        body: "dialogs.deleteField.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.deleteField.confirm.label",
        operation: deleteFormField,
      },
      toast: "dialogs.deleteField.toast",
    },
    export: {
      kind: "confirm",
      icon: "download",
      title: "dialogs.export.title",
      body: "dialogs.export.body",
      callout: {
        tone: "info",
        body: "dialogs.export.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.export.confirm.label",
        operation: exportFormSubmissions,
      },
      toast: "dialogs.export.toast",
    },
  },
};
