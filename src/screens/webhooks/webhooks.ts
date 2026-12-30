import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Subscription = NonNullable<Answer<"getWebhookSubscription">["webhookSubscription"]>;
export type Item = Row<"listWebhookSubscriptions", "webhookSubscriptions">;
export type Delivery = Row<"listWebhookDeliveries", "webhookDeliveries">;
export type EventKind = Answer<"listWebhookEvents">["events"][number];

/** On, off, or on and failing: what a person needs from a row at a glance. */
export function stateOf(
  one: Pick<Item, "enabled" | "failingSince" | "disabledReason">,
  { words }: Reading,
): Chip {
  if (!one.enabled) {
    return one.disabledReason
      ? { label: words("off-by-system"), tone: "danger" }
      : { label: words("off"), tone: "neutral" };
  }
  return one.failingSince
    ? { label: words("failing"), tone: "danger" }
    : { label: words("on"), tone: "success" };
}

export function statusOf(
  { status, resends }: Pick<Delivery, "status" | "resends">,
  reading: Reading,
): Chip {
  const chip = statusChip(status, reading);
  return resends > 0
    ? { ...chip, label: reading.words("resent", { status: chip.label, count: resends }) }
    : chip;
}

export function statusChip(status: Delivery["status"], { words }: Reading): Chip {
  return status === "DELIVERED"
    ? { label: words("delivered"), tone: "success" }
    : status === "FAILED"
      ? { label: words("failed"), tone: "danger" }
      : { label: words("pending"), tone: "warning" };
}

export function stabilityChip(
  { stability }: Pick<EventKind, "stability">,
  { words }: Reading,
): Chip {
  return stability === "stable"
    ? { label: words("stable"), tone: "success" }
    : { label: words("experimental"), tone: "warning" };
}
