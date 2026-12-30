/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  assignHelpdeskConversation,
  bulkHelpdeskConversations,
  claimHelpdeskConversation,
  convertHelpdeskChatToTicket,
  countHelpdeskConversations,
  createHelpdeskBan,
  createHelpdeskCannedReply,
  createHelpdeskTicket,
  deleteHelpdeskCannedReply,
  editHelpdeskConversationNote,
  endHelpdeskChat,
  followHelpdeskConversation,
  getHelpdeskConversation,
  getHelpdeskConversationAttachmentLink,
  getHelpdeskMe,
  liftHelpdeskBan,
  listHelpdeskBans,
  listHelpdeskCannedReplies,
  listHelpdeskConversationMessages,
  listHelpdeskConversations,
  listHelpdeskOperators,
  listHelpdeskTeams,
  listPeople,
  markHelpdeskConversationSpam,
  postHelpdeskConversationMessage,
  postHelpdeskConversationPresence,
  postHelpdeskConversationReceipt,
  postHelpdeskConversationTyping,
  postHelpdeskMeHeartbeat,
  putHelpdeskMeStatus,
  redactHelpdeskConversationMessage,
  reissueHelpdeskGuestLink,
  releaseHelpdeskConversation,
  transferHelpdeskChat,
  unfollowHelpdeskConversation,
  updateHelpdeskCannedReply,
  updateHelpdeskConversation,
  updateHelpdeskTicket,
  uploadHelpdeskConversationAttachment,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "helpdesk",
  nav: "engagement.helpdesk",
  title: "title",
  operations: [
    assignHelpdeskConversation,
    bulkHelpdeskConversations,
    claimHelpdeskConversation,
    convertHelpdeskChatToTicket,
    countHelpdeskConversations,
    createHelpdeskBan,
    createHelpdeskCannedReply,
    createHelpdeskTicket,
    deleteHelpdeskCannedReply,
    editHelpdeskConversationNote,
    endHelpdeskChat,
    followHelpdeskConversation,
    getHelpdeskConversation,
    getHelpdeskConversationAttachmentLink,
    getHelpdeskMe,
    liftHelpdeskBan,
    listHelpdeskBans,
    listHelpdeskCannedReplies,
    listHelpdeskConversationMessages,
    listHelpdeskConversations,
    listHelpdeskOperators,
    listHelpdeskTeams,
    listPeople,
    markHelpdeskConversationSpam,
    postHelpdeskConversationMessage,
    postHelpdeskConversationPresence,
    postHelpdeskConversationReceipt,
    postHelpdeskConversationTyping,
    postHelpdeskMeHeartbeat,
    putHelpdeskMeStatus,
    redactHelpdeskConversationMessage,
    reissueHelpdeskGuestLink,
    releaseHelpdeskConversation,
    transferHelpdeskChat,
    unfollowHelpdeskConversation,
    updateHelpdeskCannedReply,
    updateHelpdeskConversation,
    updateHelpdeskTicket,
    uploadHelpdeskConversationAttachment,
  ],
  views: {
    desk: {
      kind: "custom",
      title: "views.desk.title",
      path: "/engagement/helpdesk",
      actions: [
        {
          id: "ticket-for-a-customer",
          label: "views.desk.actions.ticket-for-a-customer.label",
          icon: "plus",
          primary: true,
          operation: createHelpdeskTicket,
          to: "dialog:newTicket",
        },
      ],
    },
    ticket: {
      kind: "custom",
      title: "views.ticket.title",
      path: "/engagement/helpdesk/[id]",
      actions: [
        {
          id: "ticket-for-a-customer",
          label: "views.ticket.actions.ticket-for-a-customer.label",
          icon: "plus",
          primary: true,
          operation: createHelpdeskTicket,
          to: "dialog:newTicket",
        },
      ],
    },
    table: {
      kind: "list",
      title: "views.table.title",
      path: "/engagement/helpdesk/all",
      back: "desk",
      search: "views.table.search",
      filters: [
        {
          id: "open",
          label: "views.table.filters.open.label",
        },
        {
          id: "team",
          label: "views.table.filters.team.label",
        },
        {
          id: "assignee",
          label: "views.table.filters.assignee.label",
        },
        {
          id: "status",
          label: "views.table.filters.status.label",
        },
        {
          id: "priority",
          label: "views.table.filters.priority.label",
        },
        {
          id: "channel",
          label: "views.table.filters.channel.label",
        },
        {
          id: "tag",
          label: "views.table.filters.tag.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.table.columns.name.label",
          kind: "title",
        },
        {
          id: "status",
          label: "views.table.columns.status.label",
          kind: "chip",
        },
        {
          id: "team",
          label: "views.table.columns.team.label",
          kind: "text",
        },
        {
          id: "who",
          label: "views.table.columns.who.label",
          kind: "person",
        },
        {
          id: "last",
          label: "views.table.columns.last.label",
          kind: "date",
        },
      ],
      card: {
        title: "name",
        sub: "team",
        chips: ["status"],
        meta: ["who", "last"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.table.rowActions.open.label",
          icon: "eye",
          operation: getHelpdeskConversation,
          to: "view:ticket",
        },
        {
          id: "pick-up",
          label: "views.table.rowActions.pick-up.label",
          icon: "headset",
          operation: claimHelpdeskConversation,
          toast: "views.table.rowActions.pick-up.toast",
        },
      ],
      bulk: [
        {
          id: "assign",
          label: "views.table.bulk.assign.label",
          icon: "user",
          primary: true,
          operation: bulkHelpdeskConversations,
        },
        {
          id: "status",
          label: "views.table.bulk.status.label",
          icon: "flag",
          operation: bulkHelpdeskConversations,
        },
        {
          id: "tag",
          label: "views.table.bulk.tag.label",
          icon: "tags",
          operation: bulkHelpdeskConversations,
        },
        {
          id: "give-back",
          label: "views.table.bulk.give-back.label",
          icon: "undo",
          operation: bulkHelpdeskConversations,
          toast: "views.table.bulk.give-back.toast",
        },
        {
          id: "spam",
          label: "views.table.bulk.spam.label",
          icon: "flag",
          operation: bulkHelpdeskConversations,
          toast: "views.table.bulk.spam.toast",
        },
      ],
      open: "view:ticket",
      empty: {
        title: "views.table.empty.title",
        body: "views.table.empty.body",
        icon: "headset",
      },
    },
    canned: {
      kind: "list",
      title: "views.canned.title",
      path: "/engagement/helpdesk/canned-replies",
      actions: [
        {
          id: "new-canned-reply",
          label: "views.canned.actions.new-canned-reply.label",
          icon: "plus",
          primary: true,
          operation: createHelpdeskCannedReply,
          to: "view:cannedForm",
        },
      ],
      search: "views.canned.search",
      filters: [
        {
          id: "kind",
          label: "views.canned.filters.kind.label",
        },
        {
          id: "team",
          label: "views.canned.filters.team.label",
        },
      ],
      columns: [
        {
          id: "sc",
          label: "views.canned.columns.sc.label",
          kind: "code",
        },
        {
          id: "title",
          label: "views.canned.columns.title.label",
          kind: "title",
        },
        {
          id: "kind",
          label: "views.canned.columns.kind.label",
          kind: "chip",
        },
        {
          id: "langs",
          label: "views.canned.columns.langs.label",
          kind: "text",
        },
        {
          id: "upd",
          label: "views.canned.columns.upd.label",
          kind: "date",
        },
      ],
      card: {
        title: "title",
        sub: "sc",
        chips: ["kind"],
        meta: ["langs", "upd"],
      },
      rowActions: [
        {
          id: "edit",
          label: "views.canned.rowActions.edit.label",
          icon: "edit",
          operation: updateHelpdeskCannedReply,
          to: "view:cannedForm",
        },
        {
          id: "delete",
          label: "views.canned.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteHelpdeskCannedReply,
          to: "dialog:cannedDelete",
        },
      ],
      open: "view:cannedForm",
      empty: {
        title: "views.canned.empty.title",
        body: "views.canned.empty.body",
        icon: "message",
        action: {
          id: "new-canned-reply",
          label: "views.canned.empty.action.label",
          primary: true,
          to: "view:cannedForm",
        },
      },
    },
    cannedForm: {
      kind: "form",
      title: "views.cannedForm.title",
      path: "/engagement/helpdesk/canned-replies/new",
      back: "canned",
      editPath: "/engagement/helpdesk/canned-replies/[id]",
      sections: [
        {
          id: "the-reply",
          title: "views.cannedForm.sections.the-reply.title",
          fields: [
            {
              id: "shortcut",
              label: "views.cannedForm.sections.the-reply.fields.shortcut.label",
              kind: "slug",
              required: true,
              width: "half",
              prefix: "/",
            },
            {
              id: "title",
              label: "views.cannedForm.sections.the-reply.fields.title.label",
              kind: "text",
              required: true,
              width: "half",
            },
            {
              id: "body",
              label: "views.cannedForm.sections.the-reply.fields.body.label",
              kind: "translations",
              help: "views.cannedForm.sections.the-reply.fields.body.help",
            },
          ],
        },
        {
          id: "who-uses-it",
          title: "views.cannedForm.sections.who-uses-it.title",
          fields: [
            {
              id: "shared",
              label: "views.cannedForm.sections.who-uses-it.fields.shared.label",
              kind: "toggle",
              help: "views.cannedForm.sections.who-uses-it.fields.shared.help",
            },
            {
              id: "departmentId",
              label: "views.cannedForm.sections.who-uses-it.fields.departmentId.label",
              kind: "select",
              help: "views.cannedForm.sections.who-uses-it.fields.departmentId.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "placeholders",
          type: "list",
          title: "views.cannedForm.side.placeholders.title",
          note: "views.cannedForm.side.placeholders.note",
          items: [
            {
              id: "requester-name",
              label: "views.cannedForm.side.placeholders.items.requester-name.label",
              description: "views.cannedForm.side.placeholders.items.requester-name.description",
            },
            {
              id: "agent-name",
              label: "views.cannedForm.side.placeholders.items.agent-name.label",
              description: "views.cannedForm.side.placeholders.items.agent-name.description",
            },
            {
              id: "conversation-number",
              label: "views.cannedForm.side.placeholders.items.conversation-number.label",
              description:
                "views.cannedForm.side.placeholders.items.conversation-number.description",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.cannedForm.submit.label",
        operation: createHelpdeskCannedReply,
        toast: "views.cannedForm.submit.toast",
      },
    },
    bans: {
      kind: "list",
      title: "views.bans.title",
      path: "/engagement/helpdesk/bans",
      filters: [
        {
          id: "state",
          label: "views.bans.filters.state.label",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.bans.columns.name.label",
          kind: "title",
        },
        {
          id: "covers",
          label: "views.bans.columns.covers.label",
          kind: "text",
        },
        {
          id: "reason",
          label: "views.bans.columns.reason.label",
          kind: "text",
        },
        {
          id: "until",
          label: "views.bans.columns.until.label",
          kind: "date",
        },
        {
          id: "state",
          label: "views.bans.columns.state.label",
          kind: "chip",
        },
      ],
      card: {
        title: "name",
        sub: "covers",
        chips: ["state"],
        meta: ["until", "reason"],
      },
      rowActions: [
        {
          id: "lift-the-ban",
          label: "views.bans.rowActions.lift-the-ban.label",
          icon: "undo",
          operation: liftHelpdeskBan,
          to: "dialog:lift",
        },
      ],
      callout: {
        tone: "info",
        body: "views.bans.callout.body",
      },
      empty: {
        title: "views.bans.empty.title",
        body: "views.bans.empty.body",
        icon: "ban",
      },
    },
  },
  dialogs: {
    filters: {
      kind: "form",
      icon: "search",
      title: "dialogs.filters.title",
      fields: [
        {
          id: "q",
          label: "dialogs.filters.fields.q.label",
          kind: "text",
          placeholder: "dialogs.filters.fields.q.placeholder",
        },
        {
          id: "dep",
          label: "dialogs.filters.fields.dep.label",
          kind: "select",
        },
        {
          id: "who",
          label: "dialogs.filters.fields.who.label",
          kind: "select",
        },
        {
          id: "kind",
          label: "dialogs.filters.fields.kind.label",
          kind: "select",
        },
        {
          id: "sess",
          label: "dialogs.filters.fields.sess.label",
          kind: "select",
        },
        {
          id: "st",
          label: "dialogs.filters.fields.st.label",
          kind: "select",
        },
        {
          id: "pr",
          label: "dialogs.filters.fields.pr.label",
          kind: "select",
        },
        {
          id: "tag",
          label: "dialogs.filters.fields.tag.label",
          kind: "text",
          placeholder: "dialogs.filters.fields.tag.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.filters.confirm.label",
        operation: listHelpdeskConversations,
      },
      toast: "dialogs.filters.toast",
    },
    requester: {
      kind: "confirm",
      icon: "user",
      title: "dialogs.requester.title",
      confirm: {
        id: "confirm",
        label: "dialogs.requester.confirm.label",
      },
    },
    transfer: {
      kind: "form",
      icon: "transfer",
      title: "dialogs.transfer.title",
      fields: [
        {
          id: "team",
          label: "dialogs.transfer.fields.team.label",
          kind: "select",
          help: "dialogs.transfer.fields.team.help",
        },
        {
          id: "note",
          label: "dialogs.transfer.fields.note.label",
          kind: "textarea",
          required: true,
          help: "dialogs.transfer.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.transfer.confirm.label",
        operation: transferHelpdeskChat,
      },
      toast: "dialogs.transfer.toast",
    },
    assign: {
      kind: "form",
      icon: "user",
      title: "dialogs.assign.title",
      body: "dialogs.assign.body",
      fields: [
        {
          id: "dep",
          label: "dialogs.assign.fields.dep.label",
          kind: "select",
          help: "dialogs.assign.fields.dep.help",
        },
        {
          id: "note",
          label: "dialogs.assign.fields.note.label",
          kind: "textarea",
          help: "dialogs.assign.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.assign.confirm.label",
        operation: assignHelpdeskConversation,
      },
      toast: "dialogs.assign.toast",
    },
    end: {
      kind: "confirm",
      icon: "x",
      title: "dialogs.end.title",
      body: "dialogs.end.body",
      confirm: {
        id: "confirm",
        label: "dialogs.end.confirm.label",
        operation: endHelpdeskChat,
      },
      toast: "dialogs.end.toast",
    },
    convert: {
      kind: "form",
      icon: "mail",
      title: "dialogs.convert.title",
      callout: {
        tone: "warning",
        body: "dialogs.convert.callout.body",
      },
      fields: [
        {
          id: "subject",
          label: "dialogs.convert.fields.subject.label",
          kind: "text",
          required: true,
        },
        {
          id: "priority",
          label: "dialogs.convert.fields.priority.label",
          kind: "select",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.convert.confirm.label",
        operation: convertHelpdeskChatToTicket,
      },
      toast: "dialogs.convert.toast",
    },
    redact: {
      kind: "form",
      tone: "danger",
      icon: "trash",
      title: "dialogs.redact.title",
      callout: {
        tone: "danger",
        body: "dialogs.redact.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.redact.fields.reason.label",
          kind: "text",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.redact.confirm.label",
        operation: redactHelpdeskConversationMessage,
      },
      toast: "dialogs.redact.toast",
    },
    editNote: {
      kind: "form",
      icon: "lock",
      title: "dialogs.editNote.title",
      fields: [
        {
          id: "body",
          label: "dialogs.editNote.fields.body.label",
          kind: "textarea",
          help: "dialogs.editNote.fields.body.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.editNote.confirm.label",
        operation: editHelpdeskConversationNote,
      },
      toast: "dialogs.editNote.toast",
    },
    ticket: {
      kind: "form",
      icon: "edit",
      title: "dialogs.ticket.title",
      fields: [
        {
          id: "subject",
          label: "dialogs.ticket.fields.subject.label",
          kind: "text",
        },
        {
          id: "status",
          label: "dialogs.ticket.fields.status.label",
          kind: "select",
          help: "dialogs.ticket.fields.status.help",
          options: [
            {
              id: "open",
              label: "dialogs.ticket.fields.status.options.open.label",
            },
            {
              id: "waiting-for-the-customer",
              label: "dialogs.ticket.fields.status.options.waiting-for-the-customer.label",
            },
            {
              id: "on-hold",
              label: "dialogs.ticket.fields.status.options.on-hold.label",
            },
            {
              id: "solved",
              label: "dialogs.ticket.fields.status.options.solved.label",
            },
          ],
        },
        {
          id: "priority",
          label: "dialogs.ticket.fields.priority.label",
          kind: "select",
          options: [
            {
              id: "low",
              label: "dialogs.ticket.fields.priority.options.low.label",
            },
            {
              id: "normal",
              label: "dialogs.ticket.fields.priority.options.normal.label",
            },
            {
              id: "high",
              label: "dialogs.ticket.fields.priority.options.high.label",
            },
            {
              id: "urgent",
              label: "dialogs.ticket.fields.priority.options.urgent.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.ticket.confirm.label",
        operation: updateHelpdeskTicket,
      },
      toast: "dialogs.ticket.toast",
    },
    tags: {
      kind: "form",
      icon: "tags",
      title: "dialogs.tags.title",
      fields: [
        {
          id: "tags",
          label: "dialogs.tags.fields.tags.label",
          kind: "tags",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.tags.confirm.label",
        operation: updateHelpdeskConversation,
      },
      toast: "dialogs.tags.toast",
    },
    spam: {
      kind: "confirm",
      icon: "flag",
      title: "dialogs.spam.title",
      body: "dialogs.spam.body",
      confirm: {
        id: "confirm",
        label: "dialogs.spam.confirm.label",
        operation: markHelpdeskConversationSpam,
      },
      toast: "dialogs.spam.toast",
    },
    guestLink: {
      kind: "confirm",
      icon: "link",
      title: "dialogs.guestLink.title",
      body: "dialogs.guestLink.body",
      confirm: {
        id: "confirm",
        label: "dialogs.guestLink.confirm.label",
        operation: reissueHelpdeskGuestLink,
      },
      toast: "dialogs.guestLink.toast",
    },
    overCapacity: {
      kind: "confirm",
      icon: "headset",
      title: "dialogs.overCapacity.title",
      body: "dialogs.overCapacity.body",
      confirm: {
        id: "confirm",
        label: "dialogs.overCapacity.confirm.label",
      },
    },
    newTicket: {
      kind: "form",
      icon: "plus",
      title: "dialogs.newTicket.title",
      fields: [
        {
          id: "who",
          label: "dialogs.newTicket.fields.who.label",
          kind: "radio",
          options: [
            {
              id: "an-account",
              label: "dialogs.newTicket.fields.who.options.an-account.label",
            },
            {
              id: "an-email-address",
              label: "dialogs.newTicket.fields.who.options.an-email-address.label",
              description: "dialogs.newTicket.fields.who.options.an-email-address.description",
            },
          ],
        },
        {
          id: "userId",
          label: "dialogs.newTicket.fields.userId.label",
          kind: "select",
          required: true,
        },
        {
          id: "email",
          label: "dialogs.newTicket.fields.email.label",
          kind: "email",
          required: true,
          width: "half",
        },
        {
          id: "name",
          label: "dialogs.newTicket.fields.name.label",
          kind: "text",
          width: "half",
        },
        {
          id: "subject",
          label: "dialogs.newTicket.fields.subject.label",
          kind: "text",
          required: true,
        },
        {
          id: "body",
          label: "dialogs.newTicket.fields.body.label",
          kind: "textarea",
          required: true,
        },
        {
          id: "dep",
          label: "dialogs.newTicket.fields.dep.label",
          kind: "select",
          width: "half",
        },
        {
          id: "pr",
          label: "dialogs.newTicket.fields.pr.label",
          kind: "select",
          width: "half",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.newTicket.confirm.label",
        operation: createHelpdeskTicket,
      },
      toast: "dialogs.newTicket.toast",
    },
    ban: {
      kind: "form",
      tone: "danger",
      icon: "ban",
      title: "dialogs.ban.title",
      callout: {
        tone: "info",
        body: "dialogs.ban.callout.body",
      },
      fields: [
        {
          id: "covers",
          label: "dialogs.ban.fields.covers.label",
          kind: "radio",
          options: [
            {
              id: "this-visitor-only",
              label: "dialogs.ban.fields.covers.options.this-visitor-only.label",
              description: "dialogs.ban.fields.covers.options.this-visitor-only.description",
            },
            {
              id: "and-the-address-they-came-from",
              label: "dialogs.ban.fields.covers.options.and-the-address-they-came-from.label",
              description:
                "dialogs.ban.fields.covers.options.and-the-address-they-came-from.description",
            },
            {
              id: "and-its-whole-network",
              label: "dialogs.ban.fields.covers.options.and-its-whole-network.label",
              description: "dialogs.ban.fields.covers.options.and-its-whole-network.description",
            },
          ],
        },
        {
          id: "until",
          label: "dialogs.ban.fields.until.label",
          kind: "radio",
          help: "dialogs.ban.fields.until.help",
          options: [
            {
              id: "until-lifted",
              label: "dialogs.ban.fields.until.options.until-lifted.label",
            },
            {
              id: "1-hour",
              label: "dialogs.ban.fields.until.options.1-hour.label",
            },
            {
              id: "1-day",
              label: "dialogs.ban.fields.until.options.1-day.label",
            },
            {
              id: "1-week",
              label: "dialogs.ban.fields.until.options.1-week.label",
            },
            {
              id: "30-days",
              label: "dialogs.ban.fields.until.options.30-days.label",
            },
          ],
        },
        {
          id: "reason",
          label: "dialogs.ban.fields.reason.label",
          kind: "text",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.ban.confirm.label",
        operation: createHelpdeskBan,
      },
      toast: "dialogs.ban.toast",
    },
    lift: {
      kind: "confirm",
      icon: "undo",
      title: "dialogs.lift.title",
      body: "dialogs.lift.body",
      confirm: {
        id: "confirm",
        label: "dialogs.lift.confirm.label",
        operation: liftHelpdeskBan,
      },
      toast: "dialogs.lift.toast",
    },
    cannedDelete: {
      kind: "confirm",
      tone: "danger",
      icon: "trash",
      title: "dialogs.cannedDelete.title",
      body: "dialogs.cannedDelete.body",
      confirm: {
        id: "confirm",
        label: "dialogs.cannedDelete.confirm.label",
        operation: deleteHelpdeskCannedReply,
      },
      toast: "dialogs.cannedDelete.toast",
    },
  },
};
