"use client";
import { Alert } from "@/components/ui/alert";
import { usePage } from "@/lib/pages/PageProvider";

import type { ReadDraft } from "./draft";

/**
 * Why a draft cannot be finalised yet, and which codes the last change took off
 * it, each in the server's own sentence.
 */
export function DraftStanding({ record }: { record: ReadDraft }) {
  const { words } = usePage().reading;
  const { problems = [], couponsDropped = [] } = record;
  const list = (items: readonly { id: string; text: string }[]) => (
    <ul className="flex list-disc flex-col gap-1 ps-5">
      {items.map(({ id, text }) => (
        <li key={id}>{text}</li>
      ))}
    </ul>
  );
  if (problems.length === 0 && couponsDropped.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {problems.length > 0 && (
        <Alert
          variant="danger"
          title={words("problems-title")}
          message={list(
            problems.map(({ key, message }, index) => ({ id: `${key}/${index}`, text: message })),
          )}
        />
      )}
      {couponsDropped.length > 0 && (
        <Alert
          variant="warning"
          title={words("dropped-title")}
          message={
            <div className="flex flex-col gap-2">
              {list(
                couponsDropped.map(({ code, reason }, index) => ({
                  id: `${code ?? ""}/${index}`,
                  text: code
                    ? words("dropped", { code, reason })
                    : words("dropped-discount", { reason }),
                })),
              )}
              <p>{words("dropped-total")}</p>
            </div>
          }
        />
      )}
    </div>
  );
}
