import {
  createDivision,
  deleteDivision,
  getDivision,
  getDivisionPack,
  installDivisionPack,
  listDivisionPacks,
  listDivisions,
  moveDivision,
  reorderDivisions,
  searchDivisions,
  setDivisionTranslation,
  uninstallDivisionPack,
  updateDivision,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Place = Row<"listDivisions", "divisions">;
type Division = Answer<"getDivision">["division"];

type Pack = Answer<"listDivisionPacks">["items"][number];

const READ = "2026-12-23";
const VERSION = "2026.12.23";
const WIKIDATA = {
  name: "Wikidata",
  url: "https://www.wikidata.org/",
  license: "CC0-1.0",
  retrieved: READ,
};

const packsNow = (): Pack[] => [
  {
    key: "ir",
    title: "Iran: provinces and cities",
    description: "The provinces of Iran with their ISO codes, and the cities of each.",
    country: "IR",
    levels: ["PROVINCE", "CITY"],
    requires: [],
    license: "CC0-1.0",
    attribution: null,
    sources: [WIKIDATA],
    version: VERSION,
    rowCount: 1305,
    install: {
      status: "INSTALLED",
      version: "2026.9.1",
      rowCount: 1301,
      error: null,
      conflicts: [],
      installedAt: "2026-10-02T09:00:00.000Z",
      updatedAt: "2026-10-02T09:00:00.000Z",
      updateAvailable: true,
    },
  },
  {
    key: "ir-tehran-neighbourhoods",
    title: "Iran: Tehran neighbourhoods",
    description: "The neighbourhoods of the city of Tehran.",
    country: "IR",
    levels: ["NEIGHBOURHOOD"],
    requires: ["ir"],
    license: "CC-BY-4.0",
    attribution: "Place data from Wikidata (CC0) and GeoNames (geonames.org, CC BY 4.0).",
    sources: [
      WIKIDATA,
      {
        name: "GeoNames",
        url: "https://www.geonames.org/",
        license: "CC-BY-4.0",
        retrieved: READ,
      },
    ],
    version: VERSION,
    rowCount: 138,
    install: {
      status: "FAILED",
      version: null,
      rowCount: 0,
      error: "2 place(s) another source holds stand where this pack would put its own.",
      conflicts: [
        {
          key: "ir-tehran-niavaran",
          name: "Niavaran",
          level: "NEIGHBOURHOOD",
          heldBy: "custom:niavaran",
        },
        {
          key: "ir-tehran-tajrish",
          name: "Tajrish",
          level: "NEIGHBOURHOOD",
          heldBy: "custom:tajrish",
        },
      ],
      installedAt: null,
      updatedAt: "2026-12-26T09:00:00.000Z",
      updateAvailable: false,
    },
  },
];

const LEVELS = ["CONTINENT", "COUNTRY", "PROVINCE", "CITY", "TOWN", "NEIGHBOURHOOD"];

/** `level, name, codes and what is inside`, from the top down. */
type Seed = [level: string, name: string, code?: string | null, inside?: Seed[]];

const WORLD: Seed[] = [
  [
    "CONTINENT",
    "Asia",
    null,
    [
      [
        "COUNTRY",
        "Iran",
        "IR",
        [
          [
            "PROVINCE",
            "Tehran",
            "IR-23",
            [
              ["CITY", "Tehran"],
              ["CITY", "Shemiranat"],
              ["CITY", "Rey"],
              ["CITY", "Eslamshahr"],
              ["CITY", "Old Shahriar"],
            ],
          ],
          ["PROVINCE", "Isfahan", "IR-10", [["CITY", "Isfahan"]]],
          ["PROVINCE", "Fars", "IR-07"],
          ["PROVINCE", "Alborz", "IR-30"],
        ],
      ],
      ["COUNTRY", "Turkey", "TR"],
    ],
  ],
  ["CONTINENT", "Europe", null, [["COUNTRY", "Germany", "DE"]]],
];

function planted(): Place[] {
  const places: Place[] = [];
  const plant = (seeds: Seed[], parent: Place | null) =>
    seeds.forEach(([level, name, code = null, inside = []], sortOrder) => {
      const id = `div_${places.length + 1}`;
      const place: Place = {
        id,
        name,
        level,
        parentId: parent?.id ?? null,
        depth: parent ? parent.depth + 1 : 0,
        path: `${parent?.path ?? "/"}${id}/`,
        sortOrder,
        isActive: name !== "Old Shahriar",
        countryCode: level === "COUNTRY" ? code : null,
        isoCode: level === "PROVINCE" ? code : null,
        latitude: code === "IR-23" ? 35.69 : null,
        longitude: code === "IR-23" ? 51.39 : null,
        packKey: level === "CITY" ? "ir" : null,
        sourceKey: level === "CITY" ? `ir:${id}` : null,
        translations: { en: name },
      };
      places.push(place);
      plant(inside, place);
    });
  plant(WORLD, null);
  return places;
}

export function divisionAnswers(): FixtureAnswer[] {
  let places = planted();
  let packs = packsNow();
  const packOf = (key: unknown) => packs.find((one) => one.key === key);
  const noPack = () =>
    refuse(404, "NOT_FOUND", "division_packs.not_found", "No division pack has that key.");
  const setJob = (pack: Pack, status: NonNullable<Pack["install"]>["status"]): Pack => ({
    ...pack,
    install: {
      version: null,
      rowCount: 0,
      installedAt: null,
      updateAvailable: false,
      ...pack.install,
      status,
      error: null,
      conflicts: [],
      updatedAt: new Date().toISOString(),
    },
  });
  /** No worker runs here: a job is over the first time it is asked about. */
  const finish = (pack: Pack): Pack => {
    if (pack.install?.status === "UNINSTALLING") return { ...pack, install: null };
    if (pack.install?.status !== "INSTALLING") return pack;
    const done = setJob(pack, "INSTALLED");
    return {
      ...done,
      install: {
        ...done.install!,
        version: pack.version,
        rowCount: pack.rowCount,
        installedAt: done.install!.updatedAt,
        updateAvailable: false,
      },
    };
  };
  const keep = (next: Pack) => {
    packs = packs.map((one) => (one.key === next.key ? next : one));
    return next;
  };
  const find = (id: unknown) => places.find((one) => one.id === id);
  const inside = (id: string | null) =>
    places.filter((one) => one.parentId === id).toSorted((a, b) => a.sortOrder - b.sortOrder);
  const above = ({ parentId }: Place): Division["ancestors"] => {
    const parent = find(parentId);
    return parent
      ? [...above(parent), { id: parent.id, name: parent.name, level: parent.level }]
      : [];
  };
  /** As the list and the single read answer it: a write leaves these two out. */
  const seen = (place: Place): Place => ({
    ...place,
    displayName: place.name,
    childCount: inside(place.id).length,
  });
  const whole = (place: Place): Division => ({ ...seen(place), ancestors: above(place) });
  const missing = () => refuse(404, "NOT_FOUND", "geo.not_found", "There is no such place.");
  const bad = (key: string, message: string) => refuse(400, "BAD_REQUEST", key, message);

  /** What the server says to a place of this level, name and code there. */
  const refusal = (place: Partial<Place>, parent: Place | undefined) => {
    if (parent && LEVELS.indexOf(place.level!) <= LEVELS.indexOf(parent.level)) {
      return bad("geo.level_not_deeper", `${place.level} cannot be inside ${parent.level}.`);
    }
    if (place.level === "COUNTRY" && !place.countryCode) {
      return bad("geo.country_code_required", "A country needs its two-letter code.");
    }
    if (place.level !== "COUNTRY" && place.countryCode) {
      return bad("geo.country_code_not_allowed", "Only a country has a country code.");
    }
    const taken = inside(parent?.id ?? null).some(
      (one) => one.id !== place.id && one.name === place.name && one.level === place.level,
    );
    return taken
      ? refuse(409, "CONFLICT", "geo.sibling_name_taken", "This name is already taken here.")
      : null;
  };

  return [
    [
      listDivisions,
      (request) => {
        const { parentId, level, isActive } = request.query;
        const rows = places.filter(
          (one) =>
            (parentId === undefined || (one.parentId ?? "") === parentId) &&
            (level === undefined || one.level === level) &&
            (isActive === undefined || String(one.isActive) === isActive),
        );
        return paged("divisions", rows.map(seen), request);
      },
    ],
    [
      reorderDivisions,
      ({ body }) => {
        const order = body.orderedIds as string[];
        const parentId = (body.parentId as string | null) ?? null;
        const siblings = inside(parentId).map(({ id }) => id);
        const rest = siblings.filter((id) => !order.includes(id));
        if (order.some((id) => !siblings.includes(id))) {
          return bad("geo.reorder_siblings", "These are not all in one place.");
        }
        places = places.map((one) =>
          siblings.includes(one.id)
            ? { ...one, sortOrder: [...order, ...rest].indexOf(one.id) }
            : one,
        );
        return ok({ divisions: inside(parentId) });
      },
    ],
    [
      searchDivisions,
      (request) => {
        const { q, level, isActive, ...query } = request.query;
        if (!q) return refuse(400, "VALIDATION", "validation.failed", "Say what to look for.");
        const rows = places
          .filter((one) => one.name.toLowerCase().includes(q.toLowerCase()))
          .filter((one) => !level || one.level === level)
          .filter((one) => !isActive || String(one.isActive) === isActive)
          .map(whole);
        return paged("divisions", rows, { ...request, query });
      },
    ],
    [
      getDivision,
      ({ params }) => {
        const place = find(params.id);
        return place ? ok({ division: whole(place) }) : missing();
      },
    ],
    [
      createDivision,
      ({ body }) => {
        const parent = find(body.parentId);
        const wanted = body as Partial<Place>;
        const refused = refusal(wanted, parent);
        if (refused) return refused;
        const id = `div_${Date.now().toString(36)}`;
        const place: Place = {
          countryCode: null,
          isoCode: null,
          latitude: null,
          longitude: null,
          isActive: true,
          ...wanted,
          id,
          name: String(body.name),
          level: String(body.level),
          parentId: parent?.id ?? null,
          depth: parent ? parent.depth + 1 : 0,
          path: `${parent?.path ?? "/"}${id}/`,
          sortOrder: inside(parent?.id ?? null).length,
        };
        places.push(place);
        return ok({ division: whole(place) }, 201);
      },
    ],
    [
      updateDivision,
      ({ params, body }) => {
        const place = find(params.id);
        if (!place) return missing();
        const next: Place = { ...place, ...(body as Partial<Place>) };
        const refused = refusal(next, find(place.parentId));
        if (refused) return refused;
        places = places.map((one) => (one.id === place.id ? next : one));
        return ok({ division: whole(next) });
      },
    ],
    [
      moveDivision,
      ({ params, body }) => {
        const place = find(params.id);
        if (!place) return missing();
        const parent = find(body.parentId);
        if (parent?.path.startsWith(place.path)) {
          return bad("geo.cycle", "A place cannot go inside itself.");
        }
        const refused = refusal(place, parent);
        if (refused) return refused;
        const path = `${parent?.path ?? "/"}${place.id}/`;
        const deeper = (parent ? parent.depth + 1 : 0) - place.depth;
        const sortOrder = inside(parent?.id ?? null).length;
        places = places.map((one) => {
          if (!one.path.startsWith(place.path)) return one;
          const moved = {
            ...one,
            path: path + one.path.slice(place.path.length),
            depth: one.depth + deeper,
          };
          return one.id === place.id
            ? { ...moved, parentId: parent?.id ?? null, sortOrder }
            : moved;
        });
        return ok({ division: whole(find(place.id)!) });
      },
    ],
    [
      setDivisionTranslation,
      ({ params }) => {
        const place = find(params.id);
        return place ? ok({ division: whole(place) }) : missing();
      },
    ],
    [
      deleteDivision,
      ({ params }) => {
        const place = find(params.id);
        if (!place) return missing();
        if (inside(place.id).length > 0) {
          return bad("geo.has_children", "Something is still inside this place.");
        }
        // Two published things of these name a place: one of each kind.
        if (place.name === "Rey") {
          return refuse(
            400,
            "BAD_REQUEST",
            "geo.named_by_promotion",
            "These published promotions are limited to this place: Yalda sale. Publish them without it first — removing the place would quietly stop every code behind them from working.",
            { promotions: [{ id: "rb_1", name: "Yalda sale" }] },
          );
        }
        if (place.name === "Shemiranat") {
          return refuse(
            409,
            "CONFLICT",
            "geo.named_by_shipping_zone",
            "A shipping zone covers this place: Tehran and around. Remove it from the zone first — deleting it would quietly stop the zone from serving it.",
          );
        }
        places = places.filter((one) => one.id !== place.id);
        return ok(null, 204);
      },
    ],
    [listDivisionPacks, () => ok({ items: packs })],
    [
      getDivisionPack,
      ({ params }) => {
        const pack = packOf(params.key);
        if (!pack) return noPack();
        const now = keep(finish(pack));
        return ok({ ...now, inTree: { total: now.install?.rowCount ?? 0, retired: 4 } });
      },
    ],
    [
      installDivisionPack,
      ({ params }) => {
        const pack = packOf(params.key);
        return pack ? ok(keep(setJob(pack, "INSTALLING")), 202) : noPack();
      },
    ],
    [
      uninstallDivisionPack,
      ({ params, query }) => {
        const pack = packOf(params.key);
        if (!pack) return noPack();
        const needed = packs.filter((one) => one.install && one.requires.includes(pack.key));
        if (needed.length > 0) {
          return refuse(
            409,
            "CONFLICT",
            "division_packs.required_by",
            `Uninstall ${needed.map(({ key }) => key).join(", ")} first: their places sit under this pack's.`,
          );
        }
        if (query.dryRun === "true") {
          return ok({
            deleted: 124,
            retired: 14,
            because: { address: 9, shippingZone: 3, promotion: 1, placeBelow: 0 },
            namesKept: 0,
          });
        }
        return ok(keep(setJob(pack, "UNINSTALLING")), 202);
      },
    ],
  ];
}
