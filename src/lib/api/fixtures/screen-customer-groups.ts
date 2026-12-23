import {
  createCustomerGroup,
  createPriceList,
  deleteCustomerGroup,
  deletePriceList,
  getCustomerGroup,
  getPriceList,
  grantCustomerMembership,
  listCustomerGroupMemberships,
  listCustomerGroups,
  listCustomerMemberships,
  revokeCustomerMembership,
  setCustomerGroupMembership,
  listPriceLists,
  updateCustomerGroup,
  updatePriceList,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Group = Row<"listCustomerGroups", "groups">;
type PriceList = Row<"listPriceLists", "priceLists">;
type Membership = Answer<"listCustomerMemberships">["subscriptions"][number];

const membership = (
  id: string,
  planId: string,
  planKey: string,
  planName: string,
  more: Partial<Membership>,
): Membership => ({
  id,
  planId,
  planKey,
  planName,
  planCategoryId: "cat_gold",
  status: "ACTIVE",
  source: "GRANTED",
  inGrace: false,
  autoRenew: false,
  entitlements: [],
  orderId: null,
  paidAt: null,
  cancelledAt: null,
  graceEndsAt: null,
  startsAt: "2026-12-03T08:00:00.000Z",
  endsAt: "2027-03-03T08:00:00.000Z",
  createdAt: "2026-12-03T08:00:00.000Z",
  renewals: [],
  ...more,
});

/** One invented customer's memberships: one given, one bought and late, one over. */
const seedMemberships = (): Record<string, Membership[]> => ({
  usr_negar: [
    membership("sub_given", "plan_gold", "gold-monthly", "Gold, monthly", {}),
    membership("sub_supporter", "plan_supporter", "supporter", "Supporter", {
      source: "PURCHASED",
      orderId: "ord_1",
      inGrace: true,
      startsAt: "2026-11-11T08:00:00.000Z",
      endsAt: "2026-12-11T08:00:00.000Z",
      graceEndsAt: "2026-12-25T08:00:00.000Z",
    }),
    membership("sub_old", "plan_gold_year", "gold-yearly", "Gold, yearly", {
      source: "PURCHASED",
      status: "EXPIRED",
      startsAt: "2024-09-22T08:00:00.000Z",
      endsAt: "2025-09-23T08:00:00.000Z",
    }),
  ],
});

const group = (id: string, key: string, name: string, more: Partial<Group> = {}): Group => ({
  id,
  key,
  name,
  isDefault: false,
  taxExempt: false,
  priceDisplayMode: "INCLUSIVE",
  sortOrder: 10,
  memberCount: 0,
  ...more,
});

const priceList = (
  id: string,
  key: string,
  name: string,
  more: Partial<PriceList> = {},
): PriceList => ({
  id,
  key,
  name,
  currencyCode: "IRT",
  groupId: null,
  isActive: true,
  priority: 10,
  validFrom: null,
  validTo: null,
  ...more,
});

/** Invented groups and lists: nothing here is anybody's pricing. */
const seedGroups = (): Group[] => [
  group("grp_retail", "retail", "Retail", { isDefault: true, memberCount: 120 }),
  group("grp_wholesale", "wholesale", "Wholesale", {
    taxExempt: true,
    priceDisplayMode: "EXCLUSIVE",
    sortOrder: 20,
    memberCount: 48,
  }),
  group("grp_gold", "gold", "Gold members", { sortOrder: 30, memberCount: 6 }),
  group("grp_staff", "staff", "Staff", { sortOrder: 40 }),
];

const seedLists = (): PriceList[] => [
  priceList("pl_wholesale", "wholesale-irt", "Wholesale, toman", {
    groupId: "grp_wholesale",
    validTo: "2027-03-03T00:00:00.000Z",
  }),
  priceList("pl_old", "wholesale-old", "Old wholesale", {
    groupId: "grp_wholesale",
    isActive: false,
    priority: 5,
  }),
  priceList("pl_fair", "fair-2days", "Two-day fair", {
    priority: 50,
    validFrom: "2099-12-26T00:00:00.000Z",
    validTo: "2099-12-28T00:00:00.000Z",
  }),
  priceList("pl_gold_eur", "gold-eur", "Gold, euro", { groupId: "grp_gold", currencyCode: "EUR" }),
];

export function customerGroupAnswers(): FixtureAnswer[] {
  let groups = seedGroups();
  let lists = seedLists();
  /** Lists that hold prices: deleting one asks for `force`. */
  const priced = new Map([["pl_wholesale", 148]]);
  let made = 0;
  const held = new Map<string, string[]>([["usr_negar", ["grp_wholesale", "grp_gold"]]]);
  const subscriptions = seedMemberships();
  const groupsOf = (userId: string) =>
    (held.get(userId) ?? [])
      .map((id) => findGroup(id))
      .filter((one): one is Group => one !== undefined)
      .sort(
        (a, b) =>
          Number(b.taxExempt) - Number(a.taxExempt) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
      );
  const nobody = () => refuse(404, "NOT_FOUND", "user.not_found", "There is no such user.");

  const missingGroup = () =>
    refuse(404, "NOT_FOUND", "customer_group.not_found", "There is no such group.");
  const missingList = () =>
    refuse(404, "NOT_FOUND", "price_list.not_found", "There is no such price list.");
  const findGroup = (id: string | undefined) => groups.find((one) => one.id === id);
  const findList = (id: string | undefined) => lists.find((one) => one.id === id);
  const keyTaken = (key: string) =>
    refuse(409, "CONFLICT", key, "Something else already has this key.");

  /** One group is the default: making another one demotes it. */
  const keepGroup = (next: Group): Group => {
    groups = groups.map((one) =>
      one.id === next.id ? next : next.isDefault ? { ...one, isDefault: false } : one,
    );
    return next;
  };
  const keepList = (next: PriceList): PriceList => {
    lists = lists.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [
      listCustomerGroupMemberships,
      ({ params }) =>
        params.userId?.startsWith("usr_") ? ok({ groups: groupsOf(params.userId) }) : nobody(),
    ],
    [
      setCustomerGroupMembership,
      ({ params, body }) => {
        const { groupKey, member } = body as { groupKey: string; member: boolean };
        const found = groups.find(({ key }) => key === groupKey);
        if (!found) return missingGroup();
        const now = (held.get(params.userId!) ?? []).filter((id) => id !== found.id);
        held.set(params.userId!, member ? [...now, found.id] : now);
        return ok({ groups: groupsOf(params.userId!) });
      },
    ],
    [
      listCustomerMemberships,
      ({ params }) =>
        params.userId?.startsWith("usr_")
          ? ok({ subscriptions: subscriptions[params.userId] ?? [] })
          : nobody(),
    ],
    [
      grantCustomerMembership,
      ({ params, body }) => {
        const { planId, endsAt } = body as { planId: string; endsAt?: string | null };
        const given = membership(`sub_new_${++made}`, planId, planId, planId, {
          endsAt: endsAt ?? null,
        });
        subscriptions[params.userId!] = [given, ...(subscriptions[params.userId!] ?? [])];
        return ok({ subscription: given }, 201);
      },
    ],
    [
      revokeCustomerMembership,
      ({ params }) => {
        const own = subscriptions[params.userId!] ?? [];
        const found = own.find(({ id }) => id === params.subscriptionId);
        if (!found) return nobody();
        const taken = {
          ...found,
          status: "CANCELLED" as const,
          cancelledAt: "2026-12-21T10:00:00.000Z",
        };
        subscriptions[params.userId!] = own.map((one) => (one.id === found.id ? taken : one));
        return ok({ subscription: taken });
      },
    ],
    [listCustomerGroups, (request) => paged("groups", groups, request)],
    [
      getCustomerGroup,
      ({ params }) => {
        const found = findGroup(params.id);
        return found ? ok({ group: found } satisfies Answer<"getCustomerGroup">) : missingGroup();
      },
    ],
    [
      getPriceList,
      ({ params }) => {
        const found = findList(params.id);
        return found ? ok({ priceList: found } satisfies Answer<"getPriceList">) : missingList();
      },
    ],
    [
      createCustomerGroup,
      ({ body }) => {
        if (groups.some((one) => one.key === body.key)) return keyTaken("customer_group.key_taken");
        made += 1;
        const created = group(`grp_new_${made}`, String(body.key), String(body.name), {
          ...(body as Partial<Group>),
        });
        groups = [...groups, created];
        return ok({ group: keepGroup(created) } satisfies Answer<"createCustomerGroup">, 201);
      },
    ],
    [
      updateCustomerGroup,
      ({ params, body }) => {
        const found = findGroup(params.id);
        if (!found) return missingGroup();
        if (found.isDefault && body.isDefault === false) {
          return refuse(
            409,
            "CONFLICT",
            "customer_group.default_required",
            "Make another group the default instead.",
          );
        }
        return ok({ group: keepGroup({ ...found, ...(body as Partial<Group>) }) });
      },
    ],
    [
      deleteCustomerGroup,
      ({ params }) => {
        const found = findGroup(params.id);
        if (!found) return missingGroup();
        if (found.isDefault) {
          return refuse(409, "CONFLICT", "customer_group.is_default", "The default group stays.");
        }
        const held = lists.filter((one) => one.groupId === found.id).length;
        if (found.memberCount || held) {
          return refuse(
            409,
            "CONFLICT",
            "customer_group.in_use",
            `${found.memberCount ?? 0} members and ${held} price lists are in it.`,
          );
        }
        groups = groups.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
    [
      listPriceLists,
      (request) => {
        const { groupId, currencyCode } = request.query;
        const found = lists
          .filter((one) => groupId === undefined || one.groupId === groupId)
          .filter((one) => currencyCode === undefined || one.currencyCode === currencyCode);
        return paged("priceLists", found, request);
      },
    ],
    [
      createPriceList,
      ({ body }) => {
        if (lists.some((one) => one.key === body.key)) return keyTaken("price_list.key_taken");
        made += 1;
        const created = priceList(`pl_new_${made}`, String(body.key), String(body.name), {
          ...(body as Partial<PriceList>),
        });
        lists = [...lists, created];
        return ok({ priceList: created } satisfies Answer<"createPriceList">, 201);
      },
    ],
    [
      updatePriceList,
      ({ params, body }) => {
        const found = findList(params.id);
        if (!found) return missingList();
        return ok({ priceList: keepList({ ...found, ...(body as Partial<PriceList>) }) });
      },
    ],
    [
      deletePriceList,
      ({ params, query }) => {
        const found = findList(params.id);
        if (!found) return missingList();
        const prices = priced.get(found.id) ?? 0;
        if (prices > 0 && query.force !== "true") {
          return refuse(
            409,
            "CONFLICT",
            "price_list.has_prices",
            `The list holds ${prices} prices.`,
          );
        }
        lists = lists.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
  ];
}
