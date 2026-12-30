/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createHelpdeskWidget,
  getHelpdeskDepartmentSettings,
  getHelpdeskWidget,
  listHelpdeskOperators,
  listHelpdeskWidgets,
  putHelpdeskDepartmentSettings,
  putHelpdeskOperatorChatLimit,
  revokeHelpdeskWidget,
  rotateHelpdeskWidgetSecret,
  updateHelpdeskWidget,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "helpdesk-settings",
  nav: "engagement.helpdesk_settings",
  title: "title",
  operations: [
    createHelpdeskWidget,
    getHelpdeskDepartmentSettings,
    getHelpdeskWidget,
    listHelpdeskOperators,
    listHelpdeskWidgets,
    putHelpdeskDepartmentSettings,
    putHelpdeskOperatorChatLimit,
    revokeHelpdeskWidget,
    rotateHelpdeskWidgetSecret,
    updateHelpdeskWidget,
  ],
  views: {
    teams: {
      kind: "list",
      title: "views.teams.title",
      path: "/engagement/helpdesk/settings",
      search: "views.teams.search",
      columns: [
        {
          id: "name",
          label: "views.teams.columns.name.label",
          kind: "title",
        },
        {
          id: "active",
          label: "views.teams.columns.active.label",
          kind: "chip",
        },
      ],
      card: {
        title: "name",
        chips: ["active"],
      },
      rowActions: [
        {
          id: "queue-settings",
          label: "views.teams.rowActions.queue-settings.label",
          icon: "settings",
          operation: getHelpdeskDepartmentSettings,
          to: "view:team",
        },
        {
          id: "agents-limits",
          label: "views.teams.rowActions.agents-limits.label",
          icon: "users",
          operation: listHelpdeskOperators,
          to: "view:agents",
        },
      ],
      open: "view:team",
      empty: {
        title: "views.teams.empty.title",
        body: "views.teams.empty.body",
        icon: "users",
      },
    },
    team: {
      kind: "form",
      title: "views.team.title",
      path: "/engagement/helpdesk/settings/teams/[id]",
      back: "teams",
      editPath: "/engagement/helpdesk/settings/teams/[id]",
      sections: [
        {
          id: "how-the-queue-is-shared",
          title: "views.team.sections.how-the-queue-is-shared.title",
          fields: [
            {
              id: "routingStrategy",
              label: "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.label",
              kind: "radio",
              options: [
                {
                  id: "by-hand",
                  label:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.by-hand.label",
                  description:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.by-hand.description",
                },
                {
                  id: "in-turn",
                  label:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.in-turn.label",
                  description:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.in-turn.description",
                },
                {
                  id: "fewest-first",
                  label:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.fewest-first.label",
                  description:
                    "views.team.sections.how-the-queue-is-shared.fields.routingStrategy.options.fewest-first.description",
                },
              ],
            },
          ],
        },
        {
          id: "live-chat-hours",
          title: "views.team.sections.live-chat-hours.title",
          description: "views.team.sections.live-chat-hours.description",
          fields: [
            {
              id: "tz",
              label: "views.team.sections.live-chat-hours.fields.tz.label",
              kind: "select",
            },
            {
              id: "weekly",
              label: "views.team.sections.live-chat-hours.fields.weekly.label",
              kind: "repeater",
              columns: [
                {
                  id: "day",
                  label: "views.team.sections.live-chat-hours.fields.weekly.columns.day.label",
                },
                {
                  id: "hours",
                  label: "views.team.sections.live-chat-hours.fields.weekly.columns.hours.label",
                },
              ],
              add: "views.team.sections.live-chat-hours.fields.weekly.add",
            },
            {
              id: "holidays",
              label: "views.team.sections.live-chat-hours.fields.holidays.label",
              kind: "repeater",
              columns: [
                {
                  id: "date",
                  label: "views.team.sections.live-chat-hours.fields.holidays.columns.date.label",
                },
                {
                  id: "hours",
                  label: "views.team.sections.live-chat-hours.fields.holidays.columns.hours.label",
                },
              ],
              add: "views.team.sections.live-chat-hours.fields.holidays.add",
            },
          ],
        },
        {
          id: "how-much-at-once",
          title: "views.team.sections.how-much-at-once.title",
          fields: [
            {
              id: "maxQueueLength",
              label: "views.team.sections.how-much-at-once.fields.maxQueueLength.label",
              kind: "number",
              width: "half",
              help: "views.team.sections.how-much-at-once.fields.maxQueueLength.help",
            },
            {
              id: "maxConcurrentChats",
              label: "views.team.sections.how-much-at-once.fields.maxConcurrentChats.label",
              kind: "number",
              width: "half",
              help: "views.team.sections.how-much-at-once.fields.maxConcurrentChats.help",
              placeholder:
                "views.team.sections.how-much-at-once.fields.maxConcurrentChats.placeholder",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.team.submit.label",
        operation: putHelpdeskDepartmentSettings,
        toast: "views.team.submit.toast",
      },
    },
    agents: {
      kind: "list",
      title: "views.agents.title",
      path: "/engagement/helpdesk/settings/teams/[id]/agents",
      back: "teams",
      columns: [
        {
          id: "name",
          label: "views.agents.columns.name.label",
          kind: "person",
        },
        {
          id: "st",
          label: "views.agents.columns.st.label",
          kind: "chip",
        },
        {
          id: "load",
          label: "views.agents.columns.load.label",
          kind: "num",
        },
        {
          id: "limit",
          label: "views.agents.columns.limit.label",
          kind: "num",
        },
        {
          id: "src",
          label: "views.agents.columns.src.label",
          kind: "text",
        },
      ],
      card: {
        title: "name",
        sub: "src",
        chips: ["st"],
        end: "limit",
      },
      rowActions: [
        {
          id: "change-the-limit",
          label: "views.agents.rowActions.change-the-limit.label",
          icon: "edit",
          operation: putHelpdeskOperatorChatLimit,
          to: "dialog:limit",
        },
      ],
      open: "dialog:limit",
      callout: {
        tone: "info",
        body: "views.agents.callout.body",
      },
      empty: {
        title: "views.agents.empty.title",
        body: "views.agents.empty.body",
        icon: "users",
      },
    },
    widgets: {
      kind: "list",
      title: "views.widgets.title",
      path: "/engagement/helpdesk/settings/widgets",
      actions: [
        {
          id: "new-widget",
          label: "views.widgets.actions.new-widget.label",
          icon: "plus",
          primary: true,
          operation: createHelpdeskWidget,
          to: "view:widgetForm",
        },
      ],
      search: "views.widgets.search",
      filters: [
        {
          id: "state",
          label: "views.widgets.filters.state.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.widgets.columns.name.label",
          kind: "title",
        },
        {
          id: "sites",
          label: "views.widgets.columns.sites.label",
          kind: "text",
        },
        {
          id: "id",
          label: "views.widgets.columns.id.label",
          kind: "text",
        },
        {
          id: "state",
          label: "views.widgets.columns.state.label",
          kind: "chip",
        },
      ],
      card: {
        title: "name",
        sub: "sites",
        chips: ["state"],
        meta: ["id"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.widgets.rowActions.open.label",
          icon: "eye",
          operation: getHelpdeskWidget,
          to: "view:widget",
        },
        {
          id: "edit",
          label: "views.widgets.rowActions.edit.label",
          icon: "edit",
          operation: updateHelpdeskWidget,
          to: "view:widgetForm",
        },
        {
          id: "switch-off",
          label: "views.widgets.rowActions.switch-off.label",
          icon: "eye",
          operation: updateHelpdeskWidget,
          to: "dialog:off",
        },
        {
          id: "switch-on",
          label: "views.widgets.rowActions.switch-on.label",
          icon: "eye",
          operation: updateHelpdeskWidget,
          toast: "views.widgets.rowActions.switch-on.toast",
        },
      ],
      open: "view:widget",
      empty: {
        title: "views.widgets.empty.title",
        body: "views.widgets.empty.body",
        icon: "message",
        action: {
          id: "new-widget",
          label: "views.widgets.empty.action.label",
          primary: true,
          to: "view:widgetForm",
        },
      },
    },
    widget: {
      kind: "detail",
      title: "title",
      path: "/engagement/helpdesk/settings/widgets/[id]",
      back: "widgets",
      actions: [
        {
          id: "edit",
          label: "views.widget.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateHelpdeskWidget,
          to: "view:widgetForm",
        },
      ],
      more: [
        {
          id: "switch-off",
          label: "views.widget.more.switch-off.label",
          icon: "eye",
          operation: updateHelpdeskWidget,
          to: "dialog:off",
        },
        {
          id: "switch-on",
          label: "views.widget.more.switch-on.label",
          icon: "eye",
          operation: updateHelpdeskWidget,
          toast: "views.widget.more.switch-on.toast",
        },
        {
          id: "revoke",
          label: "views.widget.more.revoke.label",
          icon: "ban",
          tone: "danger",
          operation: revokeHelpdeskWidget,
          to: "dialog:revoke",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.widget.callout.title",
        tone: "warning",
        body: "views.widget.callout.body",
      },
      tabs: [
        {
          id: "install",
          label: "views.widget.tabs.install.label",
          main: [
            {
              id: "what-the-site-needs",
              type: "list",
              title: "views.widget.tabs.install.main.what-the-site-needs.title",
              items: [
                {
                  id: "widget-key",
                  label:
                    "views.widget.tabs.install.main.what-the-site-needs.items.widget-key.label",
                  description:
                    "views.widget.tabs.install.main.what-the-site-needs.items.widget-key.description",
                  icon: "key",
                  action: {
                    id: "copy",
                    label:
                      "views.widget.tabs.install.main.what-the-site-needs.items.widget-key.action.label",
                    toast:
                      "views.widget.tabs.install.main.what-the-site-needs.items.widget-key.action.toast",
                  },
                },
                {
                  id: "api-address",
                  label:
                    "views.widget.tabs.install.main.what-the-site-needs.items.api-address.label",
                  description:
                    "views.widget.tabs.install.main.what-the-site-needs.items.api-address.description",
                  icon: "link",
                  action: {
                    id: "copy",
                    label:
                      "views.widget.tabs.install.main.what-the-site-needs.items.api-address.action.label",
                    toast:
                      "views.widget.tabs.install.main.what-the-site-needs.items.api-address.action.toast",
                  },
                },
                {
                  id: "example-of-using-the-api",
                  label:
                    "views.widget.tabs.install.main.what-the-site-needs.items.example-of-using-the-api.label",
                  description:
                    "views.widget.tabs.install.main.what-the-site-needs.items.example-of-using-the-api.description",
                  icon: "external",
                  action: {
                    id: "open",
                    label:
                      "views.widget.tabs.install.main.what-the-site-needs.items.example-of-using-the-api.action.label",
                    toast:
                      "views.widget.tabs.install.main.what-the-site-needs.items.example-of-using-the-api.action.toast",
                  },
                },
              ],
            },
            {
              id: "details",
              type: "fields",
              title: "views.widget.tabs.install.main.details.title",
              rows: [
                {
                  id: "who-the-visitor-is",
                  label: "views.widget.tabs.install.main.details.rows.who-the-visitor-is.label",
                  kind: "text",
                },
                {
                  id: "sites",
                  label: "views.widget.tabs.install.main.details.rows.sites.label",
                  kind: "code",
                },
                {
                  id: "teams",
                  label: "views.widget.tabs.install.main.details.rows.teams.label",
                  kind: "text",
                },
                {
                  id: "when-nobody-is-there",
                  label: "views.widget.tabs.install.main.details.rows.when-nobody-is-there.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "signing-secret",
              type: "fields",
              title: "views.widget.tabs.install.side.signing-secret.title",
              actions: [
                {
                  id: "make-a-new-one",
                  label:
                    "views.widget.tabs.install.side.signing-secret.actions.make-a-new-one.label",
                  icon: "key",
                  operation: rotateHelpdeskWidgetSecret,
                  to: "dialog:rotate",
                },
              ],
              rows: [
                {
                  id: "state",
                  label: "views.widget.tabs.install.side.signing-secret.rows.state.label",
                  kind: "chip",
                },
                {
                  id: "since",
                  label: "views.widget.tabs.install.side.signing-secret.rows.since.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "text",
              type: "custom",
              design: "text",
            },
          ],
        },
      ],
    },
    widgetForm: {
      kind: "form",
      title: "views.widgetForm.title",
      path: "/engagement/helpdesk/settings/widgets/new",
      back: "widgets",
      editPath: "/engagement/helpdesk/settings/widgets/[id]/edit",
      sections: [
        {
          id: "basics",
          title: "views.widgetForm.sections.basics.title",
          fields: [
            {
              id: "name",
              label: "views.widgetForm.sections.basics.fields.name.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "dep",
              label: "views.widgetForm.sections.basics.fields.dep.label",
              kind: "multiselect",
              width: "half",
            },
            {
              id: "allowedOrigins",
              label: "views.widgetForm.sections.basics.fields.allowedOrigins.label",
              kind: "repeater",
              help: "views.widgetForm.sections.basics.fields.allowedOrigins.help",
              columns: [
                {
                  id: "exact-address-https-only",
                  label:
                    "views.widgetForm.sections.basics.fields.allowedOrigins.columns.exact-address-https-only.label",
                },
              ],
              add: "views.widgetForm.sections.basics.fields.allowedOrigins.add",
            },
          ],
        },
        {
          id: "the-visitor",
          title: "views.widgetForm.sections.the-visitor.title",
          fields: [
            {
              id: "identityMode",
              label: "views.widgetForm.sections.the-visitor.fields.identityMode.label",
              kind: "radio",
              options: [
                {
                  id: "anonymous",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.anonymous.label",
                  description:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.anonymous.description",
                },
                {
                  id: "this-instance-s-account",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.this-instance-s-account.label",
                  description:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.this-instance-s-account.description",
                },
                {
                  id: "the-site-s-user",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.the-site-s-user.label",
                  description:
                    "views.widgetForm.sections.the-visitor.fields.identityMode.options.the-site-s-user.description",
                },
              ],
            },
            {
              id: "offlineMode",
              label: "views.widgetForm.sections.the-visitor.fields.offlineMode.label",
              kind: "radio",
              options: [
                {
                  id: "the-message-becomes-a-ticket",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.offlineMode.options.the-message-becomes-a-ticket.label",
                },
                {
                  id: "the-chat-stays-in-the-queue",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.offlineMode.options.the-chat-stays-in-the-queue.label",
                },
              ],
            },
            {
              id: "preChat",
              label: "views.widgetForm.sections.the-visitor.fields.preChat.label",
              kind: "repeater",
              help: "views.widgetForm.sections.the-visitor.fields.preChat.help",
              columns: [
                {
                  id: "question",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.preChat.columns.question.label",
                },
                {
                  id: "kind",
                  label: "views.widgetForm.sections.the-visitor.fields.preChat.columns.kind.label",
                },
                {
                  id: "required",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.preChat.columns.required.label",
                },
                {
                  id: "choices-with-commas",
                  label:
                    "views.widgetForm.sections.the-visitor.fields.preChat.columns.choices-with-commas.label",
                },
              ],
              add: "views.widgetForm.sections.the-visitor.fields.preChat.add",
            },
          ],
        },
        {
          id: "look-and-texts",
          title: "views.widgetForm.sections.look-and-texts.title",
          fields: [
            {
              id: "c1",
              label: "views.widgetForm.sections.look-and-texts.fields.c1.label",
              kind: "color",
              width: "half",
            },
            {
              id: "c2",
              label: "views.widgetForm.sections.look-and-texts.fields.c2.label",
              kind: "color",
              width: "half",
            },
            {
              id: "pos",
              label: "views.widgetForm.sections.look-and-texts.fields.pos.label",
              kind: "select",
              width: "half",
            },
            {
              id: "ic",
              label: "views.widgetForm.sections.look-and-texts.fields.ic.label",
              kind: "select",
              width: "half",
            },
            {
              id: "x",
              label: "views.widgetForm.sections.look-and-texts.fields.x.label",
              kind: "number",
              width: "half",
            },
            {
              id: "y",
              label: "views.widgetForm.sections.look-and-texts.fields.y.label",
              kind: "number",
              width: "half",
            },
            {
              id: "t",
              label: "views.widgetForm.sections.look-and-texts.fields.t.label",
              kind: "translations",
            },
            {
              id: "g",
              label: "views.widgetForm.sections.look-and-texts.fields.g.label",
              kind: "translations",
            },
            {
              id: "og",
              label: "views.widgetForm.sections.look-and-texts.fields.og.label",
              kind: "translations",
            },
            {
              id: "qt",
              label: "views.widgetForm.sections.look-and-texts.fields.qt.label",
              kind: "translations",
            },
            {
              id: "ip",
              label: "views.widgetForm.sections.look-and-texts.fields.ip.label",
              kind: "translations",
            },
            {
              id: "pn",
              label: "views.widgetForm.sections.look-and-texts.fields.pn.label",
              kind: "translations",
            },
          ],
        },
        {
          id: "what-it-offers",
          title: "views.widgetForm.sections.what-it-offers.title",
          fields: [
            {
              id: "attachments",
              label: "views.widgetForm.sections.what-it-offers.fields.attachments.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "rating",
              label: "views.widgetForm.sections.what-it-offers.fields.rating.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "transcript",
              label: "views.widgetForm.sections.what-it-offers.fields.transcript.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "typing",
              label: "views.widgetForm.sections.what-it-offers.fields.typing.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "read",
              label: "views.widgetForm.sections.what-it-offers.fields.read.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "names",
              label: "views.widgetForm.sections.what-it-offers.fields.names.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "pos2",
              label: "views.widgetForm.sections.what-it-offers.fields.pos2.label",
              kind: "toggle",
              width: "half",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.widgetForm.submit.label",
        operation: createHelpdeskWidget,
        toast: "views.widgetForm.submit.toast",
      },
    },
  },
  dialogs: {
    limit: {
      kind: "form",
      icon: "users",
      title: "dialogs.limit.title",
      body: "dialogs.limit.body",
      fields: [
        {
          id: "n",
          label: "dialogs.limit.fields.n.label",
          kind: "number",
          help: "dialogs.limit.fields.n.help",
          placeholder: "dialogs.limit.fields.n.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.limit.confirm.label",
        operation: putHelpdeskOperatorChatLimit,
      },
      toast: "dialogs.limit.toast",
    },
    rotate: {
      kind: "confirm",
      tone: "danger",
      icon: "key",
      title: "dialogs.rotate.title",
      body: "dialogs.rotate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.rotate.confirm.label",
        operation: rotateHelpdeskWidgetSecret,
      },
      toast: "dialogs.rotate.toast",
    },
    secret: {
      kind: "form",
      icon: "key",
      title: "dialogs.secret.title",
      design: ["code", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.secret.confirm.label",
      },
    },
    off: {
      kind: "confirm",
      icon: "eye",
      title: "dialogs.off.title",
      body: "dialogs.off.body",
      confirm: {
        id: "confirm",
        label: "dialogs.off.confirm.label",
        operation: updateHelpdeskWidget,
      },
      toast: "dialogs.off.toast",
    },
    revoke: {
      kind: "confirm",
      tone: "danger",
      icon: "ban",
      title: "dialogs.revoke.title",
      body: "dialogs.revoke.body",
      confirm: {
        id: "confirm",
        label: "dialogs.revoke.confirm.label",
        operation: revokeHelpdeskWidget,
      },
      toast: "dialogs.revoke.toast",
    },
  },
};
