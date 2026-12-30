/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createIpBlock,
  getIpBlockOverview,
  liftIpBlock,
  listIpBlocks,
  listLoginAttempts,
  listSensitiveActions,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "security",
  nav: "system.security",
  title: "title",
  operations: [
    createIpBlock,
    getIpBlockOverview,
    liftIpBlock,
    listIpBlocks,
    listLoginAttempts,
    listSensitiveActions,
  ],
  views: {
    overview: {
      kind: "custom",
      title: "views.overview.title",
      subtitle: "views.overview.subtitle",
      path: "/system/security",
      actions: [
        {
          id: "sign-in-attempts",
          label: "views.overview.actions.sign-in-attempts.label",
          icon: "key",
          operation: listLoginAttempts,
          to: "view:attempts",
        },
        {
          id: "thresholds",
          label: "views.overview.actions.thresholds.label",
          icon: "sliders",
          operation: listSensitiveActions,
          to: "view:policies",
        },
        {
          id: "block-an-address",
          label: "views.overview.actions.block-an-address.label",
          icon: "shield",
          primary: true,
          operation: createIpBlock,
          to: "dialog:block",
        },
      ],
    },
    blocks: {
      kind: "list",
      title: "views.blocks.title",
      subtitle: "views.blocks.subtitle",
      path: "/system/security/blocks",
      back: "overview",
      actions: [
        {
          id: "block-an-address",
          label: "views.blocks.actions.block-an-address.label",
          icon: "shield",
          primary: true,
          operation: createIpBlock,
          to: "dialog:block",
        },
      ],
      filters: [
        {
          id: "action",
          label: "views.blocks.filters.action.label",
        },
        {
          id: "made-by",
          label: "views.blocks.filters.made-by.label",
        },
        {
          id: "created",
          label: "views.blocks.filters.created.label",
        },
        {
          id: "ends",
          label: "views.blocks.filters.ends.label",
        },
      ],
      columns: [
        {
          id: "who",
          label: "views.blocks.columns.who.label",
          kind: "title",
        },
        {
          id: "act",
          label: "views.blocks.columns.act.label",
          kind: "code",
        },
        {
          id: "by",
          label: "views.blocks.columns.by.label",
          kind: "chip",
        },
        {
          id: "n",
          label: "views.blocks.columns.n.label",
          kind: "num",
        },
        {
          id: "reason",
          label: "views.blocks.columns.reason.label",
          kind: "text",
        },
        {
          id: "ends",
          label: "views.blocks.columns.ends.label",
          kind: "date",
        },
      ],
      card: {
        title: "who",
        sub: "reason",
        chips: ["by"],
        meta: ["act", "ends"],
        end: "n",
      },
      rowActions: [
        {
          id: "details",
          label: "views.blocks.rowActions.details.label",
          icon: "eye",
          operation: listIpBlocks,
          to: "view:block",
        },
        {
          id: "copy-the-full-hash",
          label: "views.blocks.rowActions.copy-the-full-hash.label",
          icon: "copy",
          toast: "views.blocks.rowActions.copy-the-full-hash.toast",
        },
        {
          id: "lift-the-block",
          label: "views.blocks.rowActions.lift-the-block.label",
          icon: "undo",
          operation: liftIpBlock,
          to: "dialog:lift",
        },
      ],
      open: "view:block",
      empty: {
        title: "views.blocks.empty.title",
        body: "views.blocks.empty.body",
        icon: "shieldCheck",
        action: {
          id: "block-an-address",
          label: "views.blocks.empty.action.label",
          icon: "shield",
          to: "dialog:block",
        },
      },
    },
    block: {
      kind: "custom",
      title: "views.block.title",
      subtitle: "views.block.subtitle",
      path: "/system/security/blocks/[id]",
      back: "blocks",
    },
    attempts: {
      kind: "list",
      title: "views.attempts.title",
      subtitle: "views.attempts.subtitle",
      path: "/system/security/attempts",
      back: "overview",
      actions: [
        {
          id: "block-an-address",
          label: "views.attempts.actions.block-an-address.label",
          icon: "shield",
          operation: createIpBlock,
          to: "dialog:block",
        },
      ],
      search: "views.attempts.search",
      filters: [
        {
          id: "result",
          label: "views.attempts.filters.result.label",
        },
        {
          id: "where",
          label: "views.attempts.filters.where.label",
        },
        {
          id: "when",
          label: "views.attempts.filters.when.label",
        },
      ],
      columns: [
        {
          id: "at",
          label: "views.attempts.columns.at.label",
          kind: "date",
        },
        {
          id: "e",
          label: "views.attempts.columns.e.label",
          kind: "text",
        },
        {
          id: "r",
          label: "views.attempts.columns.r.label",
          kind: "chip",
        },
        {
          id: "m",
          label: "views.attempts.columns.m.label",
          kind: "code",
        },
        {
          id: "ip",
          label: "views.attempts.columns.ip.label",
          kind: "code",
        },
        {
          id: "ua",
          label: "views.attempts.columns.ua.label",
          kind: "text",
        },
        {
          id: "sig",
          label: "views.attempts.columns.sig.label",
          kind: "chips",
        },
      ],
      card: {
        title: "e",
        sub: "ip",
        chips: ["r"],
        meta: ["at", "m"],
      },
      rowActions: [
        {
          id: "attempt-details",
          label: "views.attempts.rowActions.attempt-details.label",
          icon: "eye",
          operation: listLoginAttempts,
          to: "dialog:attempt",
        },
        {
          id: "block-this-address",
          label: "views.attempts.rowActions.block-this-address.label",
          icon: "shield",
          operation: createIpBlock,
          to: "dialog:block",
        },
      ],
      open: "dialog:attempt",
      empty: {
        title: "views.attempts.empty.title",
        body: "views.attempts.empty.body",
        icon: "shieldCheck",
      },
    },
    policies: {
      kind: "custom",
      title: "views.policies.title",
      subtitle: "views.policies.subtitle",
      path: "/system/security/thresholds",
      back: "overview",
    },
  },
  dialogs: {
    block: {
      kind: "form",
      icon: "shield",
      title: "dialogs.block.title",
      body: "dialogs.block.body",
      callout: {
        tone: "warning",
        body: "dialogs.block.callout.body",
      },
      fields: [
        {
          id: "network",
          label: "dialogs.block.fields.network.label",
          kind: "toggle",
          help: "dialogs.block.fields.network.help",
        },
        {
          id: "cidr",
          label: "dialogs.block.fields.cidr.label",
          kind: "text",
          required: true,
          ltr: true,
          help: "dialogs.block.fields.cidr.help",
        },
        {
          id: "action",
          label: "dialogs.block.fields.action.label",
          kind: "select",
          help: "dialogs.block.fields.action.help",
        },
        {
          id: "expiresAt",
          label: "dialogs.block.fields.expiresAt.label",
          kind: "datetime",
          required: true,
          help: "dialogs.block.fields.expiresAt.help",
        },
        {
          id: "reason",
          label: "dialogs.block.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.block.fields.reason.help",
        },
        {
          id: "note",
          label: "dialogs.block.fields.note.label",
          kind: "textarea",
          help: "dialogs.block.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.block.confirm.label",
        operation: createIpBlock,
      },
      toast: "dialogs.block.toast",
    },
    blockWide: {
      kind: "form",
      tone: "danger",
      icon: "alert",
      title: "dialogs.blockWide.title",
      body: "dialogs.blockWide.body",
      callout: {
        tone: "warning",
        body: "dialogs.blockWide.callout.body",
      },
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.blockWide.confirm.label",
        operation: createIpBlock,
      },
      toast: "dialogs.blockWide.toast",
    },
    lift: {
      kind: "form",
      icon: "undo",
      title: "dialogs.lift.title",
      body: "dialogs.lift.body",
      callout: {
        tone: "info",
        body: "dialogs.lift.callout.body",
      },
      fields: [
        {
          id: "note",
          label: "dialogs.lift.fields.note.label",
          kind: "textarea",
          help: "dialogs.lift.fields.note.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.lift.confirm.label",
        operation: liftIpBlock,
      },
      toast: "dialogs.lift.toast",
    },
    attempt: {
      kind: "form",
      title: "dialogs.attempt.title",
      design: ["fields", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.attempt.confirm.label",
      },
    },
  },
};
