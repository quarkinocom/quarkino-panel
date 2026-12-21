"use client";
import Link from "next/link";
import * as React from "react";

import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Modal, ModalBody } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { SkeletonText } from "@/components/ui/skeleton";
import { emptyListQuery, listQueryToParams, pageCount } from "@/lib/api/list-query";
import type { CustomDialogProps, RowSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { folders, type Folder } from "./media";

const FIRST = emptyListQuery(20);

/** The folders in use. Each leads to the library, showing what is in it. */
export function FoldersDialog({ onClose }: CustomDialogProps) {
  const { config, reading, viewHref } = usePage();
  const { words } = reading;
  const [query, setQuery] = React.useState(FIRST);
  const { result, error, refetch } = useRows(folders as RowSource<unknown>, query);

  const pages = result ? pageCount(result.total, result.pageSize) : 0;

  const holding = (name: string) =>
    `${viewHref("list")}?${listQueryToParams({ ...FIRST, filters: { folder: name } }, FIRST)}`;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.folders!} />
      <ModalBody scroll className="flex flex-col gap-4">
        {!result ? (
          error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={5} />
          )
        ) : result.items.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-folders")}</p>
        ) : (
          <ItemGroup separated>
            {(result.items as Folder[]).map(({ name, count }) => (
              <Item key={name}>
                <ItemContent>
                  <ItemTitle>
                    <Link
                      href={holding(name)}
                      onClick={onClose}
                      className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <bdi>{name}</bdi>
                    </Link>
                  </ItemTitle>
                </ItemContent>
                <ItemActions className="text-theme-sm text-foreground-muted">
                  {words("holds", { count })}
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
        {pages > 1 && (
          <Pagination
            page={query.page}
            pageCount={pages}
            onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
          />
        )}
      </ModalBody>
    </Modal>
  );
}
