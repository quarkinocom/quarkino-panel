import { listReservations } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { formatDate, formatDateTime, formatRelativeUnit } from "@/lib/format";
import type {
  Chip,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
} from "@/lib/pages/binding";

import { ConvertDialog } from "./lazy";
import { HoldDialog } from "./HoldDialog";
import {
  contactOf,
  endsWithOrder,
  extendable,
  holderOf,
  movable,
  orderOf,
  pieceOf,
  running,
  type Hold,
} from "./hold";

const STATUSES = ["active", "expiring", "released", "consumed", "all"] as const;

const UNITS = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
] as const;

const inSeconds = (seconds: number, locale: string) => {
  const [unit, size] = UNITS.find(([, one]) => Math.abs(seconds) >= one) ?? UNITS[3];
  return formatRelativeUnit(Math.trunc(seconds / size), unit, { locale });
};

/** Time left is the server's count of it, never the browser's clock against the end. */
const left = (hold: Hold, { words, locale }: Reading): Chip | null => {
  if (hold.status !== "active" && hold.status !== "expiring") {
    return { label: words(hold.status === "released" ? "released" : "consumed"), tone: "neutral" };
  }
  if (endsWithOrder(hold)) return { label: words("ends-with-order"), tone: "neutral" };
  const seconds = hold.remainingSeconds;
  const label =
    typeof seconds === "number"
      ? inSeconds(seconds, locale)
      : formatDate(hold.expiresAt, { locale });
  return { label, tone: hold.status === "expiring" ? "warning" : "success" };
};

const list: ListBinding<Hold> = {
  kind: "list",
  operation: listReservations,
  rowId: ({ id }) => id,
  rowName: pieceOf,
  counts: [{ words: "count-total" }],
  columns: {
    piece: {
      value: (hold) => ({ title: pieceOf(hold), subtitle: hold.title ? hold.reference : null }),
    },
    qty: { value: ({ quantity }) => quantity },
    holder: {
      value: (hold, reading) => ({ title: holderOf(hold, reading), subtitle: contactOf(hold) }),
    },
    kind: {
      value: ({ holder }, { words }): Chip => ({ label: words(holder.kind), tone: "neutral" }),
    },
    since: { value: ({ heldSince }) => heldSince, sort: "created" },
    until: {
      value: (hold, { words, locale }) =>
        endsWithOrder(hold) ? words("no-end") : formatDateTime(hold.expiresAt, { locale }),
      sort: "expiry",
    },
    left: { value: left },
    ext: { value: ({ extensionCount }) => extensionCount },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) => STATUSES.map((value) => ({ value, label: words(value) })),
    },
  },
};

const values = (hold: Hold, reading: Reading) => ({
  holder: holderOf(hold, reading),
});

const extend: FormDialogBinding<Hold> = {
  kind: "form",
  fields: {
    hours: { name: "hours", rules: { min: 1, max: 8760 } },
    reason: { name: "reason", rules: { maxLength: 500 } },
  },
  says: ({ hours }, { expiresAt }, { words, locale }) =>
    Number(hours) > 0
      ? words("new-end", {
          date: formatDateTime(new Date(Date.parse(expiresAt) + Number(hours) * 3_600_000), {
            locale,
          }),
        })
      : null,
  // Its draft became an order meanwhile, or it was let go: no hours can be added.
  overtaken: ["order_desk.hold_ends_with_order", "order_desk.hold_not_active"],
  request: ({ hours, reason }, _page, hold) => ({
    params: { id: hold.id },
    body: {
      hours: typeof hours === "number" ? hours : Number(hours),
      reason: typeof reason === "string" ? reason.trim() : "",
    } satisfies Body<"extendReservation">,
  }),
};

const release: FormDialogBinding<Hold> = {
  kind: "form",
  values,
  fields: { reason: { name: "reason", rules: { maxLength: 500 } } },
  request: ({ reason }, _page, hold) => ({
    params: { id: hold.id },
    body: {
      reason: typeof reason === "string" ? reason.trim() : "",
    } satisfies Body<"releaseReservation">,
  }),
};

export const binding: PageBinding = {
  recordName: pieceOf,
  views: { list },
  actions: {
    extend: { when: extendable },
    release: { when: running },
    "move-onto-a-draft-order": { when: movable },
    "open-the-order": { href: (hold: Hold) => (endsWithOrder(hold) ? orderOf(hold) : null) },
    "open-the-draft": { href: (hold: Hold) => (endsWithOrder(hold) ? null : orderOf(hold)) },
  },
  dialogs: {
    hold: { kind: "custom", Component: HoldDialog },
    convert: { kind: "custom", Component: ConvertDialog },
    extend,
    release,
  },
};
