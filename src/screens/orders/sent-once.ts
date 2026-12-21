"use client";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as React from "react";

import { isAppError } from "@/lib/api/app-error";

/** Whether the server never said what became of it. */
export const isUnanswered = (error: unknown) =>
  !isAppError(error) || error.status === 0 || error.status >= 500;

const unanswered = new WeakMap<QueryClient, Set<string>>();

/**
 * A call that sends money back, and nobody may repeat without knowing how the
 * first one ended. A refusal is an ending. Without an answer it stays locked for
 * as long as the panel is open, whichever dialog is opened again.
 */
export function useSentOnce(name: string) {
  const client = useQueryClient();
  const [locked, setLocked] = React.useState(() => unanswered.get(client)?.has(name) ?? false);
  const send = async <T>(call: () => Promise<T>): Promise<T> => {
    try {
      return await call();
    } catch (error) {
      if (isUnanswered(error)) {
        const names = unanswered.get(client) ?? new Set<string>();
        unanswered.set(client, names.add(name));
        setLocked(true);
      }
      throw error;
    }
  };
  return { locked, send };
}
