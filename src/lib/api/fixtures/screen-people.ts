import { getPerson, listPeople } from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Person = Row<"listPeople", "people">;

const person = (id: string, relations: Person["relations"], more: Partial<Person>): Person => ({
  id,
  firstName: null,
  lastName: null,
  email: null,
  phone: null,
  firstRelationAt: relations.map(({ firstAt }) => firstAt).sort()[0]!,
  lastRelationAt: relations
    .map(({ lastAt }) => lastAt)
    .sort()
    .at(-1)!,
  relations,
  summaries: { "commerce.orders": { count: 0 } },
  ...more,
});

const tie = (key: string, firstAt: string, lastAt = firstAt) => ({ key, firstAt, lastAt });

/** What a page of one person says of their orders beside the count. */
const NEGAR_ORDERS = {
  count: 7,
  lastPaidAt: "2026-11-23T10:00:00.000Z",
  spend: [
    { currency: "IRT", orders: 6, totalMinor: 12_400_000, refundedMinor: 0 },
    { currency: "EUR", orders: 1, totalMinor: 8_600, refundedMinor: 0 },
  ],
};

const PEOPLE: Person[] = [
  person(
    "usr_negar",
    [
      tie("commerce.orders", "2025-10-04T08:00:00.000Z", "2026-12-21T09:48:00.000Z"),
      tie("helpdesk.messages", "2026-10-27T08:00:00.000Z", "2026-12-18T09:00:00.000Z"),
    ],
    {
      firstName: "Negar",
      lastName: "Rezaei",
      email: "negar@example.com",
      phone: "+989120000000",
      summaries: { "commerce.orders": { count: NEGAR_ORDERS.count } },
    },
  ),
  person("usr_ali", [tie("engagement.posts", "2025-11-30T08:00:00.000Z")], {
    firstName: "Ali",
    lastName: "Nouri",
    email: "ali@example.com",
  }),
  person("usr_phone", [tie("commerce.waitlist", "2026-12-18T08:00:00.000Z")], {
    phone: "+989120000002",
  }),
  // A module the panel has no words for ties them, and nothing here reaches them.
  person("usr_bare", [tie("loyalty.points", "2026-12-17T08:00:00.000Z")], {}),
];

export function peopleAnswers(): FixtureAnswer[] {
  return [
    [
      listPeople,
      (request) => {
        const sought = (request.query.q ?? "").toLowerCase();
        return paged(
          "people",
          PEOPLE.filter(({ firstName, lastName, email, phone }) =>
            [firstName, lastName, email, phone].join(" ").toLowerCase().includes(sought),
          ),
          request,
        );
      },
    ],
    [
      getPerson,
      ({ params }) => {
        const found = PEOPLE.find(({ id }) => id === params.id);
        if (!found) return refuse(404, "NOT_FOUND", "user.not_found", "There is no such person.");
        return ok({
          person:
            found.id === "usr_negar"
              ? { ...found, summaries: { "commerce.orders": NEGAR_ORDERS } }
              : found,
        });
      },
    ],
  ];
}
