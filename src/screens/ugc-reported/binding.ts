import { listUgcPosts } from "@/lib/api/generated/quarkino-operations";
import type { PageBinding } from "@/lib/pages/binding";

import { binding as ugc, detail, list, queueFilters } from "../ugc/binding";

/** Each tab is counted by asking for its filters alone, so they say all of it. */
const reported = (status: string) => () => ({ status, reportedOnly: "true" });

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
      // One filter each, because core takes one status: the queue's saved views are over
      // every post, not the reported ones, so none is offered here.
      savedViews: {
        resource: "ugc",
        presets: {
          operation: listUgcPosts,
          items: [
            { id: "still-shown", label: "still-shown", filters: reported("APPROVED") },
            { id: "pending", label: "pending", filters: reported("PENDING") },
            { id: "rejected", label: "rejected", filters: reported("REJECTED") },
            { id: "spam", label: "spam", filters: reported("SPAM") },
          ],
        },
      },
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
    spam: ugc.dialogs!.spam!,
    reply: ugc.dialogs!.reply!,
    private: ugc.dialogs!.private!,
  },
};
