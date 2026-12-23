"use client";
import { useQueries, type UseQueryOptions } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatRow } from "@/components/ui/stat-row";
import { TreeView } from "@/components/ui/tree-view";
import type { AppError } from "@/lib/api/app-error";
import {
  createDivision,
  getDivision,
  listDivisions,
  reorderDivisions,
} from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { PageIcon, type PageIconName } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import type { TreeNode } from "@/lib/tree/model";

import { levelName, MOST, pathOf, placeName, useChildren, type Level, type Place } from "./places";

/** What each level is drawn as, beside its name. Its name is said in words too. */
const LEVEL_ICONS: Readonly<Record<string, PageIconName>> = {
  CONTINENT: "globe",
  COUNTRY: "flag",
  PROVINCE: "map",
  CITY: "pin",
  TOWN: "building",
  NEIGHBOURHOOD: "home",
};

/** The levels counted above the tree. */
const COUNTED: readonly Level[] = ["COUNTRY", "PROVINCE", "CITY", "NEIGHBOURHOOD"];

/** How many places are at each counted level: the server's total, and never the rows summed. */
function LevelCounts() {
  const { config, reading } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const counts = useQueries({
    queries: COUNTED.map((level): UseQueryOptions<number, AppError> => ({
      queryKey: queryKeys.detail(root, resourceOf(config, listDivisions), `count/${level}`),
      queryFn: async ({ signal }) =>
        (
          await api.request<Answer<"listDivisions">>({
            method: "GET",
            path: listDivisions.path,
            query: { level, page: "1", pageSize: "1" },
            signal,
          })
        ).total,
    })),
  });
  return (
    <section aria-label={reading.words("counts")}>
      <StatRow
        loading={counts.some(({ isPending }) => isPending)}
        items={COUNTED.map((level, index) => ({
          id: level,
          label: reading.words(`count.${level}`),
          value: counts[index]?.data ?? null,
        }))}
      />
    </section>
  );
}

/** The children of a place, where they were all read. */
const countInside = (children: readonly Place[] | undefined) =>
  children && children.length <= MOST ? children.length : undefined;

/** Its level, its code and how many are inside, as far as each is known. */
function Meta({ place, inside, reading }: { place: Place; inside?: number; reading: Reading }) {
  const code = place.isoCode ?? place.countryCode;
  const parts: React.ReactNode[] = [
    levelName(place.level, reading),
    ...(code ? [<bdi key="code">{code}</bdi>] : []),
    ...(inside !== undefined ? [reading.words("inside-count", { count: inside })] : []),
  ];
  return (
    <>
      {parts.map((part, index) => (
        <React.Fragment key={index}>
          {index > 0 && <span aria-hidden="true">{" · "}</span>}
          {part}
        </React.Fragment>
      ))}
    </>
  );
}

/** The tree, one level read at a time, and what is chosen in it beside it. */
export function DivisionTree() {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const [opened, setOpened] = React.useState<readonly string[]>([]);
  const [chosen, setChosen] = React.useState<string>();
  const [roots, ...branches] = useChildren([null, ...opened]);

  const inside = new Map<string | null, readonly Place[]>();
  const failed = new Map<string, string>();
  if (roots?.data) inside.set(null, roots.data);
  opened.forEach((id, index) => {
    const branch = branches[index];
    if (branch?.data) inside.set(id, branch.data);
    else if (branch?.error) failed.set(id, branch.error.message);
  });
  const byId = new Map([...inside.values()].flat().map((place) => [place.id, place]));

  if (!roots?.data) {
    return (
      <div className="flex flex-col gap-8">
        <LevelCounts />
        {roots?.error ? (
          <ReadFailure error={roots.error} onRetry={() => void roots.refetch()} />
        ) : (
          <SkeletonText lines={8} />
        )}
      </div>
    );
  }
  if (roots.data.length === 0) {
    return (
      <EmptyState
        title={words("empty-tree")}
        description={words("empty-tree-body")}
        action={null}
      />
    );
  }

  const nodeOf = (place: Place): TreeNode => {
    const children = inside.get(place.id);
    const reason = failed.get(place.id);
    return {
      id: place.id,
      label: placeName(place, words),
      ...(children && { children: children.map(nodeOf) }),
      ...(reason !== undefined && { failed: reason }),
      // Nothing is below a neighbourhood. Anything else may have more inside.
      ...(place.level !== "NEIGHBOURHOOD" && { lazy: true as const }),
    };
  };
  const place = chosen === undefined ? undefined : byId.get(chosen);
  // A child goes under the chosen place, and nothing goes under a neighbourhood.
  const addUnder =
    place && place.level !== "NEIGHBOURHOOD" && offered(createDivision) ? place : undefined;

  return (
    <div className="flex flex-col gap-8">
      <LevelCounts />
      <PageColumns
        main={
          <>
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>{words("places")}</CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  startIcon={<PageIcon name="refresh" />}
                  disabled={roots.isFetching}
                  onClick={() => void roots.refetch()}
                >
                  {words("reload-roots")}
                </Button>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <TreeView
                  nodes={roots.data.map(nodeOf)}
                  label={words("places")}
                  {...(chosen !== undefined && { selectedId: chosen })}
                  onSelect={setChosen}
                  onExpand={(id) => {
                    const index = opened.indexOf(id);
                    if (index < 0) setOpened([...opened, id]);
                    else if (failed.has(id)) void branches[index]?.refetch();
                  }}
                  renderIcon={(node) => {
                    const level = byId.get(node.id)?.level;
                    return level && LEVEL_ICONS[level] ? (
                      <PageIcon name={LEVEL_ICONS[level]} />
                    ) : null;
                  }}
                  renderMeta={(node) => {
                    const one = byId.get(node.id);
                    return one ? (
                      <Meta
                        place={one}
                        inside={countInside(inside.get(one.id))}
                        reading={reading}
                      />
                    ) : null;
                  }}
                />
                {addUnder && (
                  <div className="border-border flex justify-center border-t pt-3">
                    <Button asChild size="sm" variant="ghost">
                      <Link
                        href={`${viewHref("form")}?${new URLSearchParams({ parent: addUnder.id })}`}
                      >
                        <PageIcon name="plus" />
                        {words("add")}
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            <Note tone="info" icon="warning">
              {words("tree-note")}
            </Note>
          </>
        }
        side={
          place ? (
            <Chosen
              place={place}
              above={aboveOf(place, byId)}
              inside={countInside(inside.get(place.id))}
            />
          ) : (
            <EmptyState title={words("pick")} description={words("pick-body")} action={null} />
          )
        }
      />
    </div>
  );
}

/** From the top down. What is on the page was opened from the top, so it is all here. */
function aboveOf(place: Place, byId: ReadonlyMap<string, Place>): Place[] {
  const parent = place.parentId === null ? undefined : byId.get(place.parentId);
  return parent ? [...aboveOf(parent, byId), parent] : [];
}

function Chosen({
  place,
  above,
  inside,
}: {
  place: Place;
  above: readonly Place[];
  inside: number | undefined;
}) {
  const { offered, reading, tools, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span dir="auto">{placeName(place, words)}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FactList
          items={[
            {
              id: "level",
              label: words("level-label"),
              value: levelName(place.level, reading),
              missingReason: tPages("not-set"),
            },
            {
              id: "path",
              label: words("path"),
              value: pathOf(above, words) || words("root"),
              missingReason: tPages("not-set"),
            },
            {
              id: "iso",
              label: words("iso"),
              value: <Cell kind="code" value={place.isoCode ?? place.countryCode} />,
              missingReason: tPages("not-set"),
            },
            // Known only once what is inside was read in full.
            ...(inside !== undefined
              ? [
                  {
                    id: "children",
                    label: words("children"),
                    value: words("inside-count", { count: inside }),
                    missingReason: tPages("not-set"),
                  },
                ]
              : []),
          ]}
        />
        <div className="flex flex-wrap gap-2">
          {offered(getDivision) && (
            <Button asChild size="sm">
              <Link href={viewHref("detail", { id: place.id })}>
                <PageIcon name="eye" />
                {words("open")}
              </Link>
            </Button>
          )}
          {offered(reorderDivisions) && place.level !== "NEIGHBOURHOOD" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              startIcon={<PageIcon name="sort" />}
              onClick={() => tools.open("reorder", place, placeName(place, words))}
            >
              {words("order-inside")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
