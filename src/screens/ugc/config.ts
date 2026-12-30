/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  getEntry,
  getUgcPost,
  getUser,
  listUgcPosts,
  listUgcProfiles,
  mintMediaPrivateLink,
  moderateUgcPost,
  moderateUgcProfile,
  replyToUgcPost,
  runBulkAction,
  setUgcPostPrivate,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "ugc",
  nav: "engagement.ugc",
  title: "title",
  operations: [
    getEntry,
    getUgcPost,
    getUser,
    listUgcPosts,
    listUgcProfiles,
    mintMediaPrivateLink,
    moderateUgcPost,
    moderateUgcProfile,
    replyToUgcPost,
    runBulkAction,
    setUgcPostPrivate,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/engagement/ugc",
      actions: [
        {
          id: "public-profiles",
          label: "views.list.actions.public-profiles.label",
          icon: "idCard",
          operation: listUgcProfiles,
          to: "view:profiles",
        },
      ],
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
        {
          id: "kind",
          label: "views.list.filters.kind.label",
        },
        {
          id: "reported-only",
          label: "views.list.filters.reported-only.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
      ],
      columns: [
        {
          id: "post",
          label: "views.list.columns.post.label",
          kind: "title",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chip",
        },
        {
          id: "rating",
          label: "views.list.columns.rating.label",
          kind: "num",
        },
        {
          id: "author",
          label: "views.list.columns.author.label",
          kind: "person",
        },
        {
          id: "flags",
          label: "views.list.columns.flags.label",
          kind: "chips",
        },
        {
          id: "at",
          label: "views.list.columns.at.label",
          kind: "date",
        },
      ],
      card: {
        title: "post",
        sub: "author",
        chips: ["kind"],
        meta: ["at"],
        end: "rating",
      },
      rowActions: [
        {
          id: "open-with-thread-and-reports",
          label: "views.list.rowActions.open-with-thread-and-reports.label",
          icon: "eye",
          operation: getUgcPost,
          to: "view:detail",
        },
        {
          id: "approve",
          label: "views.list.rowActions.approve.label",
          icon: "check",
          operation: moderateUgcPost,
          toast: "views.list.rowActions.approve.toast",
        },
        {
          id: "reject-with-a-note",
          label: "views.list.rowActions.reject-with-a-note.label",
          icon: "x",
          operation: moderateUgcPost,
          to: "dialog:moderate",
        },
        {
          id: "spam",
          label: "views.list.rowActions.spam.label",
          icon: "flag",
          tone: "danger",
          operation: moderateUgcPost,
          to: "dialog:spam",
        },
        {
          id: "make-private",
          label: "views.list.rowActions.make-private.label",
          icon: "eyeOff",
          operation: setUgcPostPrivate,
          to: "dialog:private",
        },
      ],
      bulk: [
        {
          id: "approve",
          label: "views.list.bulk.approve.label",
          icon: "check",
          primary: true,
          operation: runBulkAction,
        },
        {
          id: "reject",
          label: "views.list.bulk.reject.label",
          icon: "x",
          operation: runBulkAction,
        },
        {
          id: "spam",
          label: "views.list.bulk.spam.label",
          icon: "flag",
          tone: "danger",
          operation: runBulkAction,
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "message",
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/engagement/ugc/[id]",
      back: "list",
      actions: [
        {
          id: "decide",
          label: "views.detail.actions.decide.label",
          icon: "check",
          primary: true,
          operation: moderateUgcPost,
          to: "dialog:moderate",
        },
        {
          id: "official-reply",
          label: "views.detail.actions.official-reply.label",
          icon: "message",
          operation: replyToUgcPost,
          to: "dialog:reply",
        },
      ],
      more: [
        {
          id: "make-private",
          label: "views.detail.more.make-private.label",
          icon: "eyeOff",
          operation: setUgcPostPrivate,
          to: "dialog:private",
        },
        {
          id: "make-public-again",
          label: "views.detail.more.make-public-again.label",
          icon: "eye",
          operation: setUgcPostPrivate,
          toast: "views.detail.more.make-public-again.toast",
        },
        {
          id: "open-the-author",
          label: "views.detail.more.open-the-author.label",
          icon: "user",
        },
        {
          id: "open-the-entry",
          label: "views.detail.more.open-the-entry.label",
          icon: "fileText",
          operation: getEntry,
        },
        {
          id: "parent-comment",
          label: "views.detail.more.parent-comment.label",
          icon: "message",
          operation: getUgcPost,
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.detail.callout.title",
        tone: "warning",
        body: "views.detail.callout.body",
      },
      tabs: [
        {
          id: "post-and-thread",
          label: "views.detail.tabs.post-and-thread.label",
          main: [
            {
              id: "the-author-kept-this-private",
              type: "callout",
              title: "views.detail.tabs.post-and-thread.main.the-author-kept-this-private.title",
              tone: "info",
              body: "views.detail.tabs.post-and-thread.main.the-author-kept-this-private.body",
            },
            {
              id: "post",
              type: "fields",
              title: "views.detail.tabs.post-and-thread.main.post.title",
              rows: [
                {
                  id: "text-rendered",
                  label: "views.detail.tabs.post-and-thread.main.post.rows.text-rendered.label",
                  kind: "text",
                },
                {
                  id: "edited",
                  label: "views.detail.tabs.post-and-thread.main.post.rows.edited.label",
                  kind: "text",
                },
                {
                  id: "likes-dislikes",
                  label: "views.detail.tabs.post-and-thread.main.post.rows.likes-dislikes.label",
                  kind: "text",
                },
                {
                  id: "private",
                  label: "views.detail.tabs.post-and-thread.main.post.rows.private.label",
                  kind: "bool",
                },
              ],
            },
            {
              id: "attachment",
              type: "custom",
              design: "attachment",
              title: "views.detail.tabs.post-and-thread.main.attachment.title",
            },
            {
              id: "thread-any-status",
              type: "timeline",
              title: "views.detail.tabs.post-and-thread.main.thread-any-status.title",
            },
          ],
          side: [
            {
              id: "author",
              type: "fields",
              title: "views.detail.tabs.post-and-thread.side.author.title",
              rows: [
                {
                  id: "account",
                  label: "views.detail.tabs.post-and-thread.side.author.rows.account.label",
                  kind: "text",
                },
                {
                  id: "email",
                  label: "views.detail.tabs.post-and-thread.side.author.rows.email.label",
                  kind: "code",
                },
              ],
            },
          ],
        },
        {
          id: "reports",
          label: "views.detail.tabs.reports.label",
          main: [
            {
              id: "table",
              type: "table",
              note: "views.detail.tabs.reports.main.table.note",
              columns: [
                {
                  id: "r",
                  label: "views.detail.tabs.reports.main.table.columns.r.label",
                  kind: "text",
                },
                {
                  id: "by",
                  label: "views.detail.tabs.reports.main.table.columns.by.label",
                  kind: "code",
                },
                {
                  id: "at",
                  label: "views.detail.tabs.reports.main.table.columns.at.label",
                  kind: "date",
                },
                {
                  id: "st",
                  label: "views.detail.tabs.reports.main.table.columns.st.label",
                  kind: "chip",
                },
              ],
              rowActions: [
                {
                  id: "see-the-reporter",
                  label: "views.detail.tabs.reports.main.table.rowActions.see-the-reporter.label",
                  icon: "user",
                  operation: getUser,
                },
              ],
            },
          ],
        },
      ],
    },
    profiles: {
      kind: "list",
      title: "views.profiles.title",
      subtitle: "views.profiles.subtitle",
      path: "/engagement/ugc/profiles",
      back: "list",
      filters: [
        {
          id: "status",
          label: "views.profiles.filters.status.label",
        },
      ],
      columns: [
        {
          id: "handle",
          label: "views.profiles.columns.handle.label",
          kind: "code",
        },
        {
          id: "name",
          label: "views.profiles.columns.name.label",
          kind: "person",
        },
        {
          id: "bio",
          label: "views.profiles.columns.bio.label",
          kind: "text",
        },
        {
          id: "pub",
          label: "views.profiles.columns.pub.label",
          kind: "bool",
        },
        {
          id: "at",
          label: "views.profiles.columns.at.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "handle",
        meta: ["at"],
      },
      rowActions: [
        {
          id: "approve",
          label: "views.profiles.rowActions.approve.label",
          icon: "check",
          operation: moderateUgcProfile,
          toast: "views.profiles.rowActions.approve.toast",
        },
        {
          id: "reject-or-spam",
          label: "views.profiles.rowActions.reject-or-spam.label",
          icon: "x",
          tone: "danger",
          operation: moderateUgcProfile,
          to: "dialog:profile",
        },
      ],
      open: "dialog:profile",
      empty: {
        title: "views.profiles.empty.title",
        body: "views.profiles.empty.body",
        icon: "idCard",
      },
    },
  },
  dialogs: {
    moderate: {
      kind: "form",
      icon: "check",
      title: "dialogs.moderate.title",
      callout: {
        tone: "info",
        body: "dialogs.moderate.callout.body",
      },
      fields: [
        {
          id: "status",
          label: "dialogs.moderate.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "approve",
              label: "dialogs.moderate.fields.status.options.approve.label",
              description: "dialogs.moderate.fields.status.options.approve.description",
            },
            {
              id: "reject",
              label: "dialogs.moderate.fields.status.options.reject.label",
              description: "dialogs.moderate.fields.status.options.reject.description",
            },
            {
              id: "spam",
              label: "dialogs.moderate.fields.status.options.spam.label",
              description: "dialogs.moderate.fields.status.options.spam.description",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.moderate.fields.note.label",
          kind: "textarea",
          help: "dialogs.moderate.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.moderate.confirm.label",
        operation: moderateUgcPost,
      },
      toast: "dialogs.moderate.toast",
    },
    spam: {
      kind: "form",
      tone: "danger",
      icon: "flag",
      title: "dialogs.spam.title",
      callout: {
        tone: "info",
        body: "dialogs.spam.callout.body",
      },
      fields: [
        {
          id: "note",
          label: "dialogs.spam.fields.note.label",
          kind: "textarea",
          help: "dialogs.spam.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.spam.confirm.label",
        operation: moderateUgcPost,
      },
      toast: "dialogs.spam.toast",
    },
    reply: {
      kind: "form",
      icon: "message",
      title: "dialogs.reply.title",
      callout: {
        tone: "warning",
        body: "dialogs.reply.callout.body",
      },
      fields: [
        {
          id: "bodyFormat",
          label: "dialogs.reply.fields.bodyFormat.label",
          kind: "radio",
          options: [
            {
              id: "plain",
              label: "dialogs.reply.fields.bodyFormat.options.plain.label",
            },
            {
              id: "markdown",
              label: "dialogs.reply.fields.bodyFormat.options.markdown.label",
            },
          ],
        },
        {
          id: "bodySource",
          label: "dialogs.reply.fields.bodySource.label",
          kind: "textarea",
          required: true,
          help: "dialogs.reply.fields.bodySource.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.reply.confirm.label",
        operation: replyToUgcPost,
      },
      toast: "dialogs.reply.toast",
    },
    private: {
      kind: "confirm",
      icon: "eyeOff",
      title: "dialogs.private.title",
      body: "dialogs.private.body",
      confirm: {
        id: "confirm",
        label: "dialogs.private.confirm.label",
        operation: setUgcPostPrivate,
      },
      toast: "dialogs.private.toast",
    },
    profile: {
      kind: "form",
      icon: "idCard",
      title: "dialogs.profile.title",
      fields: [
        {
          id: "status",
          label: "dialogs.profile.fields.status.label",
          kind: "radio",
          options: [
            {
              id: "approve",
              label: "dialogs.profile.fields.status.options.approve.label",
            },
            {
              id: "reject",
              label: "dialogs.profile.fields.status.options.reject.label",
            },
            {
              id: "spam",
              label: "dialogs.profile.fields.status.options.spam.label",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.profile.fields.note.label",
          kind: "textarea",
          help: "dialogs.profile.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.profile.confirm.label",
        operation: moderateUgcProfile,
      },
      toast: "dialogs.profile.toast",
    },
  },
};
