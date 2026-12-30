/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  addNotificationRouteStep,
  bindNotificationChannelPattern,
  createNotificationChannel,
  deleteNotificationChannel,
  getNotificationChannel,
  getNotificationDelivery,
  getNotificationEvent,
  getNotificationReminder,
  getNotificationTemplate,
  listChatBotUpdates,
  listNotificationChannelPatterns,
  listNotificationChannels,
  listNotificationDeliveries,
  listNotificationEvents,
  listNotificationProviders,
  listNotificationReminderOccurrences,
  listNotificationReminders,
  previewNotificationTemplate,
  registerChatBotWebhook,
  removeNotificationRouteStep,
  resetNotificationTemplate,
  retryChatBotUpdate,
  saveNotificationTemplate,
  setNotificationRouteOrder,
  settleChatBotUpdate,
  testNotificationChannel,
  testNotificationEvent,
  testSendNotificationTemplate,
  unbindNotificationChannelPattern,
  updateNotificationChannel,
  updateNotificationEvent,
  updateNotificationEventChannel,
  updateNotificationReminder,
  verifyNotificationChannel,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "notifications",
  nav: "system.notifications",
  title: "title",
  operations: [
    addNotificationRouteStep,
    bindNotificationChannelPattern,
    createNotificationChannel,
    deleteNotificationChannel,
    getNotificationChannel,
    getNotificationDelivery,
    getNotificationEvent,
    getNotificationReminder,
    getNotificationTemplate,
    listChatBotUpdates,
    listNotificationChannelPatterns,
    listNotificationChannels,
    listNotificationDeliveries,
    listNotificationEvents,
    listNotificationProviders,
    listNotificationReminderOccurrences,
    listNotificationReminders,
    previewNotificationTemplate,
    registerChatBotWebhook,
    removeNotificationRouteStep,
    resetNotificationTemplate,
    retryChatBotUpdate,
    saveNotificationTemplate,
    setNotificationRouteOrder,
    settleChatBotUpdate,
    testNotificationChannel,
    testNotificationEvent,
    testSendNotificationTemplate,
    unbindNotificationChannelPattern,
    updateNotificationChannel,
    updateNotificationEvent,
    updateNotificationEventChannel,
    updateNotificationReminder,
    verifyNotificationChannel,
  ],
  views: {
    channels: {
      kind: "list",
      title: "views.channels.title",
      subtitle: "views.channels.subtitle",
      path: "/system/notifications",
      actions: [
        {
          id: "events",
          label: "views.channels.actions.events.label",
          icon: "bell",
          operation: listNotificationEvents,
          to: "view:events",
        },
        {
          id: "delivery-log",
          label: "views.channels.actions.delivery-log.label",
          icon: "history",
          operation: listNotificationDeliveries,
          to: "view:deliveries",
        },
        {
          id: "new-channel",
          label: "views.channels.actions.new-channel.label",
          icon: "plus",
          primary: true,
          operation: createNotificationChannel,
          to: "view:channelNew",
        },
      ],
      search: "views.channels.search",
      filters: [
        {
          id: "kind",
          label: "views.channels.filters.kind.label",
        },
        {
          id: "state",
          label: "views.channels.filters.state.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.channels.columns.name.label",
          kind: "title",
        },
        {
          id: "kind",
          label: "views.channels.columns.kind.label",
          kind: "chip",
        },
        {
          id: "type",
          label: "views.channels.columns.type.label",
          kind: "text",
        },
        {
          id: "health",
          label: "views.channels.columns.health.label",
          kind: "chip",
        },
        {
          id: "def",
          label: "views.channels.columns.def.label",
          kind: "bool",
        },
        {
          id: "on",
          label: "views.channels.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "name",
        sub: "type",
        chips: ["health"],
        meta: ["kind"],
        end: "on",
      },
      rowActions: [
        {
          id: "open",
          label: "views.channels.rowActions.open.label",
          icon: "eye",
          operation: getNotificationChannel,
          to: "view:channel",
        },
        {
          id: "switch-on",
          label: "views.channels.rowActions.switch-on.label",
          icon: "toggle",
          operation: updateNotificationChannel,
          to: "dialog:inboxOn",
        },
        {
          id: "check",
          label: "views.channels.rowActions.check.label",
          icon: "check",
          operation: verifyNotificationChannel,
          to: "dialog:verify",
        },
        {
          id: "send-me-a-test",
          label: "views.channels.rowActions.send-me-a-test.label",
          icon: "send",
          operation: testNotificationChannel,
          to: "dialog:test",
        },
        {
          id: "edit",
          label: "views.channels.rowActions.edit.label",
          icon: "edit",
          operation: updateNotificationChannel,
          to: "view:channelEdit",
        },
        {
          id: "delete",
          label: "views.channels.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteNotificationChannel,
          to: "dialog:deleteChannel",
        },
        {
          id: "deactivate",
          label: "views.channels.rowActions.deactivate.label",
          icon: "pause",
          operation: updateNotificationChannel,
          to: "dialog:deactivate",
        },
      ],
      open: "view:channel",
      empty: {
        title: "views.channels.empty.title",
        body: "views.channels.empty.body",
        icon: "bell",
        action: {
          id: "new-channel",
          label: "views.channels.empty.action.label",
          icon: "plus",
          to: "view:channelNew",
        },
      },
    },
    channel: {
      kind: "detail",
      title: "title",
      path: "/system/notifications/channels/[id]",
      back: "channels",
      actions: [
        {
          id: "switch-on",
          label: "views.channel.actions.switch-on.label",
          icon: "toggle",
          operation: updateNotificationChannel,
          to: "dialog:inboxOn",
        },
        {
          id: "check-connection",
          label: "views.channel.actions.check-connection.label",
          icon: "check",
          operation: verifyNotificationChannel,
          to: "dialog:verify",
        },
        {
          id: "send-a-test",
          label: "views.channel.actions.send-a-test.label",
          icon: "send",
          operation: testNotificationChannel,
          to: "dialog:test",
        },
        {
          id: "edit",
          label: "views.channel.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateNotificationChannel,
          to: "view:channelEdit",
        },
      ],
      more: [
        {
          id: "deactivate",
          label: "views.channel.more.deactivate.label",
          icon: "pause",
          operation: updateNotificationChannel,
          to: "dialog:deactivate",
        },
        {
          id: "delete-channel",
          label: "views.channel.more.delete-channel.label",
          icon: "trash",
          tone: "danger",
          operation: deleteNotificationChannel,
          to: "dialog:deleteChannel",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.channel.callout.title",
        tone: "warning",
        body: "views.channel.callout.body",
        action: {
          id: "delivery-log",
          label: "views.channel.callout.action.label",
          icon: "history",
          to: "view:deliveries",
        },
      },
      tabs: [
        {
          id: "overview",
          label: "views.channel.tabs.overview.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "accepted",
                  label: "views.channel.tabs.overview.main.stats.items.accepted.label",
                  kind: "text",
                },
                {
                  id: "delivered",
                  label: "views.channel.tabs.overview.main.stats.items.delivered.label",
                  kind: "text",
                },
                {
                  id: "awaiting-receipt",
                  label: "views.channel.tabs.overview.main.stats.items.awaiting-receipt.label",
                  kind: "text",
                },
                {
                  id: "undelivered",
                  label: "views.channel.tabs.overview.main.stats.items.undelivered.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "configuration",
              type: "fields",
              title: "views.channel.tabs.overview.main.configuration.title",
              note: "views.channel.tabs.overview.main.configuration.note",
              rows: [
                {
                  id: "name",
                  label: "views.channel.tabs.overview.main.configuration.rows.name.label",
                  kind: "text",
                },
                {
                  id: "provider",
                  label: "views.channel.tabs.overview.main.configuration.rows.provider.label",
                  kind: "text",
                },
                {
                  id: "destinations",
                  label: "views.channel.tabs.overview.main.configuration.rows.destinations.label",
                  kind: "code",
                },
                {
                  id: "default-for-its-kind",
                  label:
                    "views.channel.tabs.overview.main.configuration.rows.default-for-its-kind.label",
                  kind: "bool",
                },
              ],
            },
          ],
          side: [
            {
              id: "connection-health",
              type: "fields",
              title: "views.channel.tabs.overview.side.connection-health.title",
              rows: [
                {
                  id: "state",
                  label: "views.channel.tabs.overview.side.connection-health.rows.state.label",
                  kind: "chip",
                },
                {
                  id: "success-rate",
                  label:
                    "views.channel.tabs.overview.side.connection-health.rows.success-rate.label",
                  kind: "text",
                },
                {
                  id: "last-success",
                  label:
                    "views.channel.tabs.overview.side.connection-health.rows.last-success.label",
                  kind: "text",
                },
                {
                  id: "last-failure",
                  label:
                    "views.channel.tabs.overview.side.connection-health.rows.last-failure.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "check-or-test",
              type: "callout",
              title: "views.channel.tabs.overview.side.check-or-test.title",
              tone: "info",
              body: "views.channel.tabs.overview.side.check-or-test.body",
            },
          ],
        },
        {
          id: "approved-patterns",
          label: "views.channel.tabs.approved-patterns.label",
          main: [
            {
              id: "patterns",
              type: "table",
              title: "views.channel.tabs.approved-patterns.main.patterns.title",
              note: "views.channel.tabs.approved-patterns.main.patterns.note",
              actions: [
                {
                  id: "reload",
                  label: "views.channel.tabs.approved-patterns.main.patterns.actions.reload.label",
                  icon: "refresh",
                  operation: listNotificationChannelPatterns,
                },
                {
                  id: "bind-a-pattern",
                  label:
                    "views.channel.tabs.approved-patterns.main.patterns.actions.bind-a-pattern.label",
                  icon: "plus",
                  operation: bindNotificationChannelPattern,
                  to: "dialog:bindPattern",
                },
              ],
              columns: [
                {
                  id: "ev",
                  label: "views.channel.tabs.approved-patterns.main.patterns.columns.ev.label",
                  kind: "title",
                },
                {
                  id: "aud",
                  label: "views.channel.tabs.approved-patterns.main.patterns.columns.aud.label",
                  kind: "chip",
                },
                {
                  id: "loc",
                  label: "views.channel.tabs.approved-patterns.main.patterns.columns.loc.label",
                  kind: "code",
                },
                {
                  id: "ref",
                  label: "views.channel.tabs.approved-patterns.main.patterns.columns.ref.label",
                  kind: "code",
                },
                {
                  id: "p",
                  label: "views.channel.tabs.approved-patterns.main.patterns.columns.p.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "check-again",
                  label:
                    "views.channel.tabs.approved-patterns.main.patterns.rowActions.check-again.label",
                  icon: "refresh",
                  operation: bindNotificationChannelPattern,
                  to: "dialog:recheck",
                },
                {
                  id: "change",
                  label:
                    "views.channel.tabs.approved-patterns.main.patterns.rowActions.change.label",
                  icon: "edit",
                  operation: bindNotificationChannelPattern,
                  to: "dialog:bindPattern",
                },
                {
                  id: "unbind",
                  label:
                    "views.channel.tabs.approved-patterns.main.patterns.rowActions.unbind.label",
                  icon: "trash",
                  tone: "danger",
                  operation: unbindNotificationChannelPattern,
                  to: "dialog:unbindPattern",
                },
              ],
            },
            {
              id: "no-pattern",
              type: "table",
              title: "views.channel.tabs.approved-patterns.main.no-pattern.title",
              columns: [
                {
                  id: "ev",
                  label: "views.channel.tabs.approved-patterns.main.no-pattern.columns.ev.label",
                  kind: "title",
                },
                {
                  id: "v",
                  label: "views.channel.tabs.approved-patterns.main.no-pattern.columns.v.label",
                  kind: "code",
                },
                {
                  id: "on",
                  label: "views.channel.tabs.approved-patterns.main.no-pattern.columns.on.label",
                  kind: "chip",
                },
              ],
              card: {
                title: "ev",
                chips: ["on"],
                meta: ["v"],
              },
              rowActions: [
                {
                  id: "bind-a-pattern",
                  label:
                    "views.channel.tabs.approved-patterns.main.no-pattern.rowActions.bind-a-pattern.label",
                  icon: "link",
                  operation: bindNotificationChannelPattern,
                  to: "dialog:bindPattern",
                },
              ],
            },
          ],
        },
        {
          id: "history",
          label: "views.channel.tabs.history.label",
          main: [
            {
              id: "timeline",
              type: "timeline",
            },
          ],
        },
      ],
    },
    channelNew: {
      kind: "custom",
      title: "views.channelNew.title",
      subtitle: "views.channelNew.subtitle",
      path: "/system/notifications/channels/new",
      back: "channels",
      actions: [
        {
          id: "providers-and-limits",
          label: "views.channelNew.actions.providers-and-limits.label",
          icon: "list",
          operation: listNotificationProviders,
          to: "dialog:providers",
        },
      ],
      submit: {
        id: "submit",
        label: "views.channelNew.submit.label",
        operation: createNotificationChannel,
        toast: "views.channelNew.submit.toast",
      },
    },
    channelEdit: {
      kind: "custom",
      title: "views.channelEdit.title",
      path: "/system/notifications/channels/[id]/edit",
      back: "channel",
      submit: {
        id: "submit",
        label: "views.channelEdit.submit.label",
        operation: updateNotificationChannel,
        toast: "views.channelEdit.submit.toast",
      },
    },
    events: {
      kind: "custom",
      title: "views.events.title",
      subtitle: "views.events.subtitle",
      path: "/system/notifications/events",
      actions: [
        {
          id: "channels",
          label: "views.events.actions.channels.label",
          icon: "send",
          operation: listNotificationChannels,
          to: "view:channels",
        },
        {
          id: "reminders",
          label: "views.events.actions.reminders.label",
          icon: "clock",
          to: "view:reminders",
        },
      ],
    },
    event: {
      kind: "detail",
      title: "title",
      path: "/system/notifications/events/[key]",
      back: "events",
      actions: [
        {
          id: "event-settings",
          label: "views.event.actions.event-settings.label",
          icon: "sliders",
          primary: true,
          operation: updateNotificationEvent,
          to: "dialog:eventSettings",
        },
      ],
      more: [
        {
          id: "test-the-event",
          label: "views.event.more.test-the-event.label",
          icon: "send",
          operation: testNotificationEvent,
          to: "dialog:eventTest",
        },
        {
          id: "switch-the-event-off",
          label: "views.event.more.switch-the-event-off.label",
          icon: "toggle",
          tone: "danger",
          operation: updateNotificationEvent,
          to: "dialog:eventOff",
        },
      ],
      tabs: [
        {
          id: "routes",
          label: "views.event.tabs.routes.label",
          main: [
            {
              id: "text",
              type: "custom",
              design: "text",
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.event.tabs.routes.main.callout.body",
            },
            {
              id: "routes",
              type: "table",
              title: "views.event.tabs.routes.main.routes.title",
              columns: [
                {
                  id: "pos",
                  label: "views.event.tabs.routes.main.routes.columns.pos.label",
                  kind: "num",
                },
                {
                  id: "ch",
                  label: "views.event.tabs.routes.main.routes.columns.ch.label",
                  kind: "title",
                },
                {
                  id: "role",
                  label: "views.event.tabs.routes.main.routes.columns.role.label",
                  kind: "chip",
                },
                {
                  id: "on",
                  label: "views.event.tabs.routes.main.routes.columns.on.label",
                  kind: "toggle",
                },
              ],
              rowActions: [
                {
                  id: "route-settings",
                  label: "views.event.tabs.routes.main.routes.rowActions.route-settings.label",
                  icon: "sliders",
                  operation: updateNotificationEventChannel,
                  to: "dialog:route",
                },
                {
                  id: "remove-step",
                  label: "views.event.tabs.routes.main.routes.rowActions.remove-step.label",
                  icon: "trash",
                  tone: "danger",
                  operation: removeNotificationRouteStep,
                  to: "dialog:removeStep",
                },
              ],
            },
          ],
          side: [
            {
              id: "variables",
              type: "list",
              title: "views.event.tabs.routes.side.variables.title",
              items: [],
            },
            {
              id: "about",
              type: "fields",
              title: "views.event.tabs.routes.side.about.title",
              rows: [
                {
                  id: "group",
                  label: "views.event.tabs.routes.side.about.rows.group.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
        {
          id: "texts",
          label: "views.event.tabs.texts.label",
          main: [
            {
              id: "texts",
              type: "table",
              title: "views.event.tabs.texts.main.texts.title",
              columns: [
                {
                  id: "k",
                  label: "views.event.tabs.texts.main.texts.columns.k.label",
                  kind: "chip",
                },
                {
                  id: "l",
                  label: "views.event.tabs.texts.main.texts.columns.l.label",
                  kind: "code",
                },
                {
                  id: "a",
                  label: "views.event.tabs.texts.main.texts.columns.a.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "edit-text",
                  label: "views.event.tabs.texts.main.texts.rowActions.edit-text.label",
                  icon: "edit",
                  operation: getNotificationTemplate,
                  to: "view:template",
                },
                {
                  id: "send-it-to-me",
                  label: "views.event.tabs.texts.main.texts.rowActions.send-it-to-me.label",
                  icon: "send",
                  operation: testSendNotificationTemplate,
                  to: "dialog:testSend",
                },
              ],
            },
          ],
        },
        {
          id: "history",
          label: "views.event.tabs.history.label",
          main: [
            {
              id: "timeline",
              type: "timeline",
            },
          ],
        },
      ],
    },
    template: {
      kind: "custom",
      title: "views.template.title",
      subtitle: "views.template.subtitle",
      path: "/system/notifications/events/[key]/templates/[channelKind]",
      back: "event",
      submit: {
        id: "submit",
        label: "views.template.submit.label",
        operation: saveNotificationTemplate,
        toast: "views.template.submit.toast",
      },
    },
    reminders: {
      kind: "list",
      title: "views.reminders.title",
      subtitle: "views.reminders.subtitle",
      path: "/system/notifications/reminders",
      actions: [
        {
          id: "events",
          label: "views.reminders.actions.events.label",
          icon: "bell",
          to: "view:events",
        },
      ],
      columns: [
        {
          id: "r",
          label: "views.reminders.columns.r.label",
          kind: "title",
        },
        {
          id: "ev",
          label: "views.reminders.columns.ev.label",
          kind: "code",
        },
        {
          id: "off",
          label: "views.reminders.columns.off.label",
          kind: "chips",
        },
        {
          id: "batch",
          label: "views.reminders.columns.batch.label",
          kind: "num",
        },
        {
          id: "on",
          label: "views.reminders.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "r",
        sub: "ev",
        meta: ["off"],
        end: "on",
      },
      rowActions: [
        {
          id: "open",
          label: "views.reminders.rowActions.open.label",
          icon: "eye",
          operation: getNotificationReminder,
          to: "view:reminder",
        },
        {
          id: "set-up",
          label: "views.reminders.rowActions.set-up.label",
          icon: "sliders",
          operation: updateNotificationReminder,
          to: "dialog:reminder",
        },
      ],
      open: "view:reminder",
      empty: {
        title: "views.reminders.empty.title",
        body: "views.reminders.empty.body",
        icon: "clock",
      },
    },
    reminder: {
      kind: "detail",
      title: "title",
      path: "/system/notifications/reminders/[key]",
      back: "reminders",
      actions: [
        {
          id: "set-up",
          label: "views.reminder.actions.set-up.label",
          icon: "sliders",
          primary: true,
          operation: updateNotificationReminder,
          to: "dialog:reminder",
        },
      ],
      more: [
        {
          id: "switch-off",
          label: "views.reminder.more.switch-off.label",
          icon: "toggle",
          tone: "danger",
          operation: updateNotificationReminder,
          to: "dialog:reminderOff",
        },
      ],
      tabs: [
        {
          id: "settings",
          label: "views.reminder.tabs.settings.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "offsets",
                  label: "views.reminder.tabs.settings.main.fields.rows.offsets.label",
                  kind: "text",
                },
                {
                  id: "per-scan",
                  label: "views.reminder.tabs.settings.main.fields.rows.per-scan.label",
                  kind: "text",
                },
                {
                  id: "last-changed",
                  label: "views.reminder.tabs.settings.main.fields.rows.last-changed.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.reminder.tabs.settings.main.callout.body",
            },
          ],
        },
        {
          id: "occurrences",
          label: "views.reminder.tabs.occurrences.label",
          main: [
            {
              id: "what-became-of-them",
              type: "table",
              title: "views.reminder.tabs.occurrences.main.what-became-of-them.title",
              note: "views.reminder.tabs.occurrences.main.what-became-of-them.note",
              columns: [
                {
                  id: "sub",
                  label:
                    "views.reminder.tabs.occurrences.main.what-became-of-them.columns.sub.label",
                  kind: "code",
                },
                {
                  id: "off",
                  label:
                    "views.reminder.tabs.occurrences.main.what-became-of-them.columns.off.label",
                  kind: "text",
                },
                {
                  id: "due",
                  label:
                    "views.reminder.tabs.occurrences.main.what-became-of-them.columns.due.label",
                  kind: "date",
                },
                {
                  id: "s",
                  label: "views.reminder.tabs.occurrences.main.what-became-of-them.columns.s.label",
                  kind: "chip",
                },
                {
                  id: "why",
                  label:
                    "views.reminder.tabs.occurrences.main.what-became-of-them.columns.why.label",
                  kind: "text",
                },
              ],
            },
          ],
        },
      ],
    },
    deliveries: {
      kind: "list",
      title: "views.deliveries.title",
      subtitle: "views.deliveries.subtitle",
      path: "/system/notifications/deliveries",
      actions: [
        {
          id: "channels",
          label: "views.deliveries.actions.channels.label",
          icon: "send",
          to: "view:channels",
        },
      ],
      search: "views.deliveries.search",
      filters: [
        {
          id: "event",
          label: "views.deliveries.filters.event.label",
        },
        {
          id: "channel-kind",
          label: "views.deliveries.filters.channel-kind.label",
        },
        {
          id: "status",
          label: "views.deliveries.filters.status.label",
        },
        {
          id: "date",
          label: "views.deliveries.filters.date.label",
        },
      ],
      columns: [
        {
          id: "ev",
          label: "views.deliveries.columns.ev.label",
          kind: "code",
        },
        {
          id: "to",
          label: "views.deliveries.columns.to.label",
          kind: "text",
        },
        {
          id: "kind",
          label: "views.deliveries.columns.kind.label",
          kind: "chip",
        },
        {
          id: "ch",
          label: "views.deliveries.columns.ch.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.deliveries.columns.s.label",
          kind: "chip",
        },
        {
          id: "tries",
          label: "views.deliveries.columns.tries.label",
          kind: "num",
        },
        {
          id: "at",
          label: "views.deliveries.columns.at.label",
          kind: "date",
        },
      ],
      card: {
        title: "ev",
        sub: "to",
        chips: ["s"],
        meta: ["ch", "at"],
        end: "tries",
      },
      rowActions: [
        {
          id: "details-and-tries",
          label: "views.deliveries.rowActions.details-and-tries.label",
          icon: "eye",
          operation: getNotificationDelivery,
          to: "dialog:delivery",
        },
      ],
      open: "dialog:delivery",
      empty: {
        title: "views.deliveries.empty.title",
        body: "views.deliveries.empty.body",
        icon: "history",
      },
    },
    bots: {
      kind: "custom",
      title: "views.bots.title",
      subtitle: "views.bots.subtitle",
      path: "/system/notifications/bots",
      back: "channels",
      actions: [
        {
          id: "register-bot-webhook",
          label: "views.bots.actions.register-bot-webhook.label",
          icon: "link",
          primary: true,
          operation: registerChatBotWebhook,
          to: "dialog:botWebhook",
        },
      ],
    },
  },
  dialogs: {
    verify: {
      kind: "form",
      icon: "check",
      title: "dialogs.verify.title",
      body: "dialogs.verify.body",
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.verify.confirm.label",
        operation: verifyNotificationChannel,
      },
      toast: "dialogs.verify.toast",
    },
    test: {
      kind: "form",
      icon: "send",
      title: "dialogs.test.title",
      body: "dialogs.test.body",
      callout: {
        tone: "warning",
        body: "dialogs.test.callout.body",
      },
      design: ["callout", "text"],
      confirm: {
        id: "confirm",
        label: "dialogs.test.confirm.label",
        operation: testNotificationChannel,
      },
      toast: "dialogs.test.toast",
    },
    deleteChannel: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteChannel.title",
      body: "dialogs.deleteChannel.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteChannel.confirm.label",
        operation: deleteNotificationChannel,
      },
      toast: "dialogs.deleteChannel.toast",
    },
    deactivate: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deactivate.title",
      body: "dialogs.deactivate.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deactivate.confirm.label",
        operation: updateNotificationChannel,
      },
      toast: "dialogs.deactivate.toast",
    },
    bindPattern: {
      kind: "form",
      icon: "link",
      title: "dialogs.bindPattern.title",
      body: "dialogs.bindPattern.body",
      fields: [
        {
          id: "ev",
          label: "dialogs.bindPattern.fields.ev.label",
          kind: "select",
          required: true,
        },
        {
          id: "aud",
          label: "dialogs.bindPattern.fields.aud.label",
          kind: "radio",
          width: "half",
          options: [
            {
              id: "user",
              label: "dialogs.bindPattern.fields.aud.options.user.label",
            },
            {
              id: "admin",
              label: "dialogs.bindPattern.fields.aud.options.admin.label",
            },
          ],
        },
        {
          id: "loc",
          label: "dialogs.bindPattern.fields.loc.label",
          kind: "select",
          width: "half",
        },
        {
          id: "ref",
          label: "dialogs.bindPattern.fields.ref.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "params",
          label: "dialogs.bindPattern.fields.params.label",
          kind: "repeater",
          help: "dialogs.bindPattern.fields.params.help",
          columns: [
            {
              id: "pattern-parameter",
              label: "dialogs.bindPattern.fields.params.columns.pattern-parameter.label",
            },
            {
              id: "event-variable",
              label: "dialogs.bindPattern.fields.params.columns.event-variable.label",
            },
          ],
          add: "dialogs.bindPattern.fields.params.add",
        },
      ],
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.bindPattern.confirm.label",
        operation: bindNotificationChannelPattern,
      },
      toast: "dialogs.bindPattern.toast",
    },
    recheck: {
      kind: "form",
      icon: "refresh",
      title: "dialogs.recheck.title",
      body: "dialogs.recheck.body",
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.recheck.confirm.label",
        operation: bindNotificationChannelPattern,
      },
      toast: "dialogs.recheck.toast",
    },
    unbindPattern: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.unbindPattern.title",
      body: "dialogs.unbindPattern.body",
      confirm: {
        id: "confirm",
        label: "dialogs.unbindPattern.confirm.label",
        operation: unbindNotificationChannelPattern,
      },
      toast: "dialogs.unbindPattern.toast",
    },
    eventSettings: {
      kind: "form",
      icon: "sliders",
      title: "dialogs.eventSettings.title",
      body: "dialogs.eventSettings.body",
      fields: [
        {
          id: "on",
          label: "dialogs.eventSettings.fields.on.label",
          kind: "toggle",
          help: "dialogs.eventSettings.fields.on.help",
        },
        {
          id: "sms",
          label: "dialogs.eventSettings.fields.sms.label",
          kind: "radio",
          options: [
            {
              id: "pattern-only",
              label: "dialogs.eventSettings.fields.sms.options.pattern-only.label",
              description: "dialogs.eventSettings.fields.sms.options.pattern-only.description",
            },
            {
              id: "text-only",
              label: "dialogs.eventSettings.fields.sms.options.text-only.label",
              description: "dialogs.eventSettings.fields.sms.options.text-only.description",
            },
            {
              id: "either",
              label: "dialogs.eventSettings.fields.sms.options.either.label",
              description: "dialogs.eventSettings.fields.sms.options.either.description",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.eventSettings.confirm.label",
        operation: updateNotificationEvent,
      },
      toast: "dialogs.eventSettings.toast",
    },
    eventOff: {
      kind: "form",
      tone: "danger",
      title: "dialogs.eventOff.title",
      body: "dialogs.eventOff.body",
      design: ["text"],
      confirm: {
        id: "confirm",
        label: "dialogs.eventOff.confirm.label",
        operation: updateNotificationEvent,
      },
      toast: "dialogs.eventOff.toast",
    },
    eventTest: {
      kind: "form",
      icon: "send",
      title: "dialogs.eventTest.title",
      body: "dialogs.eventTest.body",
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.eventTest.confirm.label",
        operation: testNotificationEvent,
      },
      toast: "dialogs.eventTest.toast",
    },
    routeTest: {
      kind: "form",
      icon: "send",
      title: "dialogs.routeTest.title",
      body: "dialogs.routeTest.body",
      callout: {
        tone: "info",
        body: "dialogs.routeTest.callout.body",
      },
      design: ["fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.routeTest.confirm.label",
        operation: testNotificationEvent,
      },
      toast: "dialogs.routeTest.toast",
    },
    inboxOn: {
      kind: "confirm",
      icon: "inbox",
      title: "dialogs.inboxOn.title",
      body: "dialogs.inboxOn.body",
      confirm: {
        id: "confirm",
        label: "dialogs.inboxOn.confirm.label",
        operation: updateNotificationChannel,
      },
      toast: "dialogs.inboxOn.toast",
    },
    route: {
      kind: "form",
      icon: "sliders",
      title: "dialogs.route.title",
      callout: {
        tone: "warning",
        body: "dialogs.route.callout.body",
      },
      fields: [
        {
          id: "on",
          label: "dialogs.route.fields.on.label",
          kind: "toggle",
        },
        {
          id: "ch",
          label: "dialogs.route.fields.ch.label",
          kind: "select",
          help: "dialogs.route.fields.ch.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.route.confirm.label",
        operation: updateNotificationEventChannel,
      },
      toast: "dialogs.route.toast",
    },
    order: {
      kind: "form",
      icon: "sort",
      title: "dialogs.order.title",
      body: "dialogs.order.body",
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.order.confirm.label",
        operation: setNotificationRouteOrder,
      },
      toast: "dialogs.order.toast",
    },
    addStep: {
      kind: "form",
      icon: "plus",
      title: "dialogs.addStep.title",
      fields: [
        {
          id: "ch",
          label: "dialogs.addStep.fields.ch.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.addStep.confirm.label",
        operation: addNotificationRouteStep,
      },
      toast: "dialogs.addStep.toast",
    },
    removeStep: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeStep.title",
      body: "dialogs.removeStep.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeStep.confirm.label",
        operation: removeNotificationRouteStep,
      },
      toast: "dialogs.removeStep.toast",
    },
    preview: {
      kind: "form",
      title: "dialogs.preview.title",
      design: ["preview", "callout", "preview"],
      confirm: {
        id: "confirm",
        label: "dialogs.preview.confirm.label",
      },
    },
    testSend: {
      kind: "confirm",
      icon: "send",
      title: "dialogs.testSend.title",
      body: "dialogs.testSend.body",
      callout: {
        tone: "info",
        body: "dialogs.testSend.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.testSend.confirm.label",
        operation: testSendNotificationTemplate,
      },
      toast: "dialogs.testSend.toast",
    },
    reset: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.reset.title",
      body: "dialogs.reset.body",
      confirm: {
        id: "confirm",
        label: "dialogs.reset.confirm.label",
        operation: resetNotificationTemplate,
      },
      toast: "dialogs.reset.toast",
    },
    reminder: {
      kind: "form",
      icon: "clock",
      title: "dialogs.reminder.title",
      callout: {
        tone: "warning",
        body: "dialogs.reminder.callout.body",
      },
      fields: [
        {
          id: "on",
          label: "dialogs.reminder.fields.on.label",
          kind: "toggle",
          help: "dialogs.reminder.fields.on.help",
        },
        {
          id: "off",
          label: "dialogs.reminder.fields.off.label",
          kind: "tags",
          help: "dialogs.reminder.fields.off.help",
        },
        {
          id: "batch",
          label: "dialogs.reminder.fields.batch.label",
          kind: "number",
          help: "dialogs.reminder.fields.batch.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reminder.confirm.label",
        operation: updateNotificationReminder,
      },
      toast: "dialogs.reminder.toast",
    },
    reminderOff: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.reminderOff.title",
      body: "dialogs.reminderOff.body",
      confirm: {
        id: "confirm",
        label: "dialogs.reminderOff.confirm.label",
        operation: updateNotificationReminder,
      },
      toast: "dialogs.reminderOff.toast",
    },
    delivery: {
      kind: "form",
      title: "dialogs.delivery.title",
      design: ["fields", "timeline", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.delivery.confirm.label",
      },
    },
    botWebhook: {
      kind: "form",
      icon: "link",
      title: "dialogs.botWebhook.title",
      body: "dialogs.botWebhook.body",
      callout: {
        tone: "warning",
        body: "dialogs.botWebhook.callout.body",
      },
      fields: [
        {
          id: "ch",
          label: "dialogs.botWebhook.fields.ch.label",
          kind: "select",
        },
      ],
      design: ["fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.botWebhook.confirm.label",
        operation: registerChatBotWebhook,
      },
      toast: "dialogs.botWebhook.toast",
    },
    botUnanswered: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.botUnanswered.title",
      body: "dialogs.botUnanswered.body",
      confirm: {
        id: "confirm",
        label: "dialogs.botUnanswered.confirm.label",
        operation: registerChatBotWebhook,
      },
      toast: "dialogs.botUnanswered.toast",
    },
    botUpdate: {
      kind: "form",
      title: "dialogs.botUpdate.title",
      design: ["fields", "callout", "form"],
      confirm: {
        id: "confirm",
        label: "dialogs.botUpdate.confirm.label",
      },
    },
    botRetry: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.botRetry.title",
      body: "dialogs.botRetry.body",
      callout: {
        tone: "warning",
        body: "dialogs.botRetry.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.botRetry.confirm.label",
        operation: retryChatBotUpdate,
      },
      toast: "dialogs.botRetry.toast",
    },
    botSettle: {
      kind: "confirm",
      icon: "check",
      title: "dialogs.botSettle.title",
      body: "dialogs.botSettle.body",
      confirm: {
        id: "confirm",
        label: "dialogs.botSettle.confirm.label",
        operation: settleChatBotUpdate,
      },
      toast: "dialogs.botSettle.toast",
    },
    providers: {
      kind: "form",
      icon: "list",
      title: "dialogs.providers.title",
      design: ["fields", "fields", "fields", "fields", "fields", "text"],
      confirm: {
        id: "confirm",
        label: "dialogs.providers.confirm.label",
      },
    },
    eventOn: {
      kind: "confirm",
      icon: "toggle",
      title: "dialogs.eventOn.title",
      body: "dialogs.eventOn.body",
      confirm: {
        id: "confirm",
        label: "dialogs.eventOn.confirm.label",
        operation: updateNotificationEvent,
      },
      toast: "dialogs.eventOn.toast",
    },
  },
};
