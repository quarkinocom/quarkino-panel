"use client";
import * as React from "react";

import { Combobox, type ComboboxFetcher, type ComboboxOption } from "@/components/ui/combobox";
import { getMedia, listMedia } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import { isServed } from "@/lib/media/policy";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

type Asset = Pick<
  Answer<"listMedia">["assets"][number],
  "id" | "originalName" | "url" | "variants" | "scan"
>;

const optionOf = ({ id, originalName }: Asset): ComboboxOption => ({
  value: id,
  label: originalName,
});

/** One image of the library, by its name, or `any` of its files; the setting keeps its id. */
function ImageField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  const api = useApi();
  const { offered } = usePage();
  const seen = React.useRef(new Map<string, Asset>());
  const [chosen, setChosen] = React.useState<Asset | null>(null);
  const readable = offered(getMedia);

  React.useEffect(() => {
    if (!value || !readable || chosen?.id === value) return;
    const controller = new AbortController();
    api
      .request<Answer<"getMedia">>({
        method: "GET",
        path: fillPath(getMedia.path, { id: value }),
        signal: controller.signal,
      })
      .then(({ asset }) => setChosen(asset))
      // A file that is gone keeps its id in the box, which says what is stored.
      .catch(() => undefined);
    return () => controller.abort();
  }, [api, value, readable, chosen?.id]);

  const { placeholder, any } = (field.config ?? {}) as { placeholder?: string; any?: boolean };
  const fetcher = React.useCallback<ComboboxFetcher>(
    async ({ query, limit, signal }) => {
      const typed = query.trim();
      const { items } = await api.list<Asset>(
        listMedia.path,
        listMedia.list,
        {
          ...emptyListQuery(limit),
          ...(any ? {} : { filters: { kind: "IMAGE" } }),
          ...(typed ? { search: typed } : {}),
        },
        signal,
      );
      for (const asset of items) seen.current.set(asset.id, asset);
      return items.map(optionOf);
    },
    [api, any],
  );

  const picture = chosen?.id === value ? chosen : null;
  const thumb =
    !any && picture && isServed(picture) && (picture.variants.thumb?.url ?? picture.url);
  return (
    <div className="flex items-center gap-3">
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- the backend's own address
        <img src={thumb} alt="" className="bg-surface-sunken rounded-item size-11 object-contain" />
      )}
      <div className="min-w-0 flex-1">
        <Combobox
          fetcher={fetcher}
          minChars={0}
          placeholder={placeholder}
          disabled={disabled || !offered(listMedia)}
          value={value || null}
          selectedOptions={value ? [picture ? optionOf(picture) : { value, label: value }] : []}
          onValueChange={(id) => {
            setChosen(id === null ? null : (seen.current.get(id) ?? null));
            onChange(id ?? "");
            onBlur();
          }}
        />
      </div>
    </div>
  );
}

let registered = false;
export function registerImageField() {
  if (registered) return;
  registered = true;
  registerField<string>(
    "SETTING_IMAGE",
    {
      control: ImageField,
      empty: () => "",
      parse: (raw) => (typeof raw === "string" ? raw : ""),
    },
    { replace: true },
  );
}
