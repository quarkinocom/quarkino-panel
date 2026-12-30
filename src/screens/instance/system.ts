import { listSystemExtensionPoints } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { perAnswer } from "@/lib/pages/per-answer";

export type Job = Row<"listSystemQueueFailedJobs", "jobs">;
type Slot = Row<"listSystemExtensionPoints", "slots">;
export type Point = Row<"listSystemExtensionPoints", "points"> & {
  /** What was composed into it. Only a slot has that. */
  slot?: Slot;
};

/** The word for each kind. */
export const KINDS: Record<Point["kind"], string> = {
  slot: "kind.slot",
  event: "kind.event",
  filter: "kind.filter",
  strategy: "kind.strategy",
  decoratable: "kind.decoratable",
};

/** The catalogue, each slot with what this app put in it. */
export const everyPoint = {
  operation: listSystemExtensionPoints,
  pick: perAnswer(({ points, slots }: Answer<"listSystemExtensionPoints">): readonly Point[] =>
    points.map((point) => ({
      ...point,
      slot:
        point.kind === "slot"
          ? // A point is named by the unit that declares it and then its slot.
            slots.find(({ slot }) => point.id.endsWith(`.${slot}`))
          : undefined,
    })),
  ),
};

/** Longer than a working queue keeps its first job waiting. */
const PATIENCE = 5 * 60_000;

/**
 * The first job has waited too long for a queue nobody paused: the worker may be
 * down. How many wait or run says nothing of it, since a busy queue has both.
 */
export const isStuck = ({
  paused,
  oldestWaitingAt,
}: Pick<Row<"listSystemQueues", "queues">, "paused" | "oldestWaitingAt">): boolean =>
  !paused &&
  // A queue that could not be read says neither.
  Boolean(oldestWaitingAt) &&
  Date.now() - Date.parse(oldestWaitingAt!) > PATIENCE;

/** The modules the panel has a name for; another keeps its key. */
const NAMED_MODULES = new Set([
  "kernel",
  "content",
  "wallet",
  "payments",
  "commerce",
  "engagement",
  "chat_bots",
]);

/** A module's name in the operator's language, with its key under it where they differ. */
export const moduleTitle = (id: string, words: (key: string) => string) =>
  NAMED_MODULES.has(id) ? { title: words(`module.${id}`), subtitle: id } : { title: id };
