import {
  exportNewsletterSubscribers,
  getNewsletterSubscriber,
  listNewsletterSubscribers,
  unsubscribeNewsletterSubscriber,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Subscriber = Row<"listNewsletterSubscribers", "subscribers">;

const subscriber = (
  id: string,
  email: string,
  consentStatus: string,
  source: string,
  createdAt: string,
  more: Partial<Subscriber> = {},
): Subscriber => ({
  id,
  email,
  consentStatus,
  source,
  createdAt,
  confirmedAt: consentStatus === "PENDING" ? null : createdAt,
  unsubscribedAt: null,
  userId: null,
  user: null,
  ...more,
});

const account = (id: string, displayName: string) => ({
  userId: id,
  user: { id, displayName, avatarUrl: null, deleted: false },
});

/** Invented addresses: nothing here is anybody's. */
const seed = (): Subscriber[] => [
  subscriber("nl_1", "negar@example.test", "SUBSCRIBED", "CHECKOUT", "2026-12-20T08:00:00.000Z", {
    ...account("usr_negar", "Negar Rezaei"),
  }),
  subscriber("nl_2", "reader.one@example.test", "PENDING", "FOOTER", "2026-12-20T06:00:00.000Z"),
  subscriber(
    "nl_3",
    "amir@example.test",
    "SUBSCRIBED",
    "REGISTRATION",
    "2026-03-23T08:00:00.000Z",
    {
      ...account("usr_amir", "Amir Kazemi"),
    },
  ),
  subscriber("nl_4", "reza@example.test", "UNSUBSCRIBED", "FOOTER", "2025-06-23T08:00:00.000Z", {
    ...account("usr_reza", "Reza Akbari"),
    unsubscribedAt: "2026-12-01T08:00:00.000Z",
  }),
  subscriber("nl_5", "sara@example.test", "SUBSCRIBED", "JOURNAL", "2026-05-08T08:00:00.000Z"),
  subscriber("nl_6", "zahra@example.test", "SUBSCRIBED", "ADMIN", "2025-01-25T08:00:00.000Z", {
    user: { id: "usr_gone", displayName: "Erased account", avatarUrl: null, deleted: true },
    userId: "usr_gone",
  }),
];

export function newsletterAnswers(): FixtureAnswer[] {
  let rows = seed();
  const missing = () =>
    refuse(404, "NOT_FOUND", "newsletter.subscriber_not_found", "There is no such address.");
  const matching = ({ consentStatus, source }: Record<string, string>) =>
    rows.filter(
      (row) =>
        (!consentStatus || row.consentStatus === consentStatus) &&
        (!source || row.source === source),
    );
  return [
    [
      exportNewsletterSubscribers,
      ({ query }) =>
        file(
          "newsletter-subscribers.csv",
          [
            "email,consent,source",
            ...matching(query).map((row) => [row.email, row.consentStatus, row.source].join(",")),
          ].join("\n"),
        ),
    ],
    [
      getNewsletterSubscriber,
      ({ params }) => {
        const found = rows.find(({ id }) => id === params.id);
        return found ? ok(found) : missing();
      },
    ],
    [
      unsubscribeNewsletterSubscriber,
      ({ params }) => {
        const found = rows.find(({ id }) => id === params.id);
        if (!found) return missing();
        // Somebody who had left keeps their first time.
        const left: Subscriber = {
          ...found,
          consentStatus: "UNSUBSCRIBED",
          unsubscribedAt: found.unsubscribedAt ?? "2026-12-21T09:00:00.000Z",
        };
        rows = rows.map((one) => (one.id === left.id ? left : one));
        return ok(left);
      },
    ],
    [
      listNewsletterSubscribers,
      (request) => {
        return paged("subscribers", matching(request.query), request);
      },
    ],
  ];
}
