import { listRefundAttempts, resolveRefundAttempt } from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Attempt = Answer<"resolveRefundAttempt">["attempt"];

const attempt = (
  id: string,
  orderNumber: string,
  outcome: string,
  amountMinor: number,
  currency: string,
  claimedAt: string,
): Attempt => ({
  id,
  orderId: `ord_${id}`,
  orderNumber,
  outcome,
  amountMinor,
  currency,
  providerKey: "gateway",
  claimedAt,
  answeredAt: null,
  failureReason: null,
  refundRef: null,
  refundRefSource: null,
  resolutionNote: null,
  resolvedAt: null,
  resolvedByActorId: null,
});

/** Invented refunds the gateway never answered; every figure is in the smallest unit of its currency. */
export function refundAttemptAnswers(): FixtureAnswer[] {
  let attempts: Attempt[] = [
    attempt("ra_1", "QK-10377", "ERROR", 2190000, "IRT", "2026-12-17T15:08:00.000Z"),
    attempt("ra_2", "QK-10401", "ERROR", 1250, "EUR", "2026-12-18T09:00:00.000Z"),
    // Asked of the gateway days ago and never answered.
    attempt("ra_3", "QK-10415", "PENDING", 480000, "IRT", "2026-12-18T11:30:00.000Z"),
  ];
  return [
    [
      listRefundAttempts,
      (request) =>
        paged(
          "attempts",
          // As the contract says: a pending refund older than fifteen minutes is listed too.
          attempts.filter(
            ({ id, outcome }) =>
              request.query.ids === id ||
              (!request.query.ids && (outcome === "ERROR" || outcome === "PENDING")),
          ),
          request,
        ),
    ],
    [
      resolveRefundAttempt,
      ({ params, body }) => {
        const found = attempts.find(({ id }) => id === params.id);
        if (!found) {
          return refuse(404, "NOT_FOUND", "refund.attempt_not_found", "There is no such attempt.");
        }
        if (found.outcome === "SUCCEEDED" || found.outcome === "FAILED") {
          return refuse(
            409,
            "CONFLICT",
            "refund.already_settled",
            "This attempt is already settled.",
          );
        }
        const next: Attempt = {
          ...found,
          outcome: String(body.outcome),
          resolutionNote: String(body.note),
          refundRef: body.refundRef ? String(body.refundRef) : null,
          resolvedAt: "2026-12-21T08:00:00.000Z",
        };
        attempts = attempts.map((one) => (one.id === next.id ? next : one));
        return ok({ attempt: next });
      },
    ],
  ];
}
