"use client";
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
 * Changes a draft as it was read. When somebody else has changed it since, the
 * server refuses: that is said, the draft is read again, and the change is the
 * operator's to make once more. It is never sent again from here.
 */
export function useDraftWrite({ id, version }: Draft) {
  const { perform, reading, tools } = usePage();
  return async (
    operation: Operation,
    { params, ...parts }: Omit<RequestParts, "ifMatch"> = {},
  ): Promise<unknown> => {
    try {
      return await perform(operation, {
        ...parts,
        params: { ...params, id },
        ifMatch: version === undefined ? undefined : String(version),
      });
    } catch (error) {
      if (!isAppError(error) || error.key !== STALE) throw error;
      tools.refresh();
      const told: AppError = { ...error, fields: undefined, message: reading.words("stale") };
      throw told;
    }
  };
}
