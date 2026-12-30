/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  convertReservation,
  extendReservation,
  listReservations,
  releaseReservation,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "reservations",
  nav: "commerce.reservations",
  title: "title",
  operations: [convertReservation, extendReservation, listReservations, releaseReservation],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/commerce/reservations",
      filters: [
        {
          id: "status",
          label: "views.list.filters.status.label",
        },
      ],
      columns: [
        {
          id: "piece",
          label: "views.list.columns.piece.label",
          kind: "title",
        },
        {
          id: "qty",
          label: "views.list.columns.qty.label",
          kind: "num",
        },
        {
          id: "holder",
          label: "views.list.columns.holder.label",
          kind: "text",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chip",
        },
        {
          id: "since",
          label: "views.list.columns.since.label",
          kind: "date",
        },
        {
          id: "until",
          label: "views.list.columns.until.label",
          kind: "text",
        },
        {
          id: "left",
          label: "views.list.columns.left.label",
          kind: "chip",
        },
        {
          id: "ext",
          label: "views.list.columns.ext.label",
          kind: "num",
        },
      ],
      card: {
        title: "piece",
        sub: "holder",
        chips: ["left"],
        meta: ["kind", "until"],
        end: "qty",
      },
      rowActions: [
        {
          id: "details",
          label: "views.list.rowActions.details.label",
          icon: "eye",
          operation: listReservations,
          to: "dialog:hold",
        },
        {
          id: "extend",
          label: "views.list.rowActions.extend.label",
          icon: "clock",
          operation: extendReservation,
          to: "dialog:extend",
        },
        {
          id: "move-onto-a-draft-order",
          label: "views.list.rowActions.move-onto-a-draft-order.label",
          icon: "receipt",
          operation: convertReservation,
          to: "dialog:convert",
        },
        {
          id: "open-the-order",
          label: "views.list.rowActions.open-the-order.label",
          icon: "external",
        },
        {
          id: "open-the-draft",
          label: "views.list.rowActions.open-the-draft.label",
          icon: "external",
        },
        {
          id: "release",
          label: "views.list.rowActions.release.label",
          icon: "undo",
          tone: "danger",
          operation: releaseReservation,
          to: "dialog:release",
        },
      ],
      open: "dialog:hold",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "clock",
      },
    },
  },
  dialogs: {
    hold: {
      kind: "form",
      icon: "clock",
      title: "dialogs.hold.title",
      design: ["callout", "fields", "list", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.hold.confirm.label",
      },
    },
    extend: {
      kind: "form",
      icon: "clock",
      title: "dialogs.extend.title",
      body: "dialogs.extend.body",
      callout: {
        tone: "info",
        body: "dialogs.extend.callout.body",
      },
      fields: [
        {
          id: "hours",
          label: "dialogs.extend.fields.hours.label",
          kind: "number",
          required: true,
          ltr: true,
          help: "dialogs.extend.fields.hours.help",
        },
        {
          id: "reason",
          label: "dialogs.extend.fields.reason.label",
          kind: "textarea",
          required: true,
          help: "dialogs.extend.fields.reason.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.extend.confirm.label",
        operation: extendReservation,
      },
      toast: "dialogs.extend.toast",
    },
    release: {
      kind: "form",
      tone: "danger",
      title: "dialogs.release.title",
      body: "dialogs.release.body",
      callout: {
        tone: "warning",
        body: "dialogs.release.callout.body",
      },
      fields: [
        {
          id: "reason",
          label: "dialogs.release.fields.reason.label",
          kind: "textarea",
          required: true,
          placeholder: "dialogs.release.fields.reason.placeholder",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.release.confirm.label",
        operation: releaseReservation,
      },
      toast: "dialogs.release.toast",
    },
    convert: {
      kind: "form",
      icon: "receipt",
      title: "dialogs.convert.title",
      body: "dialogs.convert.body",
      fields: [
        {
          id: "draft",
          label: "dialogs.convert.fields.draft.label",
          kind: "select",
          required: true,
          help: "dialogs.convert.fields.draft.help",
        },
      ],
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.convert.confirm.label",
        operation: convertReservation,
      },
      toast: "dialogs.convert.toast",
    },
  },
};
