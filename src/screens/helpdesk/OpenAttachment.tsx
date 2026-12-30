"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { isAppError } from "@/lib/api/app-error";
import { getHelpdeskConversationAttachmentLink } from "@/lib/api/generated/quarkino-operations";
import { useBackendAddress } from "@/lib/api/react/backend-address";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { formatBytes } from "@/lib/format";
import { CARD_LINK } from "@/lib/pages/block-card";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { privateLinkHref } from "../media/media";
import type { Attachment } from "./desk";

/**
 * A message's file, opened through a link asked for on each press and kept nowhere:
 * it is good for a few minutes and opens the file for whoever holds it. The tab is
 * opened inside the press, or a browser blocks it as a pop-up.
 */
export function OpenAttachment({
  file,
  conversationId,
  onGone,
}: {
  file: Attachment;
  conversationId: string;
  /** The server no longer has it to open: the thread is out of date. */
  onGone: () => void;
}) {
  const api = useApi();
  const backend = useBackendAddress();
  const { offered, reading } = usePage();
  const { words, locale } = reading;
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const pending = file.state === "pending";

  const open = async () => {
    setFailure(null);
    const tab = window.open("", "_blank");
    // `noopener` would leave nothing to point at the file, so the tab is cut off here.
    if (tab) tab.opener = null;
    setBusy(true);
    try {
      const { url } = await api.request<Answer<"getHelpdeskConversationAttachmentLink">>({
        method: getHelpdeskConversationAttachmentLink.method,
        path: fillPath(getHelpdeskConversationAttachmentLink.path, {
          id: conversationId,
          attachmentId: file.id,
        }),
      });
      const href = privateLinkHref(url, backend, window.location.origin);
      if (tab && href) return tab.location.replace(href);
      tab?.close();
      setFailure(words(tab ? "file-unopenable" : "file-blocked"));
    } catch (error) {
      tab?.close();
      if (isAppError(error) && error.status === 404) {
        setFailure(words("file-unopenable"));
        onGone();
      } else setFailure(isAppError(error) ? error.message : words("file-unopenable"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-border bg-surface rounded-control flex min-w-0 flex-col gap-1 border px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <PageIcon
          name={file.mime.startsWith("image/") ? "image" : "fileText"}
          className="text-foreground-subtle size-5 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <bdi
            className={
              pending
                ? "text-theme-sm text-foreground-muted block truncate"
                : "text-theme-sm text-foreground block truncate font-medium"
            }
          >
            {file.name}
          </bdi>
          <span className="text-theme-xs text-foreground-muted">
            {pending ? words("file-checking") : formatBytes(file.size, { locale })}
          </span>
        </div>
        {!pending && offered(getHelpdeskConversationAttachmentLink) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            aria-label={words("open-file", { name: file.name })}
            loading={busy}
            onClick={() => void open()}
          >
            {words("open")}
          </Button>
        )}
      </div>
      {failure && (
        <p role="alert" className="text-theme-xs text-danger-strong">
          {failure}
        </p>
      )}
    </div>
  );
}
