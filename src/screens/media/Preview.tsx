"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { setMediaPoster } from "@/lib/api/generated/quarkino-operations";
import { isServed, sizeAddress } from "@/lib/media/policy";
import { PageIcon } from "@/lib/pages/icons";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { addressOf, signOf, thisAsset, type Asset } from "./media";

/** The file itself, as large as the column. An SVG too goes through `<img>`, never inline. */
function Picture({ asset }: { asset: Asset }) {
  const { reading } = usePage();
  const frame = "bg-surface-sunken rounded-item max-h-96 w-full object-contain";
  if (asset.isPrivate || !asset.url || !isServed(asset)) {
    return (
      <p className="text-theme-sm text-foreground-muted flex items-center gap-3">
        <PageIcon name={signOf(asset.kind)} className="size-6 shrink-0" />
        {reading.words(isServed(asset) ? "is-private" : "not-served")}
      </p>
    );
  }
  if (asset.kind === "VIDEO") {
    return (
      // What is said in it is in no field of the contract, so there is no track to give.
      <video
        controls
        preload="none"
        src={asset.url}
        poster={(asset.poster && sizeAddress(asset.poster, "full")) ?? undefined}
        aria-label={asset.originalName}
        className={frame}
      />
    );
  }
  if (asset.kind === "RAW") {
    return <p className="text-theme-sm text-foreground-muted">{reading.words("no-preview")}</p>;
  }
  return <Still asset={asset} className={frame} />;
}

/** A picture, or a line saying there is none to show where the file cannot be had. */
function Still({ asset, className }: { asset: Asset; className: string }) {
  const { reading } = usePage();
  const src = sizeAddress(asset, "full") ?? undefined;
  const [failed, setFailed] = React.useState<string>();
  if (!src || failed === src) {
    return <p className="text-theme-sm text-foreground-muted">{reading.words("preview-failed")}</p>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the backend's own address, at no size known beforehand
    <img
      src={src}
      alt={asset.altText[reading.locale] ?? asset.originalName}
      onError={() => setFailed(src)}
      className={className}
    />
  );
}

/** The file, its address, and for a video the picture before it plays. */
export function Preview({ record }: { record: Asset }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const isVideo = record.kind === "VIDEO";
  const address = addressOf(record);
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">
        <Picture asset={record} />
        {isVideo && !record.poster && (
          <p className="text-theme-sm text-foreground-muted">{words("no-poster")}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {isVideo && offered(setMediaPoster) && (
            <Button
              type="button"
              size="sm"
              onClick={() => tools.open("poster", record, record.originalName)}
            >
              {words(record.poster ? "poster-change" : "poster-choose")}
            </Button>
          )}
          {address && (
            <>
              <CopyButton size="sm" variant="outline" value={address} copiedLabel={words("copied")}>
                {words("copy")}
              </CopyButton>
              <Button asChild size="sm" variant="outline">
                <a href={address} target="_blank" rel="noreferrer">
                  {words("open-original")}
                </a>
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </BlockCard>
  );
}

/** What the form beside it describes. */
export function DescribedPreview() {
  const { record } = useRecord(thisAsset);
  return record ? <Picture asset={record} /> : null;
}
