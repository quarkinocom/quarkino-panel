"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getRecordHistory } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import { RecordHistory } from "../audit/RecordHistory";
import { recordId } from "./messages";

const TYPE = "message_override";

/** Who worded it, and the way to the page an earlier text is put back from. */
export function MessageHistory() {
  const { offered, params, reading } = usePage();
  const id = recordId(params);
  return (
    <div className="flex flex-col gap-3">
      <RecordHistory targetType={TYPE} targetId={id} />
      {offered(getRecordHistory) && (
        <>
          <p className="text-theme-sm text-foreground-muted">{reading.words("restore-note")}</p>
          <Button asChild size="sm" variant="outline" className="self-start">
            <Link href={`/system/records/${TYPE}/${encodeURIComponent(id)}`}>
              {reading.words("open-history")}
            </Link>
          </Button>
        </>
      )}
    </div>
  );
}
