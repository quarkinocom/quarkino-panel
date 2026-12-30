import {
  createClaimReason,
  decideClaimItem,
  deleteClaimReason,
  getClaim,
  inspectClaimItem,
  listClaimReasonsForAdmin,
  listClaims,
  raiseClaimAtDesk,
  transitionClaim,
  updateClaimReason,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

/** As the list has it: what accepting would give back is on the claim's own page. */
type Claim = Row<"listClaims", "claims">;
type Item = Claim["items"][number];
type Reason = Answer<"listClaimReasonsForAdmin">["reasons"][number];

const line = (id: string, more: Partial<Item> = {}): Item => ({
  id,
  orderLineId: `ol_${id}`,
  title: "Linen shirt",
  reference: `REF-${id}`,
  requestedQty: 2,
  acceptedQty: 0,
  outcome: "PENDING",
  damaged: false,
  condition: null,
  inspectedReason: null,
  rejectedReason: null,
  claimedReason: null,
  decidedAt: null,
  lineGrossMinor: 1450000,
  ...more,
});

/** What the server calls its shipped states. */
const STATE_NAMES: Record<string, string> = {
  raised: "Raised",
  received: "Goods received",
  inspected: "Inspected",
  finalised: "Finalised",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const claim = (id: string, stateKey: string, more: Partial<Claim> = {}): Claim => ({
  id,
  claimNumber: `RT-${id.slice(-4)}`,
  orderId: `ord_${id}`,
  orderNumber: "QK-10377",
  reasonKey: "damaged",
  reasonName: "Damaged",
  stateKey,
  stateName: STATE_NAMES[stateKey] ?? stateKey,
  stateNameKey: `claim.state.${stateKey}`,
  raisedAt: "2026-12-15T08:00:00.000Z",
  receivedAt: null,
  resolvedAt: null,
  deadlineAt: "2027-01-14T08:00:00.000Z",
  note: "The box was wet.",
  evidenceAssetIds: [],
  refundedMinor: 0,
  currency: "IRT",
  customerUserId: "usr_negar",
  customer: { name: "Negar Rezaei", email: "negar@example.test", phone: "+989120000000" },
  items: [line("it_1"), line("it_2")],
  ...more,
});

const seed = (): Claim[] => [
  claim("clm_2041", "raised", { evidenceAssetIds: ["med_1", "med_2"] }),
  claim("clm_2040", "received", { receivedAt: "2026-12-18T08:00:00.000Z" }),
  claim("clm_2039", "inspected", {
    receivedAt: "2026-12-17T08:00:00.000Z",
    items: [
      line("it_3", {
        outcome: "ACCEPTED",
        acceptedQty: 1,
        rejectedReason: "One of the two had been used.",
        decidedAt: "2026-12-19T08:00:00.000Z",
      }),
      line("it_4", {
        outcome: "REJECTED",
        rejectedReason: "Worn",
        decidedAt: "2026-12-19T08:00:00.000Z",
      }),
    ],
  }),
  claim("clm_2030", "finalised", {
    resolvedAt: "2026-12-10T08:00:00.000Z",
    refundedMinor: 12500,
    currency: "EUR",
    customerUserId: null,
  }),
];

const reasons = (): Reason[] => [
  {
    id: "rsn_1",
    key: "withdrawal",
    name: "Withdrawal",
    nameKey: "claims.reason.withdrawal",
    deadlineDays: 14,
    requiresEvidence: false,
    restocks: true,
    isActive: true,
    isSystem: true,
    sortOrder: 1,
  },
  {
    id: "rsn_2",
    key: "damaged",
    name: "Damaged",
    nameKey: null,
    deadlineDays: 30,
    requiresEvidence: true,
    restocks: false,
    isActive: true,
    isSystem: false,
    sortOrder: 2,
  },
  {
    id: "rsn_3",
    key: "authenticity",
    name: "Authenticity",
    nameKey: null,
    deadlineDays: null,
    requiresEvidence: false,
    restocks: false,
    isActive: true,
    isSystem: false,
    sortOrder: 3,
  },
];

export function claimAnswers(): FixtureAnswer[] {
  let claims = seed();
  let rules = reasons();
  const find = (id: string | undefined) => claims.find((one) => one.id === id);
  const missing = () => refuse(404, "NOT_FOUND", "claim.not_found", "There is no such return.");
  const keep = (next: Claim) => {
    claims = claims.map((one) => (one.id === next.id ? next : one));
    return ok({ claim: next });
  };
  const missingReason = () =>
    refuse(404, "NOT_FOUND", "claim.reason_not_found", "There is no such reason.");

  return [
    [
      listClaims,
      (request) => {
        const { reasonKey, stateKey } = request.query;
        const rows = claims.filter(
          (one) =>
            (!reasonKey || one.reasonKey === reasonKey) && (!stateKey || one.stateKey === stateKey),
        );
        return paged("claims", rows, request);
      },
    ],
    [
      raiseClaimAtDesk,
      ({ body }) => {
        const asked = body as Body<"raiseClaimAtDesk">;
        const reason = rules.find(({ key }) => key === asked.reasonKey);
        if (!reason) return missingReason();
        // The invented order was delivered long ago: a short window has passed.
        if (
          reason.deadlineDays !== null &&
          reason.deadlineDays !== undefined &&
          reason.deadlineDays < 30
        )
          return refuse(
            422,
            "VALIDATION_FAILED",
            "claim.window_closed",
            "This reason's window has passed for this order.",
          );
        const made = claim(`clm_${3000 + claims.length}`, "raised", {
          orderId: asked.orderId,
          reasonKey: reason.key,
          reasonName: reason.name,
          note: asked.note ?? null,
          items: asked.items.map(({ orderLineId, quantity }, at) =>
            line(`it_new_${at}`, { orderLineId, requestedQty: quantity }),
          ),
        });
        claims = [made, ...claims];
        return ok({ claim: made }, 201);
      },
    ],
    // Before the one-claim route: "reasons" is not a claim id.
    [listClaimReasonsForAdmin, () => ok({ reasons: rules })],
    [
      getClaim,
      ({ params }) => {
        const found = find(params.id);
        return found
          ? ok({
              claim: {
                ...found,
                // Once it is over, what moved is `refundedMinor`.
                refundIfAccepted: found.resolvedAt
                  ? null
                  : {
                      itemsMinor: 1_450_000,
                      shippingMinor: 140_000,
                      totalMinor: 1_590_000,
                      cardMinor: 1_431_000,
                      walletMinor: 159_000,
                    },
              },
            })
          : missing();
      },
    ],
    [
      transitionClaim,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const to = String(body.toStateKey);
        if (to === "finalised" && found.items.some(({ outcome }) => outcome === "PENDING")) {
          return refuse(
            409,
            "CONFLICT",
            "claim.item_undecided",
            "Every item needs a decision before it is finalised.",
          );
        }
        if (to === "rejected" && !body.note && !found.items.some((one) => one.rejectedReason)) {
          return refuse(
            422,
            "VALIDATION_FAILED",
            "claim.move_rejection_reason_required",
            "Say why the return is rejected.",
          );
        }
        if (to === "cancelled" && body.confirm !== true) {
          return refuse(422, "VALIDATION_FAILED", "claim.confirm_needed", "Confirm the move.");
        }
        const now = "2026-12-21T09:00:00.000Z";
        return keep({
          ...found,
          stateKey: to,
          stateName: STATE_NAMES[to] ?? to,
          stateNameKey: `claim.state.${to}`,
          ...(to === "received" ? { receivedAt: now } : {}),
          ...(["finalised", "rejected", "cancelled"].includes(to) ? { resolvedAt: now } : {}),
        });
      },
    ],
    [
      inspectClaimItem,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        return keep({
          ...found,
          items: found.items.map((one) =>
            one.id === body.claimItemId
              ? {
                  ...one,
                  damaged: body.damaged === true,
                  condition: (body.condition as string | null) ?? null,
                  inspectedReason: (body.inspectedReason as string | null) ?? null,
                }
              : one,
          ),
        });
      },
    ],
    [
      decideClaimItem,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const target = found.items.find((one) => one.id === body.claimItemId);
        if (target && target.outcome !== "PENDING") {
          return refuse(
            409,
            "CONFLICT",
            "claim.item_already_decided",
            "This item has been decided.",
          );
        }
        return keep({
          ...found,
          items: found.items.map((one) =>
            one.id === body.claimItemId
              ? {
                  ...one,
                  outcome: body.outcome as Item["outcome"],
                  acceptedQty:
                    body.outcome === "ACCEPTED" ? Number(body.acceptedQty ?? one.requestedQty) : 0,
                  rejectedReason: (body.rejectedReason as string | null | undefined) ?? null,
                  decidedAt: "2026-12-21T09:00:00.000Z",
                }
              : one,
          ),
        });
      },
    ],
    [
      createClaimReason,
      ({ body }) => {
        if (rules.some(({ key }) => key === body.key)) {
          return refuse(409, "CONFLICT", "claim.reason_exists", "That key is taken.");
        }
        const made: Reason = {
          id: `rsn_${rules.length + 1}`,
          key: String(body.key),
          name: String(body.name),
          nameKey: null,
          deadlineDays: (body.deadlineDays as number | null) ?? null,
          requiresEvidence: body.requiresEvidence === true,
          restocks: body.restocks === true,
          isActive: body.isActive !== false,
          isSystem: false,
          sortOrder: Number(body.sortOrder ?? rules.length + 1),
        };
        rules = [...rules, made];
        return ok({ reason: made }, 201);
      },
    ],
    [
      updateClaimReason,
      ({ params, body }) => {
        const found = rules.find(({ key }) => key === params.key);
        if (!found) return missingReason();
        const next = { ...found, ...(body as Partial<Reason>) };
        rules = rules.map((one) => (one.key === found.key ? next : one));
        return ok({ reason: next });
      },
    ],
    [
      deleteClaimReason,
      ({ params }) => {
        const found = rules.find(({ key }) => key === params.key);
        if (!found) return missingReason();
        if (found.isSystem) {
          return refuse(409, "CONFLICT", "claim.reason_is_shipped", "Switch it off instead.");
        }
        rules = rules.filter(({ key }) => key !== params.key);
        return ok(null, 204);
      },
    ],
  ];
}
