import type { Answer } from "@/lib/api/shapes";

type Outcome = Pick<Answer<"absorbUser">, "moved" | "steps">;

/** What the panel has words for. Anything newer is counted together, under "other". */
const TABLES: ReadonlySet<string> = new Set([
  "Order",
  "Claim",
  "PaymentTransaction",
  "PaymentMandate",
  "CouponRedemption",
  "StockWaitlistEntry",
  "WarrantyRegistration",
  "Case",
  "CaseDocument",
  "FormSubmission",
  "UgcPost",
  "HelpdeskConversation",
  "HelpdeskVisitor",
  "ChatBotUpdate",
  "EntryVisit",
  "PushSubscription",
  "UserNotification",
]);
const STEPS: ReadonlySet<string> = new Set(["addressesMoved", "phonesMoved", "sessionsRevoked"]);

/** What a merge would move, by kind, the known ones first and the rest as one. */
export function movedOf({ moved, steps }: Outcome): { kind: string; count: number }[] {
  const known: { kind: string; count: number }[] = [];
  let other = 0;
  const take = (names: ReadonlySet<string>, counts: Readonly<Record<string, unknown>>) => {
    for (const [kind, count] of Object.entries(counts)) {
      if (typeof count !== "number" || count <= 0) continue;
      if (names.has(kind)) known.push({ kind, count });
      else other += count;
    }
  };
  take(TABLES, moved);
  for (const step of Object.values(steps)) {
    if (typeof step === "object" && step !== null) take(STEPS, step as Record<string, unknown>);
  }
  return other > 0 ? [...known, { kind: "other", count: other }] : known;
}
