"use client";
import { usePage } from "@/lib/pages/PageProvider";

import { readOn, type Pack } from "./packs";

/** Where a pack's data was read, each a link to it, with its own licence and day. */
export function PackSources({ pack }: { pack: Pack }) {
  const { reading } = usePage();
  return (
    <ul className="flex flex-col gap-1">
      {pack.sources.map(({ name, url, license, retrieved }) => (
        <li key={url}>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-primary-strong underline underline-offset-2"
          >
            <bdi>{name}</bdi>
          </a>{" "}
          <bdi>({license})</bdi>
          {" · "}
          {reading.words("read-on", { date: readOn(retrieved, reading) })}
        </li>
      ))}
    </ul>
  );
}
