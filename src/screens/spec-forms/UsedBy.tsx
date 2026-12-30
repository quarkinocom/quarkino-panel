"use client";
import { useQuery } from "@tanstack/react-query";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import type { AppError } from "@/lib/api/app-error";
import { getContentType, listContentTypes } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Row } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import type { SpecForm } from "./spec-forms";

const ALL = emptyListQuery(100);

/**
 * The content types whose default form this is. Only a type's own answer says
 * so, so each type is read: a site has a handful of them.
 */
export function UsedBy({ record: form }: { record: SpecForm }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const api = useApi();
  const root = useKeyRoot();
  const readable = offered(listContentTypes) && offered(getContentType);
  const { data, error, refetch } = useQuery<string[], AppError>({
    queryKey: queryKeys.list(root, `spec-forms#used-by#${form.key}`, ALL),
    enabled: readable,
    retry: false,
    queryFn: async ({ signal }) => {
      const { items } = await api.list<Row<"listContentTypes", "contentTypes">>(
        listContentTypes.path,
        listContentTypes.list,
        ALL,
        signal,
      );
      const types = await Promise.all(
        items.map(({ id }) =>
          api.request<Answer<"getContentType">>({
            method: "GET",
            path: fillPath(getContentType.path, { id: id! }),
            signal,
          }),
        ),
      );
      return types.flatMap(({ contentType }) =>
        contentType?.config?.specFormKey === form.key ? [contentType.name ?? contentType.key!] : [],
      );
    },
  });

  const types = () => {
    if (!readable) return null;
    if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    if (!data) return <SkeletonText lines={2} />;
    if (data.length === 0)
      return <p className="text-theme-sm text-foreground-muted">{words("used-nowhere")}</p>;
    return (
      <ItemGroup separated>
        {data.map((name) => (
          <Item key={name}>
            <ItemContent>
              <ItemTitle>
                <bdi>{name}</bdi>
              </ItemTitle>
              <ItemDescription>{words("default-of-type")}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    );
  };
  return (
    <div className="flex flex-col gap-4">
      {types()}
      <div className="text-theme-sm text-foreground-muted flex flex-col gap-1">
        <p>
          {words("terms-not-listed")}. {words("terms-not-listed-body")}
        </p>
        <p>{words("which-form")}</p>
      </div>
    </div>
  );
}
