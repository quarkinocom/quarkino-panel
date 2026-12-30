"use client";
import * as React from "react";

import type { FieldServices, TaxonomyNode } from "@/components/fields/services";
import {
  getTaxonomy,
  listContentTypes,
  listEntries,
  listMedia,
  listTaxonomies,
  uploadEditorMedia,
  uploadMedia,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Row } from "@/lib/api/shapes";
import type { MediaAsset } from "@/lib/media/policy";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import type { EntryRow, TypeRow } from "./entries";

type Term = NonNullable<Answer<"getTaxonomy">["taxonomy"]>["terms"][number];
const branch = ({ id, name, children }: Term): TaxonomyNode => ({
  id,
  label: name,
  children: (children as Term[]).map(branch),
});

/** A field names a type by key, and the list of entries is asked by its id. */
const typesByKey: ChoiceSource = {
  operation: listContentTypes,
  choice: ({ id, key }: TypeRow) => ({ value: id!, label: key! }),
};
/** The server gives no more in one answer. */
const AT_MOST = 100;
const ASKED = [{ id: "types", choices: typesByKey }];

/** What a type's fields need the server for: entries, terms, files and the library. */
export function useContentServices(): FieldServices {
  const { offered, perform } = usePage();
  const api = useApi();
  const { byId } = useChoices(ASKED);

  // The controls start again when their service changes, so it is always the same.
  const now = React.useRef({ api, perform, types: byId.types ?? [] });
  React.useEffect(() => {
    now.current = { api, perform, types: byId.types ?? [] };
  });
  const uploads = offered(uploadMedia);
  const embeds = offered(uploadEditorMedia);
  const browses = offered(listMedia);

  return React.useMemo<FieldServices>(
    () => ({
      search: async ({ resource, query, limit, signal }) => {
        const typeId = now.current.types.find(({ label }) => label === resource)?.value;
        const { items } = await now.current.api.list<EntryRow>(
          listEntries.path,
          listEntries.list,
          {
            ...emptyListQuery(limit),
            ...(typeId && { filters: { contentTypeId: typeId } }),
            ...(query.trim() && { search: query.trim() }),
          },
          signal,
        );
        return items.map(({ id, title, slug, locale }) => ({
          value: id!,
          label: title ?? id!,
          description: `${locale} · ${slug}`,
        }));
      },
      taxonomy: async ({ vocabulary, signal }) => {
        const { items } = await now.current.api.list<Row<"listTaxonomies", "taxonomies">>(
          listTaxonomies.path,
          listTaxonomies.list,
          { ...emptyListQuery(AT_MOST), search: vocabulary },
          signal,
        );
        const found = items.find(({ key }) => key === vocabulary);
        if (!found) return [];
        const { taxonomy } = await now.current.api.request<Answer<"getTaxonomy">>({
          method: "GET",
          path: fillPath(getTaxonomy.path, { id: found.id }),
          signal,
        });
        return (taxonomy?.terms ?? []).map(branch);
      },
      upload: uploads
        ? async (file) => {
            const body = new FormData();
            body.append("file", file);
            const answer = await now.current.perform(uploadMedia, { body });
            return (answer as Answer<"uploadMedia">).asset as MediaAsset;
          }
        : undefined,
      // A rich text's own picture. The address it answers carries the file's id,
      // which is how the server finds the file in use and refuses to delete it.
      embed: embeds
        ? async (file) => {
            const body = new FormData();
            body.append("file", file);
            const answer = await now.current.perform(uploadEditorMedia, { body });
            const { url } = answer as Answer<"uploadEditorMedia">;
            // A file kept private has no address to put in a text for readers.
            if (url === null) throw new Error("The file has no public address.");
            return url;
          }
        : undefined,
      // The library a rich text's picture is chosen from, newest first.
      library: browses
        ? async ({ query, limit, signal }) => {
            const { items } = await now.current.api.list<Row<"listMedia", "assets">>(
              listMedia.path,
              listMedia.list,
              {
                ...emptyListQuery(limit),
                filters: { kind: "IMAGE" },
                ...(query.trim() && { search: query.trim() }),
              },
              signal,
            );
            return items as MediaAsset[];
          }
        : undefined,
    }),
    [uploads, embeds, browses],
  );
}
