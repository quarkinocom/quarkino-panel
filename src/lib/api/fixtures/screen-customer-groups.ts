import {
  createCustomerGroup,
  createPriceList,
  deleteCustomerGroup,
  deletePriceList,
  getCustomerGroup,
  getPriceList,
  listCustomerGroups,
  listPriceLists,
  updateCustomerGroup,
  updatePriceList,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Group = Row<"listCustomerGroups", "groups">;
type PriceList = Row<"listPriceLists", "priceLists">;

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
