"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import * as React from "react";

import {
  getContentType,
  getContentTypeFieldMetadata,
  getEntry,
  getEntrySpecs,
  getMedia,
  listEntries,
} from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import type { MediaAsset } from "@/lib/media/policy";
import type { Reading } from "@/lib/pages/binding";
import { resourceOf, usePage, useRecord } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { idsIn, inOrder, type Known, type TypeField, type TypeForm } from "./content";
import { specs, thisEntry } from "./entries";

/** The fields of a type, by its id. The server describes a form by the type's key. */
export function useTypeFields(typeId: string | undefined) {
  const type = useRecord<NonNullable<Answer<"getContentType">["contentType"]>>(
    typeId
      ? {
          operation: getContentType,
          params: () => ({ id: typeId }),
          pick: ({ contentType }: Answer<"getContentType">) => contentType,
        }
      : undefined,
  );
  const key = type.record?.key;
  const form = useRecord<TypeForm>(
    key ? { operation: getContentTypeFieldMetadata, params: () => ({ key }) } : undefined,
  );
  const { record } = form;
  const fields = React.useMemo(() => (record ? inOrder(record) : undefined), [record]);
  return {
    type: type.record,
    fields,
    error: type.error ?? form.error,
    refetch: () => void (type.error ? type.refetch() : form.refetch()),
  };
}

/**
 * Whether an entry's type is built of rows and columns, which its layout page
 * needs: the reason when it is not, `null` when it is, and nothing yet while
 * the type is read. A type that cannot be read is left to the page to try.
 */
export function useLayoutClosed(entry: { contentTypeId?: string }, reading: Reading) {
  const { type, error } = useTypeFields(entry.contentTypeId);
  if (error) return null;
  if (!type) return undefined;
  const layout = (type.config as { layout?: { enabled?: unknown } } | undefined)?.layout;
  return layout?.enabled === true
    ? null
    : reading.words("layout-closed", { type: type.name ?? type.key ?? "" });
}

/** What the page's actions ask of the entry's type: whether entries of it are pinned at all. */
export interface OfType {
  /** Nothing where the type has not been read. The server refuses the rest. */
  pinning?: boolean;
}

export function useOfType(): OfType {
  const { offered, params } = usePage();
  const { record: entry } = useRecord(params.id && offered(getEntry) ? thisEntry : undefined);
  const { type } = useTypeFields(entry?.contentTypeId);
  if (!type) return UNREAD;
  const { engagement } = (type.config ?? {}) as { engagement?: { pinning?: unknown } };
  return { pinning: engagement?.pinning === true };
}
const UNREAD: OfType = {};

/** The field a type that is sold has. */
const PRICE = "price_cents";

/** Prices are for a type that is sold, and a spec sheet for an install that has them. */
export function useHiddenTabs(entry: { contentTypeId?: string } | undefined): readonly string[] {
  const { offered } = usePage();
  const { fields } = useTypeFields(entry?.contentTypeId);
  const { error } = useRecord(entry && offered(getEntrySpecs) ? specs : undefined);
  const unsold = fields !== undefined && !fields.some(({ key }) => key === PRICE);
  const specless = error?.switchedOff === true;
  return React.useMemo(
    () => [...(unsold ? ["prices"] : []), ...(specless ? ["terms-and-specs"] : [])],
    [unsold, specless],
  );
}

/** A file whose record cannot be read keeps its place in the form, under its id. */
const unread = (id: string): MediaAsset => ({
  id,
  kind: "RAW",
  mimeType: "",
  sizeBytes: 0,
  originalName: id,
  url: "",
});

/** The server takes this many ids at once. */
const AT_ONCE = 100;

/** What the ids in these values stand for, or `undefined` while it is being read. */
export function useKnown(
  fields: readonly TypeField[] | undefined,
  data: Readonly<Record<string, unknown>> | undefined,
): Known | undefined {
  const { config, offered } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const { assets, entries } = React.useMemo(() => idsIn(fields ?? [], data ?? {}), [fields, data]);
  const wanted = entries.slice(0, AT_ONCE).join(",");

  const files = useQueries({
    queries: assets.map((id) => {
      const path = fillPath(getMedia.path, { id });
      return {
        queryKey: queryKeys.detail(root, resourceOf(config, getMedia), id),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          api.request<Answer<"getMedia">>({ method: "GET", path, signal }),
        enabled: offered(getMedia),
      };
    }),
  });
  const named = useQuery({
    queryKey: queryKeys.detail(root, resourceOf(config, listEntries), `names:${wanted}`),
    queryFn: ({ signal }) =>
      api.request<Answer<"listEntries">>({
        method: "GET",
        path: listEntries.path,
        query: { ids: wanted, pageSize: String(AT_ONCE) },
        signal,
      }),
    enabled: wanted !== "",
  });

  if (!fields) return undefined;
  if (files.some(({ isLoading }) => isLoading) || named.isLoading) return undefined;
  return {
    assets: Object.fromEntries(
      assets.map((id, index) => [
        id,
        (files[index]?.data?.asset as MediaAsset | undefined) ?? unread(id),
      ]),
    ),
    names: Object.fromEntries(
      (named.data?.entries ?? []).map(({ id, title }) => [id!, title ?? id!]),
    ),
  };
}
