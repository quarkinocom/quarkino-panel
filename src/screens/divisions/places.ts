import { useQueries, type UseQueryOptions } from "@tanstack/react-query";

import type { AppError } from "@/lib/api/app-error";
import { getDivision, listDivisions } from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { Chip, PageParams, Reading } from "@/lib/pages/binding";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

export type Division = Answer<"getDivision">["division"];
/** One row of a level, which does not carry its ancestors. */
export type Place = Row<"listDivisions", "divisions">;
export type Level = Body<"createDivision">["level"];

export const LEVELS: readonly Level[] = [
  "CONTINENT",
  "COUNTRY",
  "PROVINCE",
  "CITY",
  "TOWN",
  "NEIGHBOURHOOD",
];

/** A level the contract names; a read answers it as a plain string. */
export const isLevel = (value: string): value is Level =>
  (LEVELS as readonly string[]).includes(value);

/** How deep a level is, from the top; one the panel does not know counts as the top. */
export const depthOf = (level: string): number => (isLevel(level) ? LEVELS.indexOf(level) : -1);

/** The one the address names. */
export const thisDivision = {
  operation: getDivision,
  pick: (answer: Answer<"getDivision">) => answer.division,
};
export const divisionAt = (id: string) => ({
  ...thisDivision,
  params: (): PageParams => ({ id }),
});

export const levelName = (level: string, { words }: Reading) => words(`level.${level}`);
/**
 * The continents every install is seeded with, by the English name the seed
 * gives them. One an operator renamed, or added, keeps the name they gave it.
 */
const SEEDED_CONTINENTS: Readonly<Record<string, string>> = {
  Africa: "africa",
  Antarctica: "antarctica",
  Asia: "asia",
  Europe: "europe",
  "North America": "north-america",
  Oceania: "oceania",
  "South America": "south-america",
};

interface Named {
  name: string;
  displayName?: string;
  level?: string | null;
}

/**
 * A place's name as the operator reads it: the server's, in their language. The
 * server has no other name for a seeded continent than its English one.
 */
export function placeName(place: Named, words: (key: string) => string): string {
  const { name, displayName = name, level } = place;
  const seeded =
    level === "CONTINENT" && displayName === name ? SEEDED_CONTINENTS[name] : undefined;
  return seeded ? words(`continent.${seeded}`) : displayName;
}

/** The rows an import wrote are held under this, and the rest by a pack or by nobody. */
const IMPORTED = "custom:";
export const isImported = (key: string | null | undefined) => key?.startsWith(IMPORTED) ?? false;

export const isRetired = ({ isActive }: { isActive: boolean }) => !isActive;
export const retiredChip = ({ words }: Pick<Reading, "words">): Chip => ({
  label: words("retired"),
  tone: "neutral",
});

/** Whether the arrow is drawn: a retired place inside counts as well. */
export const holdsMore = ({ level, childCount }: Place) =>
  level !== "NEIGHBOURHOOD" && childCount !== 0;

export const pathOf = (above: readonly Named[], words?: (key: string) => string) =>
  above.map((place) => (words ? placeName(place, words) : place.name)).join(" › ");

/** The most that `reorderDivisions` takes at once, and so the most worth reading. */
export const MOST = 500;
const PAGE = 100;

/** Every child of each of these places, the retired ones too. `null` is the top of the tree. */
export function useChildren(parents: readonly (string | null)[]) {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  return useQueries({
    queries: parents.map((parent): UseQueryOptions<readonly Place[], AppError> => ({
      queryKey: queryKeys.detail(root, resourceOf(config, listDivisions), `in/${parent ?? ""}`),
      queryFn: async ({ signal }) => {
        const places: Place[] = [];
        for (let page = 1; ; page++) {
          const answer = await api.request<Answer<"listDivisions">>({
            method: "GET",
            path: listDivisions.path,
            // An empty `parentId` asks for the roots, and none at all for every place
            // there is. A list query leaves empty filters out, so this is not one.
            query: {
              parentId: parent ?? "",
              sort: "sortOrder",
              page: String(page),
              pageSize: String(PAGE),
            },
            signal,
          });
          places.push(...answer.divisions);
          if (places.length >= answer.total || answer.divisions.length === 0) return places;
          if (places.length > MOST) return places;
        }
      },
    })),
  });
}
