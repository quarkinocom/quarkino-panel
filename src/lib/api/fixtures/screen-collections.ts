import {
  addCollectionItem,
  createCollection,
  deleteCollection,
  getCollection,
  listCollectionItems,
  listCollections,
  removeCollectionItem,
  reorderCollectionItems,
  updateCollection,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Collection = Answer<"getCollection">["collection"];
type Item = Row<"listCollectionItems", "items">;

const collection = (
  id: string,
  key: string,
  title: string,
  more: Partial<Collection> = {},
): Collection => ({
  id,
  key,
  title,
  purpose: null,
  itemCount: 0,
  createdAt: "2026-11-03T08:00:00.000Z",
  updatedAt: "2026-12-01T08:00:00.000Z",
  version: "2026-12-19T08:41:02.000Z",
  ...more,
});

/** What the server calls a member. One it cannot name is null. */
const MEMBER_NAMES: Record<string, string> = {
  ent_1: "Spring collection",
  ent_2: "Linen care",
};

const item = (id: string, type: Item["memberType"], memberId: string, position: number): Item => ({
  id,
  memberType: type,
  memberId,
  name: MEMBER_NAMES[memberId] ?? null,
  position,
  visible: true,
  createdAt: "2026-11-03T08:00:00.000Z",
});

/** Invented shelves: the ids point at nothing. */
const seedCollections = (): Collection[] => [
  collection("col_start", "start-here", "Start here", {
    purpose: "Where a new visitor begins.",
    itemCount: 3,
  }),
  collection("col_rail", "homepage-rail", "Homepage rail", { itemCount: 0 }),
];

const seedItems = (): Record<string, Item[]> => ({
  col_start: [
    item("ci_1", "entry", "ent_1", 1),
    item("ci_2", "term", "term_bbb", 2),
    { ...item("ci_3", "user", "usr_ccc", 3), visible: false },
  ],
});

export function collectionAnswers(): FixtureAnswer[] {
  let collections = seedCollections();
  const items = seedItems();
  let made = 0;

  const missing = () =>
    refuse(404, "NOT_FOUND", "collections.not_found", "There is no such collection.");
  const find = (id: string | undefined) => collections.find((one) => one.id === id);
  const keep = (next: Collection): Collection => {
    collections = collections.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const counted = (id: string): Collection =>
    keep({ ...find(id)!, itemCount: (items[id] ?? []).length });

  return [
    [listCollections, (request) => paged("collections", collections, request)],
    [
      getCollection,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ collection: found }) : missing();
      },
    ],
    [
      createCollection,
      ({ body }) => {
        if (collections.some((one) => one.key === body.key)) {
          return refuse(409, "CONFLICT", "collections.key_taken", "A collection has this key.");
        }
        made += 1;
        const created = collection(`col_new_${made}`, String(body.key), String(body.title), {
          purpose: (body.purpose as string | undefined) ?? null,
        });
        collections = [...collections, created];
        return ok({ collection: created }, 201);
      },
    ],
    [
      updateCollection,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        return ok({ collection: keep({ ...found, ...(body as Partial<Collection>) }) });
      },
    ],
    [
      deleteCollection,
      ({ params }) => {
        if (!find(params.id)) return missing();
        collections = collections.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listCollectionItems,
      (request) => {
        if (!find(request.params.id)) return missing();
        return paged("items", items[request.params.id!] ?? [], request);
      },
    ],
    [
      addCollectionItem,
      ({ params, body }) => {
        if (!find(params.id)) return missing();
        const own = items[params.id!] ?? [];
        if (own.some((one) => one.memberId === body.memberId)) {
          return refuse(
            409,
            "CONFLICT",
            "collections.member_present",
            "That member is already in the collection.",
          );
        }
        const added = item(
          `ci_${own.length + 10}`,
          body.memberType as Item["memberType"],
          String(body.memberId),
          own.length + 1,
        );
        items[params.id!] = [...own, added];
        counted(params.id!);
        return ok({ item: added }, 201);
      },
    ],
    [
      removeCollectionItem,
      ({ params }) => {
        const own = items[params.id!] ?? [];
        if (!own.some((one) => one.id === params.itemId)) return missing();
        items[params.id!] = own
          .filter((one) => one.id !== params.itemId)
          .map((one, index) => ({ ...one, position: index + 1 }));
        counted(params.id!);
        return ok(null, 204);
      },
    ],
    [
      reorderCollectionItems,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const own = items[params.id!] ?? [];
        const wanted = (body.itemIds as string[]) ?? [];
        if (body.version !== found.version) {
          return refuse(
            409,
            "CONFLICT",
            "collection.arrangement_stale",
            "The order changed meanwhile. Reload and arrange again.",
          );
        }
        if (
          wanted.length !== own.length ||
          wanted.some((id) => !own.some((one) => one.id === id))
        ) {
          return refuse(
            400,
            "VALIDATION_FAILED",
            "collection.arrangement_missing",
            "The order must name every member once.",
          );
        }
        items[params.id!] = wanted.map((id, index) => ({
          ...own.find((one) => one.id === id)!,
          position: index + 1,
        }));
        return ok({
          collection: keep({ ...found, version: "2026-12-20T08:00:00.000Z" }),
        });
      },
    ],
  ];
}
