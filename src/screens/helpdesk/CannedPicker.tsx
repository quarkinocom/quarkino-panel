"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonText } from "@/components/ui/skeleton";
import { listHelpdeskCannedReplies } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useList } from "@/lib/api/react/hooks";
import type { Row } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

export type Canned = Row<"listHelpdeskCannedReplies", "cannedReplies">;

/** Its text in the requester's language, or else the first there is. */
export const cannedText = ({ body }: Pick<Canned, "body">, locale: string | null): string => {
  const texts = body as Readonly<Record<string, string>>;
  return (
    texts[locale ?? ""] ?? texts[(locale ?? "").split("-")[0]!] ?? Object.values(texts)[0] ?? ""
  );
};

/** Finds a canned reply by its shortcut or its title. `/` in an empty reply opens it too. */
export function CannedPicker({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (reply: Canned) => void;
}) {
  const { config, reading } = usePage();
  const { words } = reading;
  const [search, setSearch] = React.useState("");
  const { path, list } = listHelpdeskCannedReplies;
  const { data, error, refetch } = useList<Canned>(
    `${resourceOf(config, listHelpdeskCannedReplies)}#${path}`,
    path,
    list,
    { ...emptyListQuery(), search, pageSize: 25 },
    { enabled: open },
  );
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          <span aria-hidden="true">/</span>
          {words("canned")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" label={words("canned")}>
        <PopoverBody scroll className="flex flex-col gap-2">
          <SearchInput
            autoFocus
            value={search}
            aria-label={words("canned-search")}
            placeholder={words("canned-search")}
            onValueChange={setSearch}
          />
          {error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : !data ? (
            <SkeletonText lines={3} />
          ) : data.items.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted p-2">{words("canned-none")}</p>
          ) : (
            <ul>
              {data.items.map((one) => (
                <li key={one.id}>
                  <button
                    type="button"
                    className="hover:bg-surface-raised focus-visible:outline-ring rounded-control flex w-full min-w-0 flex-col gap-0.5 px-2 py-2 text-start focus-visible:outline-2"
                    onClick={() => {
                      onPick(one);
                      onOpenChange(false);
                      setSearch("");
                    }}
                  >
                    <span className="text-theme-sm text-foreground flex min-w-0 items-center gap-2 font-medium">
                      <bdi className="truncate">{one.title}</bdi>
                      <code dir="ltr" className="text-theme-xs text-foreground-muted shrink-0">
                        /{one.shortcut}
                      </code>
                    </span>
                    <bdi className="text-theme-xs text-foreground-muted w-full truncate">
                      {cannedText(one, reading.locale)}
                    </bdi>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}
