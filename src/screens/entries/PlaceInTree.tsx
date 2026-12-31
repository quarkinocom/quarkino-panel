"use client";
import Link from "next/link";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { thisEntry, type Entry } from "./entries";

/** Which entry this one is under, and the address that gives it on the site. */
export function PlaceInTree({ record }: { record: Entry }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const { parentId, path, status } = record;
  const above = useRecord(
    parentId ? { ...thisEntry, params: () => ({ id: parentId }) } : undefined,
  ).record;
  return (
    <BlockCard>
      <CardContent>
        <FactList
          columns="one"
          items={[
            {
              id: "above",
              label: words("entry-above"),
              value: parentId ? (
                <Link
                  href={viewHref("detail", { id: parentId })}
                  className="text-primary-strong focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <bdi>{above?.title || words("above-unnamed")}</bdi>
                </Link>
              ) : undefined,
              missingReason: words("at-the-top"),
            },
            {
              id: "path",
              label: words(status === "PUBLISHED" ? "address-on-site" : "address-later"),
              value: path ? (
                <code dir="ltr" className="wrap-anywhere">
                  {path}
                </code>
              ) : undefined,
              missingReason: words("no-address"),
            },
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
