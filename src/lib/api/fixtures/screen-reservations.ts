import {
  convertReservation,
  extendReservation,
  listReservations,
  releaseReservation,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Hold = Row<"listReservations", "holds">;

const hold = (
  id: string,
  title: string,
  reference: string,
  status: string,
  remainingSeconds: number | null,
  holder: Hold["holder"],
  extensionCount = 0,
): Hold => ({
  id,
  title,
  reference,
  status,
  remainingSeconds,
  holder,
  productEntryId: `pe_${id}`,
  quantity: 1,
  heldSince: "2026-12-19T09:12:00.000Z",
  extensionCount,
  expiresAt: new Date(
    Date.parse("2026-12-21T08:00:00.000Z") + (remainingSeconds ?? 0) * 1000,
  ).toISOString(),
});

/** Invented holds. What is left is the server's count, never the browser's clock. */
export function reservationAnswers(): FixtureAnswer[] {
  let holds: Hold[] = [
    hold("res_1", "Linen coat, M", "REF-1048", "expiring", 2520, {
      kind: "customer",
      name: "Negar Rezaei",
      email: "negar@example.test",
      userId: "usr_negar",
    }),
    hold(
      "res_4",
      "Brass lamp",
      "REF-0508",
      "active",
      null,
      { kind: "order", name: "Hossein Moradi", email: "hossein@example.test", orderId: "ord_2" },
      2,
    ),
    hold("res_2", "Clay vase", "REF-1050", "active", 86400, { kind: "guest" }),
    hold("res_3", "Oak stool", "REF-1033", "released", 0, { kind: "draft", orderId: "ord_9" }),
  ];
  return [
    [
      listReservations,
      (request) => {
        const wanted = request.query.status ?? "active";
        const rows =
          wanted === "all"
            ? holds
            : holds.filter(({ status }) =>
                wanted === "active"
                  ? status === "active" || status === "expiring"
                  : status === wanted,
              );
        return paged("holds", rows, request);
      },
    ],
    [
      extendReservation,
      ({ params, body }) => {
        const found = holds.find(({ id }) => id === params.id);
        if (!found)
          return refuse(404, "NOT_FOUND", "reservation.not_found", "There is no such hold.");
        if (found.status !== "active" && found.status !== "expiring") {
          return refuse(422, "UNPROCESSABLE", "reservation.expired", "This hold is no longer on.");
        }
        if (Number(body.hours) > 72) {
          return refuse(422, "UNPROCESSABLE", "reservation.extension_too_long", "Over the bound.");
        }
        const expiresAt = new Date(
          Date.parse(found.expiresAt) + Number(body.hours) * 3600_000,
        ).toISOString();
        holds = holds.map((one) =>
          one.id === found.id
            ? {
                ...one,
                expiresAt,
                status: "active",
                remainingSeconds: (one.remainingSeconds ?? 0) + Number(body.hours) * 3600,
              }
            : one,
        );
        return ok({ ok: true, expiresAt, overridden: false });
      },
    ],
    [
      convertReservation,
      ({ params, body }) => {
        const found = holds.find(({ id }) => id === params.id);
        if (!found)
          return refuse(404, "NOT_FOUND", "order_desk.hold_not_found", "There is no such hold.");
        if (found.status !== "active" && found.status !== "expiring")
          return refuse(409, "CONFLICT", "order_desk.hold_not_active", "This hold is not on.");
        if (found.holder.kind === "draft")
          return refuse(409, "CONFLICT", "order_desk.piece_already_on_draft", "It is on a draft.");
        const orderId = String(body.orderId);
        holds = holds.map((one) =>
          one.id === found.id ? { ...one, holder: { kind: "draft", orderId } } : one,
        );
        // The draft as far as these holds know it: the order desk's own fixtures
        // answer what it holds and costs when it is read.
        return ok({
          order: {
            id: orderId,
            orderNumber: orderId,
            status: "draft",
            paymentStatus: "PENDING",
            totalCents: 0,
            lines: [],
          },
          couponsDropped: [],
          problems: [],
        });
      },
    ],
    [
      releaseReservation,
      ({ params }) => {
        const found = holds.find(({ id }) => id === params.id);
        if (!found)
          return refuse(404, "NOT_FOUND", "reservation.not_found", "There is no such hold.");
        holds = holds.map((one) => (one.id === found.id ? { ...one, status: "released" } : one));
        return ok({ ok: true, expiresAt: found.expiresAt, overridden: false });
      },
    ],
  ];
}
