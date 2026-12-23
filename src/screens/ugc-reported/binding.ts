import type { PageBinding } from "@/lib/pages/binding";

import { binding as ugc, detail, list, queueFilters } from "../ugc/binding";

/**
 * The same queue as reviews and comments, asked only for the posts readers have
 * reported. There is no endpoint of its own: `reportedOnly` is a filter of the
 * list, so every decision, reply and switch is the one the other screen binds.
 */
export const binding: PageBinding = {
  recordName: ugc.recordName,
  views: {
    list: {
      ...list,
      // The list is always the reported posts, so there is no filter for it.
      filters: queueFilters,
      query: () => ({ filters: { reportedOnly: "true" } }),
      // Not the queue's line: every post here is reported, and the one that
      // matters is the one readers still see.
      counts: [
        { words: "count-total" },
        { words: "count-still-shown", filters: { status: "APPROVED" } },
      ],
    },
    detail,
  },
  actions: ugc.actions,
  dialogs: {
    moderate: ugc.dialogs!.moderate!,
    reply: ugc.dialogs!.reply!,
    private: ugc.dialogs!.private!,
  },
};
