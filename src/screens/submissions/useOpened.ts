import * as React from "react";

import { markSubmissionRead } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { usePage } from "@/lib/pages/PageProvider";

import type { Submission } from "./submissions";

/**
 * Opening a lead reads it, for the whole team: there is one flag. Once for each
 * visit, so an operator who marks it unread on its own page leaves it so.
 */
export function useOpened({ id, isRead }: Submission) {
  const { offered, perform } = usePage();
  const seen = React.useRef<string | null>(null);
  const open = React.useEffectEvent((lead: string) => {
    if (isRead !== false || !offered(markSubmissionRead)) return;
    perform(markSubmissionRead, {
      params: { id: lead },
      body: { isRead: true } satisfies Body<"markSubmissionRead">,
      // Nothing the operator asked for: a lead still marked unread says it well enough.
    }).catch(() => undefined);
  });
  React.useEffect(() => {
    if (!id || seen.current === id) return;
    seen.current = id;
    open(id);
  }, [id]);
}
