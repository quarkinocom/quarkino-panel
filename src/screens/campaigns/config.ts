/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "campaigns",
  nav: "commerce.campaigns",
  title: "title",
  operations: [createCampaign, deleteCampaign, getCampaign, listCampaigns, updateCampaign],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/campaigns",
      actions: [
        {
          id: "new-campaign",
          label: "views.list.actions.new-campaign.label",
          icon: "plus",
          primary: true,
          operation: createCampaign,
          to: "view:form",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "state",
          label: "views.list.filters.state.label",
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
          id: "off",
          label: "views.list.columns.off.label",
          kind: "text",
        },
        {
          id: "scope",
          label: "views.list.columns.scope.label",
          kind: "text",
        },
        {
          id: "when",
          label: "views.list.columns.when.label",
          kind: "date",
        },
        {
          id: "prio",
          label: "views.list.columns.prio.label",
          kind: "num",
        },
        {
          id: "stack",
          label: "views.list.columns.stack.label",
          kind: "bool",
        },
        {
          id: "status",
          label: "views.list.columns.status.label",
          kind: "chip",
        },
        {
          id: "on",
          label: "views.list.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "off",
        chips: ["status"],
        meta: ["scope", "when"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getCampaign,
          to: "view:edit",
        },
        {
          id: "edit",
          label: "views.list.rowActions.edit.label",
          icon: "edit",
          operation: updateCampaign,
          to: "view:edit",
        },
        {
          id: "stop-now",
          label: "views.list.rowActions.stop-now.label",
          icon: "pause",
          operation: updateCampaign,
          to: "dialog:stop",
        },
        {
          id: "switch-on",
          label: "views.list.rowActions.switch-on.label",
          icon: "play",
          operation: updateCampaign,
          toast: "views.list.rowActions.switch-on.toast",
        },
        {
          id: "copy-as-a-new-campaign",
          label: "views.list.rowActions.copy-as-a-new-campaign.label",
          icon: "copy",
          operation: createCampaign,
          to: "view:form",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteCampaign,
          to: "dialog:delete",
        },
      ],
      open: "view:edit",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "megaphone",
        action: {
          id: "new-campaign",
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
      path: "/commerce/campaigns/new",
      back: "list",
      sections: [
        {
          id: "name-and-badge",
          title: "views.form.sections.name-and-badge.title",
          fields: [
            {
              id: "name",
              label: "views.form.sections.name-and-badge.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
              help: "views.form.sections.name-and-badge.fields.name.help",
            },
            {
              id: "key",
              label: "views.form.sections.name-and-badge.fields.key.label",
              kind: "text",
              required: true,
              ltr: true,
              width: "half",
              help: "views.form.sections.name-and-badge.fields.key.help",
            },
            {
              id: "badge",
              label: "views.form.sections.name-and-badge.fields.badge.label",
              kind: "text",
              help: "views.form.sections.name-and-badge.fields.badge.help",
              placeholder: "views.form.sections.name-and-badge.fields.badge.placeholder",
            },
          ],
        },
        {
          id: "how-much",
          title: "views.form.sections.how-much.title",
          fields: [
            {
              id: "kind",
              label: "views.form.sections.how-much.fields.kind.label",
              kind: "radio",
              options: [
                {
                  id: "percent-off",
                  label: "views.form.sections.how-much.fields.kind.options.percent-off.label",
                  description:
                    "views.form.sections.how-much.fields.kind.options.percent-off.description",
                },
                {
                  id: "fixed-amount-off",
                  label: "views.form.sections.how-much.fields.kind.options.fixed-amount-off.label",
                  description:
                    "views.form.sections.how-much.fields.kind.options.fixed-amount-off.description",
                },
                {
                  id: "price-override",
                  label: "views.form.sections.how-much.fields.kind.options.price-override.label",
                  description:
                    "views.form.sections.how-much.fields.kind.options.price-override.description",
                },
              ],
            },
            {
              id: "value",
              label: "views.form.sections.how-much.fields.value.label",
              kind: "number",
              required: true,
              width: "half",
              help: "views.form.sections.how-much.fields.value.help",
            },
            {
              id: "currency",
              label: "views.form.sections.how-much.fields.currency.label",
              kind: "select",
              width: "half",
              help: "views.form.sections.how-much.fields.currency.help",
            },
          ],
        },
        {
          id: "on-what",
          title: "views.form.sections.on-what.title",
          fields: [
            {
              id: "scope",
              label: "views.form.sections.on-what.fields.scope.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "everything",
                  label: "views.form.sections.on-what.fields.scope.options.everything.label",
                },
                {
                  id: "content-type",
                  label: "views.form.sections.on-what.fields.scope.options.content-type.label",
                },
                {
                  id: "term",
                  label: "views.form.sections.on-what.fields.scope.options.term.label",
                },
                {
                  id: "specific-entries",
                  label: "views.form.sections.on-what.fields.scope.options.specific-entries.label",
                },
                {
                  id: "price-list",
                  label: "views.form.sections.on-what.fields.scope.options.price-list.label",
                },
              ],
            },
            {
              id: "targets",
              label: "views.form.sections.on-what.fields.targets.label",
              kind: "multiselect",
              width: "half",
              help: "views.form.sections.on-what.fields.targets.help",
            },
            {
              id: "target-types",
              label: "views.form.sections.on-what.fields.target-types.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.form.sections.on-what.fields.target-types.help",
            },
            {
              id: "target-entries",
              label: "views.form.sections.on-what.fields.target-entries.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.form.sections.on-what.fields.target-entries.help",
            },
            {
              id: "target-lists",
              label: "views.form.sections.on-what.fields.target-lists.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.form.sections.on-what.fields.target-lists.help",
            },
          ],
        },
        {
          id: "when",
          title: "views.form.sections.when.title",
          description: "views.form.sections.when.description",
          fields: [
            {
              id: "start",
              label: "views.form.sections.when.fields.start.label",
              kind: "datetime",
              width: "half",
              help: "views.form.sections.when.fields.start.help",
            },
            {
              id: "end",
              label: "views.form.sections.when.fields.end.label",
              kind: "datetime",
              width: "half",
              help: "views.form.sections.when.fields.end.help",
            },
          ],
        },
        {
          id: "priority-and-stacking",
          title: "views.form.sections.priority-and-stacking.title",
          fields: [
            {
              id: "prio",
              label: "views.form.sections.priority-and-stacking.fields.prio.label",
              kind: "number",
              width: "half",
              help: "views.form.sections.priority-and-stacking.fields.prio.help",
            },
            {
              id: "stack",
              label: "views.form.sections.priority-and-stacking.fields.stack.label",
              kind: "toggle",
              help: "views.form.sections.priority-and-stacking.fields.stack.help",
            },
            {
              id: "on",
              label: "views.form.sections.priority-and-stacking.fields.on.label",
              kind: "toggle",
              help: "views.form.sections.priority-and-stacking.fields.on.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "how-they-combine",
          type: "callout",
          title: "views.form.side.how-they-combine.title",
          tone: "info",
          body: "views.form.side.how-they-combine.body",
        },
        {
          id: "no-preview",
          type: "callout",
          title: "views.form.side.no-preview.title",
          tone: "warning",
          body: "views.form.side.no-preview.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.form.submit.label",
        operation: createCampaign,
        toast: "views.form.submit.toast",
      },
    },
    edit: {
      kind: "form",
      title: "views.edit.title",
      subtitle: "views.edit.subtitle",
      path: "/commerce/campaigns/[id]/edit",
      back: "list",
      editPath: "/commerce/campaigns/[id]/edit",
      sections: [
        {
          id: "name-and-badge",
          title: "views.edit.sections.name-and-badge.title",
          fields: [
            {
              id: "name",
              label: "views.edit.sections.name-and-badge.fields.name.label",
              kind: "text",
              width: "half",
            },
            {
              id: "key",
              label: "views.edit.sections.name-and-badge.fields.key.label",
              kind: "readonly",
              width: "half",
              help: "views.edit.sections.name-and-badge.fields.key.help",
            },
            {
              id: "badge",
              label: "views.edit.sections.name-and-badge.fields.badge.label",
              kind: "text",
            },
          ],
        },
        {
          id: "how-much-on-what",
          title: "views.edit.sections.how-much-on-what.title",
          fields: [
            {
              id: "kind",
              label: "views.edit.sections.how-much-on-what.fields.kind.label",
              kind: "select",
              width: "half",
            },
            {
              id: "value",
              label: "views.edit.sections.how-much-on-what.fields.value.label",
              kind: "number",
              width: "half",
            },
            {
              id: "scope",
              label: "views.edit.sections.how-much-on-what.fields.scope.label",
              kind: "select",
              width: "half",
            },
            {
              id: "targets",
              label: "views.edit.sections.how-much-on-what.fields.targets.label",
              kind: "multiselect",
              width: "half",
              help: "views.edit.sections.how-much-on-what.fields.targets.help",
            },
            {
              id: "target-types",
              label: "views.edit.sections.how-much-on-what.fields.target-types.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.edit.sections.how-much-on-what.fields.target-types.help",
            },
            {
              id: "target-entries",
              label: "views.edit.sections.how-much-on-what.fields.target-entries.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.edit.sections.how-much-on-what.fields.target-entries.help",
            },
            {
              id: "target-lists",
              label: "views.edit.sections.how-much-on-what.fields.target-lists.label",
              kind: "multiselect",
              required: true,
              width: "half",
              help: "views.edit.sections.how-much-on-what.fields.target-lists.help",
            },
          ],
        },
        {
          id: "time-priority",
          title: "views.edit.sections.time-priority.title",
          fields: [
            {
              id: "start",
              label: "views.edit.sections.time-priority.fields.start.label",
              kind: "datetime",
              width: "half",
            },
            {
              id: "end",
              label: "views.edit.sections.time-priority.fields.end.label",
              kind: "datetime",
              width: "half",
              help: "views.edit.sections.time-priority.fields.end.help",
            },
            {
              id: "prio",
              label: "views.edit.sections.time-priority.fields.prio.label",
              kind: "number",
              width: "half",
            },
            {
              id: "stack",
              label: "views.edit.sections.time-priority.fields.stack.label",
              kind: "toggle",
              help: "views.edit.sections.time-priority.fields.stack.help",
            },
            {
              id: "on",
              label: "views.edit.sections.time-priority.fields.on.label",
              kind: "toggle",
              help: "views.edit.sections.time-priority.fields.on.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "this-campaign-is-on-prices-right-now",
          type: "callout",
          title: "views.edit.side.this-campaign-is-on-prices-right-now.title",
          tone: "warning",
          body: "views.edit.side.this-campaign-is-on-prices-right-now.body",
        },
        {
          id: "history",
          type: "timeline",
          title: "views.edit.side.history.title",
          note: "views.edit.side.history.note",
        },
      ],
      submit: {
        id: "submit",
        label: "views.edit.submit.label",
        operation: updateCampaign,
        toast: "views.edit.submit.toast",
      },
    },
  },
  dialogs: {
    stop: {
      kind: "confirm",
      icon: "pause",
      title: "dialogs.stop.title",
      body: "dialogs.stop.body",
      confirm: {
        id: "confirm",
        label: "dialogs.stop.confirm.label",
        operation: updateCampaign,
      },
      toast: "dialogs.stop.toast",
    },
    delete: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      callout: {
        tone: "info",
        body: "dialogs.delete.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteCampaign,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
