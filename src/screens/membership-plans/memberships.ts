import {
  listMemberships,
  listMembershipPlans,
  listUsers,
} from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type {
  Chip,
  ChoiceSource,
  ColumnBindings,
  ListBinding,
  Reading,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { userOption } from "../users/pick";
import { WalletOwner } from "../wallets/WalletOwner";

export type Membership = Row<"listMemberships", "subscriptions">;
export type Renewal = NonNullable<Membership["renewals"]>[number];

const DAY = 86_400_000;

/**
 * The start of the day after so many days, so that "within a week" holds all of
 * its last day and stays the same question until midnight.
 */
export const endOfDays = (days: number, now = Date.now()): string => {
  const at = new Date(now + (days + 1) * DAY);
  at.setUTCHours(0, 0, 0, 0);
  return at.toISOString();
};

/** The people the rows name, and only them: a shop has more than a page can read. */
export const people: ChoiceSource = {
  operation: listUsers,
  byIds: "ids",
  choice: (user: Row<"listUsers", "users">) => userOption(user),
};

const TONES: Record<Membership["status"], Chip["tone"]> = {
  PENDING: "info",
  ACTIVE: "success",
  EXPIRED: "neutral",
  CANCELLED: "neutral",
  SUSPENDED: "warning",
};
const STATUSES = Object.keys(TONES) as Membership["status"][];

export const statusOf = ({ inGrace, status }: Membership, { words }: Reading): Chip =>
  inGrace
    ? { label: words("in-grace"), tone: "warning" }
    : { label: words(`status.${status}`), tone: TONES[status] };

export const sourceOf = ({ source }: Membership, { words }: Reading): Chip => ({
  label: words(`source.${source}`),
  tone: source === "GRANTED" ? "info" : "neutral",
});

/** When it ends, and until when it is held after that. */
export function endOf(
  { endsAt, graceEndsAt, inGrace }: Pick<Membership, "endsAt" | "graceEndsAt" | "inGrace">,
  { locale, words }: Reading,
): string {
  if (!endsAt) return words("no-end");
  const end = formatDate(endsAt, { locale });
  return inGrace && graceEndsAt
    ? words("grace-until", { end, until: formatDate(graceEndsAt, { locale }) })
    : end;
}

const columns: ColumnBindings<Membership> = {
  u: { value: ({ userId }) => userId, names: people },
  p: {
    value: ({ autoRenew, planKey, planName }, { words }) => ({
      title: planName || planKey,
      subtitle: autoRenew ? words("auto-renews") : undefined,
    }),
  },
  src: { value: sourceOf },
  st: { value: statusOf },
  end: { value: endOf, sort: "endsAt" },
};

const rows = {
  operation: listMemberships,
  rowId: ({ id }: Membership) => id,
  rowName: ({ planKey, planName }: Membership) => planName || planKey,
};

/** What an operator gave is never charged again, so it has no cycles. */
export const renews = ({ source }: Pick<Membership, "source">) => source === "PURCHASED";

export const memberships: ListBinding<Membership> = {
  kind: "list",
  ...rows,
  Above: WalletOwner,
  columns,
  filters: {
    plan: {
      key: "planId",
      choices: {
        operation: listMembershipPlans,
        choice: ({ id, name }: Row<"listMembershipPlans", "plans">) => ({ value: id, label: name }),
      },
    },
    status: {
      key: "status",
      options: ({ words }) => STATUSES.map((value) => ({ value, label: words(`status.${value}`) })),
    },
    source: {
      key: "source",
      options: ({ words }) =>
        (["PURCHASED", "GRANTED"] as const).map((value) => ({
          value,
          label: words(`source.${value}`),
        })),
    },
    "ends-before": {
      key: "expiringBefore",
      options: ({ words }) =>
        [7, 30, 90].map((days) => ({ value: endOfDays(days), label: words(`ends-${days}`) })),
    },
  },
  savedViews: {
    resource: "memberships",
    presets: {
      operation: listMemberships,
      items: [
        {
          id: "ending",
          label: "preset-ending",
          filters: () => ({ status: "ACTIVE", expiringBefore: endOfDays(7) }),
        },
        { id: "given", label: "preset-given", filters: () => ({ source: "GRANTED" }) },
      ],
    },
  },
};

/** The latest holders of one plan. */
export const holders: TableBlockBinding<Membership> = {
  kind: "table",
  ...rows,
  query: ({ id }) => ({ filters: { planId: id ?? "" } }),
  empty: "no-holders",
  columns: { u: columns.u!, src: columns.src!, st: columns.st!, end: columns.end! },
};
