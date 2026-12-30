"use client";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { isAppError, type AppError } from "@/lib/api/app-error";
import type { Operation } from "@/lib/api/operations";
import type { Answer } from "@/lib/api/shapes";
import type { RequestParts } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Order, OrderLine } from "./orders";

/** A draft as it was read, with the version every change to it is made from. */
export type Draft = Pick<Order, "id" | "version">;

/** The draft its page shows: what is wrong with it, and what fell off it, beside the order. */
export type ReadDraft = Order &
  Partial<Pick<Answer<"getOrderDraft">, "problems" | "couponsDropped">>;

/** One of its lines, with the whole draft it was read in. */
export type DraftLine = OrderLine & { draft: Order };

const STALE = "order_desk.version_stale";

/**
 * The version each draft came to by this window's own last change. The page reads
 * the draft again after a change, and a dialog opened before that answer still
 * holds the version before it: without this, the operator's own save would be
 * told to them as somebody else's.
 */
const own = new WeakMap<QueryClient, Map<string, number>>();

const versionIn = (answer: unknown): number | undefined => {
  const version = (answer as { order?: { version?: unknown } } | undefined)?.order?.version;
  return typeof version === "number" ? version : undefined;
};

/**
 * Changes a draft as it was read. When somebody else has changed it since, the
 * server refuses: that is said, the draft is read again, and the change is the
 * operator's to make once more. It is never sent again from here.
 */
export function useDraftWrite({ id, version }: Draft) {
  const { perform, reading, tools } = usePage();
  const client = useQueryClient();
  return async (
    operation: Operation,
    { params, ...parts }: Omit<RequestParts, "ifMatch"> = {},
  ): Promise<unknown> => {
    const mine = own.get(client) ?? new Map<string, number>();
    own.set(client, mine);
    try {
      const answer = await perform(operation, {
        ...parts,
        params: { ...params, id },
        ifMatch:
          version === undefined ? undefined : String(Math.max(version, mine.get(id) ?? version)),
      });
      const next = versionIn(answer);
      if (next !== undefined) mine.set(id, next);
      return answer;
    } catch (error) {
      if (!isAppError(error) || error.key !== STALE) throw error;
      tools.refresh();
      const told: AppError = { ...error, fields: undefined, message: reading.words("stale") };
      throw told;
    }
  };
}
