import {
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Campaign = Row<"listCampaigns", "campaigns">;

const campaign = (
  id: string,
  key: string,
  name: string,
  more: Partial<Campaign> = {},
): Campaign => ({
  id,
  key,
  name,
  discountKind: "PERCENT",
  value: 2000,
  percent: null,
  currencyCode: null,
  badgeLabel: null,
  scope: "ALL",
  targets: [],
  targetNames: [],
  startsAt: null,
  endsAt: null,
  priority: 0,
  stackable: false,
  isActive: true,
  active: true,
  ...more,
});

/** Invented campaigns: nothing here is anybody's. */
const seed = (): Campaign[] => [
  campaign("cmp_yalda", "yalda", "Winter night sale", {
    value: 1250,
    badgeLabel: "Sale",
    priority: 10,
    stackable: true,
    startsAt: "2026-12-16T00:00:00.000Z",
    endsAt: "2027-01-20T00:00:00.000Z",
  }),
  campaign("cmp_nuts", "nuts-week", "Nuts week", {
    discountKind: "FIXED",
    value: 50000,
    currencyCode: "EUR",
    scope: "TERM",
    targets: ["term_nuts"],
    targetNames: [{ id: "term_nuts", name: "Nuts" }],
    priority: 5,
  }),
  campaign("cmp_spring", "spring", "Spring opening", {
    startsAt: "2027-03-20T00:00:00.000Z",
    active: false,
    priority: 1,
  }),
  campaign("cmp_old", "old", "Old promotion", {
    isActive: false,
    active: false,
    endsAt: "2025-01-10T00:00:00.000Z",
  }),
];

export function campaignAnswers(): FixtureAnswer[] {
  let campaigns = seed();
  let made = 0;
  const missing = () =>
    refuse(404, "NOT_FOUND", "campaign.not_found", "There is no such campaign.");
  const tooHigh = () =>
    refuse(422, "VALIDATION_FAILED", "campaign.percent_too_high", "That percent is too high.");

  return [
    [listCampaigns, (request) => paged("campaigns", campaigns, request)],
    [
      getCampaign,
      ({ params }) => {
        const found = campaigns.find((one) => one.id === params.id);
        return found ? ok({ campaign: found }) : missing();
      },
    ],
    [
      createCampaign,
      ({ body }) => {
        if (campaigns.some((one) => one.key === body.key))
          return refuse(409, "CONFLICT", "campaign.exists", "A campaign has this key.");
        if (body.discountKind === "PERCENT" && Number(body.value) > 9000) return tooHigh();
        made += 1;
        const created = campaign(
          `cmp_new_${made}`,
          String(body.key),
          String(body.name),
          body as Partial<Campaign>,
        );
        campaigns = [...campaigns, created];
        return ok({ campaign: created }, 201);
      },
    ],
    [
      updateCampaign,
      ({ params, body }) => {
        const found = campaigns.find((one) => one.id === params.id);
        if (!found) return missing();
        if (body.discountKind === "PERCENT" && Number(body.value) > 9000) return tooHigh();
        const changed = { ...found, ...(body as Partial<Campaign>) };
        if (typeof body.isActive === "boolean") changed.active = body.isActive;
        campaigns = campaigns.map((one) => (one.id === found.id ? changed : one));
        return ok({ campaign: changed });
      },
    ],
    [
      deleteCampaign,
      ({ params }) => {
        if (!campaigns.some((one) => one.id === params.id)) return missing();
        campaigns = campaigns.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
  ];
}
