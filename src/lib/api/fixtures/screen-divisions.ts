import {
  createDivision,
  deleteDivision,
  getDivision,
  listDivisions,
  moveDivision,
  reorderDivisions,
  searchDivisions,
  setDivisionTranslation,
  updateDivision,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Place = Row<"listDivisions", "divisions">;
type Division = Answer<"getDivision">["division"];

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
        isActive: true,
        countryCode: level === "COUNTRY" ? code : null,
        isoCode: level === "PROVINCE" ? code : null,
        latitude: code === "IR-23" ? 35.69 : null,
        longitude: code === "IR-23" ? 51.39 : null,
      };
      places.push(place);
      plant(inside, place);
    });
  plant(WORLD, null);
  return places;
}

export function divisionAnswers(): FixtureAnswer[] {
  let places = planted();
  const find = (id: unknown) => places.find((one) => one.id === id);
  const inside = (id: string | null) =>
    places.filter((one) => one.parentId === id).toSorted((a, b) => a.sortOrder - b.sortOrder);
  const above = ({ parentId }: Place): Division["ancestors"] => {
    const parent = find(parentId);
    return parent
      ? [...above(parent), { id: parent.id, name: parent.name, level: parent.level }]
      : [];
  };
  const whole = (place: Place): Division => ({ ...place, ancestors: above(place) });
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
        const { parentId, level } = request.query;
        const rows = places.filter(
          (one) =>
            (parentId === undefined || (one.parentId ?? "") === parentId) &&
            (level === undefined || one.level === level),
        );
        return paged("divisions", rows, request);
      },
    ],
    [
      reorderDivisions,
      ({ body }) => {
        const order = body.orderedIds as string[];
        const parentId = (body.parentId as string | null) ?? null;
        const siblings = inside(parentId).map(({ id }) => id);
        if (order.some((id) => !siblings.includes(id))) {
          return bad("geo.reorder_siblings", "These are not all in one place.");
        }
        places = places.map((one) =>
          order.includes(one.id) ? { ...one, sortOrder: order.indexOf(one.id) } : one,
        );
        return ok({ divisions: inside(parentId) });
      },
    ],
    [
      searchDivisions,
      (request) => {
        const { q, level, ...query } = request.query;
        if (!q) return refuse(400, "VALIDATION", "validation.failed", "Say what to look for.");
        const rows = places
          .filter((one) => one.name.toLowerCase().includes(q.toLowerCase()))
          .filter((one) => !level || one.level === level)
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
        places = places.filter((one) => one.id !== place.id);
        return ok(null, 204);
      },
    ],
  ];
}
