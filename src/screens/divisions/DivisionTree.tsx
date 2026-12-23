"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { TreeView } from "@/components/ui/tree-view";
import {
  createDivision,
  getDivision,
  reorderDivisions,
} from "@/lib/api/generated/quarkino-operations";
import { metaLine } from "@/lib/format";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { PageIcon, type PageIconName } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { TreeNode } from "@/lib/tree/model";

import { levelName, pathOf, useChildren, type Place } from "./places";

/** What each level is drawn with in the tree. */
const LEVEL_ICONS: Readonly<Record<string, PageIconName>> = {
  CONTINENT: "globe",
  COUNTRY: "flag",
  PROVINCE: "map",
  CITY: "pin",
  TOWN: "pin",
  NEIGHBOURHOOD: "home",
};

/** The tree, one level read at a time, and what is chosen in it beside it. */
export function DivisionTree() {
  const { reading } = usePage();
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
    return roots?.error ? (
      <ReadFailure error={roots.error} onRetry={() => void roots.refetch()} />
    ) : (
      <SkeletonText lines={8} />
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
      label: place.name,
      icon: <PageIcon name={LEVEL_ICONS[place.level] ?? "pin"} className="size-4" />,
      // Its level, its code, and how much is inside once that has been read.
      description: metaLine(
        [
          levelName(place.level, reading),
          place.isoCode ?? place.countryCode,
          children && words("inside", { count: children.length }),
        ],
        reading,
      ),
      ...(children && { children: children.map(nodeOf) }),
      ...(reason !== undefined && { failed: reason }),
      // Nothing is below a neighbourhood. Anything else may have more inside.
      ...(place.level !== "NEIGHBOURHOOD" && { lazy: true as const }),
    };
  };
  const place = chosen === undefined ? undefined : byId.get(chosen);

  return (
    <PageColumns
      main={
        <Card>
          <CardHeader>
            <CardTitle>{words("places")}</CardTitle>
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
            />
          </CardContent>
        </Card>
      }
      side={
        <>
          {place ? (
            <Chosen place={place} above={aboveOf(place, byId)} />
          ) : (
            <EmptyState title={words("pick")} description={words("pick-body")} action={null} />
          )}
          <Note tone="info">{words("tree-note")}</Note>
        </>
      }
    />
  );
}

/** From the top down. What is on the page was opened from the top, so it is all here. */
function aboveOf(place: Place, byId: ReadonlyMap<string, Place>): Place[] {
  const parent = place.parentId === null ? undefined : byId.get(place.parentId);
  return parent ? [...aboveOf(parent, byId), parent] : [];
}

function Chosen({ place, above }: { place: Place; above: readonly Place[] }) {
  const { offered, reading, tools, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span dir="auto">{place.name}</span>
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
              value: pathOf(above) || words("root"),
              missingReason: tPages("not-set"),
            },
            {
              id: "iso",
              label: words("iso"),
              value: <Cell kind="code" value={place.isoCode ?? place.countryCode} />,
              missingReason: tPages("not-set"),
            },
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
          {offered(createDivision) && place.level !== "NEIGHBOURHOOD" && (
            <Button asChild size="sm" variant="outline">
              <Link href={`${viewHref("form")}?${new URLSearchParams({ parent: place.id })}`}>
                <PageIcon name="plus" />
                {words("add")}
              </Link>
            </Button>
          )}
          {offered(reorderDivisions) && place.level !== "NEIGHBOURHOOD" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              startIcon={<PageIcon name="sort" />}
              onClick={() => tools.open("reorder", place, place.name)}
            >
              {words("order-inside")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
