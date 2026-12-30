"use client";
import { usePage } from "@/lib/pages/PageProvider";

import { OpenPrivately } from "../media/OpenPrivately";
import type { Detail } from "./posts";

/** What the author attached: private, so it opens by a link made for the moment. */
export function Attachment({ record: { attachmentAssetId } }: { record: Detail }) {
  const { words } = usePage().reading;
  if (!attachmentAssetId) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-attachment")}</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-theme-sm text-foreground-muted">{words("attachment-body")}</p>
      <OpenPrivately asset={{ id: attachmentAssetId }} />
    </div>
  );
}
