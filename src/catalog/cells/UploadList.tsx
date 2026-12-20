"use client";

import * as React from "react";

import { UploadList, type UploadListItem } from "@/components/ui/upload-list";
import { sampleAssets, sampleUploadNames } from "../fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

const settled: UploadListItem[] = sampleAssets.map((asset) => ({
  id: asset.id,
  name: asset.originalName,
  size: asset.sizeBytes,
  preview: asset.kind === "IMAGE" ? asset.variants?.thumb?.url : undefined,
  kind: asset.kind,
}));

/**
 * Stateful, so *Remove* and the arrows do what they say in the cell — the
 * focus rescue and the announcement are most of what this component is, and a
 * still cannot show either.
 */
function Harness({ initial, readOnly }: { initial: UploadListItem[]; readOnly: boolean }) {
  const [items, setItems] = React.useState(initial);
  if (readOnly) return <UploadList items={items} />;
  return (
    <UploadList
      items={items}
      onRemove={(id) => setItems((current) => current.filter((item) => item.id !== id))}
      onMove={(id, to) =>
        setItems((current) => {
          const moving = current.find((item) => item.id === id);
          if (!moving) return current;
          const next = current.filter((item) => item.id !== id);
          next.splice(to, 0, moving);
          return next;
        })
      }
    />
  );
}

export const uploadListCell: CatalogRenderer = ({ state, t }) => {
  const initial: UploadListItem[] = is(state, "loading")
    ? [...settled, { id: "travelling", name: sampleUploadNames.travelling, progress: 0.42 }]
    : is(state, "error")
      ? [...settled, { id: "refused", name: sampleUploadNames.refused, error: t("upload-refused") }]
      : is(state, "long")
        ? [
            { id: "long", name: sampleUploadNames.long, size: 18_204_160, kind: "RAW" },
            { id: "persian", name: sampleUploadNames.persian, size: 96_512, kind: "RAW" },
          ]
        : settled;
  return (
    <div className="w-full min-w-0">
      <Harness key={state} initial={initial} readOnly={is(state, "read-only")} />
    </div>
  );
};
