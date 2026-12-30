/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  dryRunRetention,
  getRealtimeOverview,
  getRetentionReport,
  getSystemInfo,
  listSystemExtensionPoints,
  listSystemQueueFailedJobs,
  listSystemQueues,
  purgeRetentionNow,
  retrySystemQueueFailedJob,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "instance",
  nav: "system.instance",
  title: "title",
  operations: [
    dryRunRetention,
    getRealtimeOverview,
    getRetentionReport,
    getSystemInfo,
    listSystemExtensionPoints,
    listSystemQueueFailedJobs,
    listSystemQueues,
    purgeRetentionNow,
    retrySystemQueueFailedJob,
  ],
  views: {
    overview: {
      kind: "blocks",
      title: "views.overview.title",
      subtitle: "views.overview.subtitle",
      path: "/system/instance",
      actions: [
        {
          id: "reload",
          label: "views.overview.actions.reload.label",
          icon: "refresh",
          operation: getSystemInfo,
        },
      ],
      tabs: [
        {
          id: "build-and-modules",
          label: "views.overview.tabs.build-and-modules.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "version",
                  label: "views.overview.tabs.build-and-modules.main.stats.items.version.label",
                  kind: "text",
                },
                {
                  id: "pending-migrations",
                  label:
                    "views.overview.tabs.build-and-modules.main.stats.items.pending-migrations.label",
                  kind: "text",
                },
                {
                  id: "unknown-migrations",
                  label:
                    "views.overview.tabs.build-and-modules.main.stats.items.unknown-migrations.label",
                  kind: "text",
                },
                {
                  id: "enabled-modules",
                  label:
                    "views.overview.tabs.build-and-modules.main.stats.items.enabled-modules.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "build",
              type: "fields",
              title: "views.overview.tabs.build-and-modules.main.build.title",
              width: "half",
              rows: [
                {
                  id: "core",
                  label: "views.overview.tabs.build-and-modules.main.build.rows.core.label",
                  kind: "code",
                },
                {
                  id: "project-build",
                  label:
                    "views.overview.tabs.build-and-modules.main.build.rows.project-build.label",
                  kind: "code",
                },
                {
                  id: "commit",
                  label: "views.overview.tabs.build-and-modules.main.build.rows.commit.label",
                  kind: "code",
                },
                {
                  id: "build-date",
                  label: "views.overview.tabs.build-and-modules.main.build.rows.build-date.label",
                  kind: "text",
                },
                {
                  id: "node",
                  label: "views.overview.tabs.build-and-modules.main.build.rows.node.label",
                  kind: "code",
                },
                {
                  id: "last-migration",
                  label:
                    "views.overview.tabs.build-and-modules.main.build.rows.last-migration.label",
                  kind: "code",
                },
              ],
            },
            {
              id: "last-upgrade",
              type: "fields",
              title: "views.overview.tabs.build-and-modules.main.last-upgrade.title",
              width: "half",
              rows: [
                {
                  id: "status",
                  label:
                    "views.overview.tabs.build-and-modules.main.last-upgrade.rows.status.label",
                  kind: "chip",
                },
                {
                  id: "from",
                  label: "views.overview.tabs.build-and-modules.main.last-upgrade.rows.from.label",
                  kind: "code",
                },
                {
                  id: "to",
                  label: "views.overview.tabs.build-and-modules.main.last-upgrade.rows.to.label",
                  kind: "code",
                },
                {
                  id: "finished",
                  label:
                    "views.overview.tabs.build-and-modules.main.last-upgrade.rows.finished.label",
                  kind: "text",
                },
                {
                  id: "notification",
                  label:
                    "views.overview.tabs.build-and-modules.main.last-upgrade.rows.notification.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "modules-and-their-features",
              type: "table",
              title: "views.overview.tabs.build-and-modules.main.modules-and-their-features.title",
              columns: [
                {
                  id: "m",
                  label:
                    "views.overview.tabs.build-and-modules.main.modules-and-their-features.columns.m.label",
                  kind: "title",
                },
                {
                  id: "f",
                  label:
                    "views.overview.tabs.build-and-modules.main.modules-and-their-features.columns.f.label",
                  kind: "chips",
                },
              ],
            },
            {
              id: "deprecated",
              type: "callout",
              title: "views.overview.tabs.build-and-modules.main.deprecated.title",
              tone: "warning",
              body: "views.overview.tabs.build-and-modules.main.deprecated.body",
            },
          ],
        },
        {
          id: "queues",
          label: "views.overview.tabs.queues.label",
          main: [
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.overview.tabs.queues.main.callout.body",
            },
            {
              id: "background-queues",
              type: "table",
              title: "views.overview.tabs.queues.main.background-queues.title",
              actions: [
                {
                  id: "reload",
                  label: "views.overview.tabs.queues.main.background-queues.actions.reload.label",
                  icon: "refresh",
                  operation: listSystemQueues,
                },
              ],
              columns: [
                {
                  id: "q",
                  label: "views.overview.tabs.queues.main.background-queues.columns.q.label",
                  kind: "title",
                },
                {
                  id: "w",
                  label: "views.overview.tabs.queues.main.background-queues.columns.w.label",
                  kind: "num",
                },
                {
                  id: "a",
                  label: "views.overview.tabs.queues.main.background-queues.columns.a.label",
                  kind: "num",
                },
                {
                  id: "d",
                  label: "views.overview.tabs.queues.main.background-queues.columns.d.label",
                  kind: "num",
                },
                {
                  id: "f",
                  label: "views.overview.tabs.queues.main.background-queues.columns.f.label",
                  kind: "num",
                },
                {
                  id: "o",
                  label: "views.overview.tabs.queues.main.background-queues.columns.o.label",
                  kind: "date",
                },
                {
                  id: "s",
                  label: "views.overview.tabs.queues.main.background-queues.columns.s.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "failed-jobs",
                  label:
                    "views.overview.tabs.queues.main.background-queues.rowActions.failed-jobs.label",
                  icon: "alert",
                  operation: listSystemQueueFailedJobs,
                  to: "view:failed",
                },
              ],
            },
          ],
        },
        {
          id: "extension-points",
          label: "views.overview.tabs.extension-points.label",
          main: [
            {
              id: "catalogue-of-points",
              type: "table",
              title: "views.overview.tabs.extension-points.main.catalogue-of-points.title",
              note: "views.overview.tabs.extension-points.main.catalogue-of-points.note",
              actions: [
                {
                  id: "reload",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.actions.reload.label",
                  icon: "refresh",
                  operation: listSystemExtensionPoints,
                },
              ],
              columns: [
                {
                  id: "id",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.columns.id.label",
                  kind: "code",
                },
                {
                  id: "k",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.columns.k.label",
                  kind: "chip",
                },
                {
                  id: "o",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.columns.o.label",
                  kind: "code",
                },
                {
                  id: "v",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.columns.v.label",
                  kind: "code",
                },
                {
                  id: "s",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.columns.s.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "what-was-composed-into-it",
                  label:
                    "views.overview.tabs.extension-points.main.catalogue-of-points.rowActions.what-was-composed-into-it.label",
                  icon: "eye",
                  operation: listSystemExtensionPoints,
                  to: "dialog:point",
                },
              ],
            },
          ],
        },
        {
          id: "data-retention",
          label: "views.overview.tabs.data-retention.label",
          href: "/system/retention",
          operation: getRetentionReport,
          main: [],
        },
        {
          id: "live-connections",
          label: "views.overview.tabs.live-connections.label",
          href: "/system/realtime",
          operation: getRealtimeOverview,
          main: [],
        },
      ],
    },
    failed: {
      kind: "list",
      title: "views.failed.title",
      subtitle: "views.failed.subtitle",
      path: "/system/instance/queues/[queue]",
      back: "overview",
      columns: [
        {
          id: "n",
          label: "views.failed.columns.n.label",
          kind: "title",
        },
        {
          id: "a",
          label: "views.failed.columns.a.label",
          kind: "num",
        },
        {
          id: "e",
          label: "views.failed.columns.e.label",
          kind: "code",
        },
        {
          id: "f",
          label: "views.failed.columns.f.label",
          kind: "date",
        },
      ],
      card: {
        title: "n",
        sub: "e",
        meta: ["f"],
        end: "a",
      },
      rowActions: [
        {
          id: "retry-once",
          label: "views.failed.rowActions.retry-once.label",
          icon: "refresh",
          operation: retrySystemQueueFailedJob,
          to: "dialog:retry",
        },
        {
          id: "details",
          label: "views.failed.rowActions.details.label",
          icon: "eye",
          operation: listSystemQueueFailedJobs,
          to: "dialog:job",
        },
      ],
      open: "dialog:job",
      empty: {
        title: "views.failed.empty.title",
        body: "views.failed.empty.body",
        icon: "check",
      },
    },
  },
  dialogs: {
    retry: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.retry.title",
      body: "dialogs.retry.body",
      callout: {
        tone: "warning",
        body: "dialogs.retry.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.retry.confirm.label",
        operation: retrySystemQueueFailedJob,
      },
      toast: "dialogs.retry.toast",
    },
    job: {
      kind: "form",
      title: "dialogs.job.title",
      design: ["fields", "code", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.job.confirm.label",
      },
    },
    point: {
      kind: "form",
      title: "dialogs.point.title",
      design: ["fields", "list"],
      confirm: {
        id: "confirm",
        label: "dialogs.point.confirm.label",
      },
    },
  },
};
