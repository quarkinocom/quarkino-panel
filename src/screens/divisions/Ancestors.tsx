"use client";
import Link from "next/link";
import * as React from "react";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";

import { levelName, placeName, type Division } from "./places";

/** What a place is inside of, from the top down, each a link to its own page. */
export function Ancestors({ record }: { record: Division }) {
  const { reading, viewHref } = usePage();
  if (record.ancestors.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{reading.words("top")}</p>;
  }
  return (
    <ItemGroup separated>
      {record.ancestors.map((place) => (
        <Item key={place.id}>
          <ItemContent>
            <ItemTitle>
              <Link
                href={viewHref("detail", { id: place.id })}
                dir="auto"
                className="hover:underline"
              >
                {placeName(place, reading.words)}
              </Link>
            </ItemTitle>
            <ItemDescription>{levelName(place.level, reading)}</ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
