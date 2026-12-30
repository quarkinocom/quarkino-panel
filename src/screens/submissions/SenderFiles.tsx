"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { StatusChip } from "@/components/ui/status-chip";
import { isAppError } from "@/lib/api/app-error";
import { downloadSubmissionFile } from "@/lib/api/generated/quarkino-operations";
import { formatBytes } from "@/lib/format";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Answered, Submission } from "./submissions";

/** What a file that is not handed over is, by its scan: the chip and the sentence under it. */
const HELD = {
  PENDING: { tone: "warning", words: "file-checking" },
  INFECTED: { tone: "danger", words: "file-infected" },
  FAILED: { tone: "danger", words: "file-unchecked" },
} as const;

function SentFile({ lead, answer }: { lead: string; answer: Answered }) {
  const { offered, perform, reading, tools } = usePage();
  const { words, locale } = reading;
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const { file } = answer;
  const verdict = file?.scan?.status;
  const held = verdict && verdict !== "CLEAN" && verdict !== "SKIPPED" ? HELD[verdict] : null;
  const label = answer.label ?? answer.key ?? "";

  const download = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await perform(downloadSubmissionFile, {
        params: { id: lead, assetId: file!.assetId ?? "" },
      });
    } catch (error) {
      if (!isAppError(error)) throw error;
      if (error.told) return;
      setFailure(error.message);
      // It went, or its scan has changed, since the lead was read.
      if (error.key === "form.submission_file_not_found") tools.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Item className="flex-wrap">
      <ItemContent>
        <ItemTitle>{label}</ItemTitle>
        <ItemDescription>
          {file ? (
            <bdi className="wrap-anywhere">
              {words("file-line", {
                name: file.name ?? "",
                size: formatBytes(file.sizeBytes, { locale }),
              })}
            </bdi>
          ) : (
            words("file-gone-body")
          )}
          {held && <span className="block">{words(`${held.words}-body`)}</span>}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {!file ? (
          <StatusChip tone="neutral">{words("file-gone")}</StatusChip>
        ) : held ? (
          <>
            <StatusChip tone={held.tone}>{words(held.words)}</StatusChip>
            {verdict === "PENDING" && (
              <Button type="button" size="sm" variant="outline" onClick={() => tools.refresh()}>
                {words("look-again")}
              </Button>
            )}
          </>
        ) : (
          offered(downloadSubmissionFile) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={busy}
              aria-label={words("file-download-one", { name: label })}
              onClick={() => void download()}
            >
              {words("file-download")}
            </Button>
          )
        )}
      </ItemActions>
      {failure && (
        <div role="alert" className="basis-full">
          <Note tone="danger">{failure}</Note>
        </div>
      )}
    </Item>
  );
}

/** What the sender attached: private, and handed over only once the scanner has let it go. */
export function SenderFiles({ record: { id = "", values = [] } }: { record: Submission }) {
  const { words } = usePage().reading;
  const files = values.filter(({ type, value }) => type === "FILE" && value);
  if (files.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-files")}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <ItemGroup separated>
        {files.map((answer, index) => (
          <SentFile key={answer.key ?? index} lead={id} answer={answer} />
        ))}
      </ItemGroup>
      <p className="text-theme-xs text-foreground-muted">{words("files-private")}</p>
    </div>
  );
}
