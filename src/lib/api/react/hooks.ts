"use client";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";

import type { AppError } from "../app-error";
import type { ListEndpoint, ListQuery, ListResult } from "../list-query";
import { queryKeys } from "../query-keys";
import { useApi } from "./ApiProvider";
import { runWithStepUp, useStepUpGate } from "./step-up";
import { useKeyRoot } from "./useKeyRoot";

/**
 * Re-exported because a screen that needs the client for a one-off request —
 * a token, a POST that is not a mutation — was otherwise reaching past this
 * module into `ApiProvider`. Spikes did it. The hooks module is where a
 * screen already looks.
 */
export { useApi } from "./ApiProvider";

/**
 * The hooks a screen uses, and the only ones it should.
 *
 * They exist so that the three things easy to get wrong — the key, the
 * cancellation, and the error type — are got right once. A screen that calls
 * `useQuery` directly has to remember all three, and the one it forgets is
 * usually cancellation, which is invisible until a fast operator pages through
 * a table and the third response overwrites the fifth.
 */

/** A page of records. */
export function useList<T>(
  resource: string,
  path: string,
  endpoint: ListEndpoint,
  query: ListQuery,
  options?: Partial<UseQueryOptions<ListResult<T>, AppError>>,
) {
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<ListResult<T>, AppError>({
    queryKey: queryKeys.list(root, resource, query),
    // The signal is what TanStack aborts on unmount and on a superseded
    // refetch. Dropping it is the difference between a cancelled request and a
    // stale response arriving after a fresher one.
    queryFn: ({ signal }) => api.list<T>(path, endpoint, query, signal),
    ...options,
  });
}

/** One record. */
export function useDetail<T>(
  resource: string,
  path: string,
  id: string,
  options?: Partial<UseQueryOptions<T, AppError>>,
) {
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<T, AppError>({
    queryKey: queryKeys.detail(root, resource, id),
    queryFn: ({ signal }) => api.request<T>({ method: "GET", path, signal }),
    ...options,
  });
}

export interface MutationScope {
  /** The resource whose lists this mutation invalidates. */
  resource: string;
  /**
   * How much to invalidate when it succeeds.
   *
   * `lists` is the default and usually right: a create or a delete changes
   * which records are on which page, but an open detail view of a *different*
   * record has not changed and refetching it is work nobody asked for.
   *
   * `resource` is for a mutation that can change a record you might be looking
   * at — a bulk action, a status change that cascades.
   *
   * `none` is for a mutation that owns its own reconciliation, having already
   * written the server's response into the cache.
   */
  invalidate?: "lists" | "resource" | "none";
  /**
   * This action needs a fresh factor. Declared here, on the action,
   * because a screen that has to remember to ask is a screen that will forget:
   * the mutation runs, and if it fails with what the fork's `StepUpAdapter`
   * recognises, the dialog asks and the same mutation runs again with the same
   * variables. Where the shell mounts no `StepUpProvider` it does nothing.
   */
  stepUp?: boolean;
}

/**
 * A mutation that knows what it invalidates.
 *
 * The blunt alternative — `invalidateQueries()` with no key — refetches every
 * query on the screen. The panel stays correct and feels broken, which is the
 * worst combination to debug because nothing is wrong.
 */
export function useApiMutation<TData, TVariables>(
  scope: MutationScope,
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: Omit<UseMutationOptions<TData, AppError, TVariables>, "mutationFn">,
) {
  const root = useKeyRoot();
  const queryClient = useQueryClient();
  const mode = scope.invalidate ?? "lists";
  const gate = useStepUpGate();

  return useMutation<TData, AppError, TVariables>({
    mutationFn: scope.stepUp
      ? (variables) => runWithStepUp(() => mutationFn(variables), gate)
      : mutationFn,
    ...options,
    onSettled: async (data, error, variables, context) => {
      if (mode !== "none") {
        await queryClient.invalidateQueries({
          queryKey:
            mode === "resource"
              ? queryKeys.resource(root, scope.resource)
              : queryKeys.lists(root, scope.resource),
        });
      }
      // `onSettled` rather than `onSuccess`: a failed mutation may still have
      // left an optimistic value in the cache, and the rollback below restores
      // the old one — but only the server can say what is actually there now.
      await options?.onSettled?.(data, error, variables, context, {
        client: queryClient,
        meta: undefined,
      });
    },
  });
}

export interface OptimisticOptions<TVariables, TSnapshot> {
  /** Read what is in the cache now, so it can be put back. */
  snapshot: (variables: TVariables) => TSnapshot;
  /** Write what the operator expects to see. */
  apply: (variables: TVariables) => void;
  /** Put the snapshot back. */
  rollback: (snapshot: TSnapshot) => void;
}

/**
 * An optimistic update, with the two halves people forget.
 *
 * The pattern is not "write it and hope". It is:
 *
 * 1. **Cancel** in-flight queries for that key, or one lands after the
 *    optimistic write and overwrites it with the value from before.
 * 2. **Snapshot** the current value.
 * 3. **Apply** the expected one.
 * 4. On error, **roll back** to the snapshot.
 * 5. On settle, **invalidate** — because what the operator expected and what
 *    the server did are not always the same thing, and the server is the
 *    authority. `data-layer` calls this reconciling against the response.
 *
 * Step 1 is the one that gets missed, and its symptom is the worst kind: the
 * change appears, then silently reverts a moment later, and only on a slow
 * connection.
 */
export function useOptimisticMutation<TData, TVariables, TSnapshot>(
  scope: MutationScope,
  mutationFn: (variables: TVariables) => Promise<TData>,
  optimistic: OptimisticOptions<TVariables, TSnapshot>,
  options?: Omit<UseMutationOptions<TData, AppError, TVariables>, "mutationFn">,
) {
  const root = useKeyRoot();
  const queryClient = useQueryClient();
  const key = queryKeys.resource(root, scope.resource);

  return useApiMutation<TData, TVariables>(scope, mutationFn, {
    ...options,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: key });
      const snapshot = optimistic.snapshot(variables);
      optimistic.apply(variables);
      return { snapshot } as never;
    },
    onError: (error, variables, context) => {
      const held = context as { snapshot?: TSnapshot } | undefined;
      if (held?.snapshot !== undefined) optimistic.rollback(held.snapshot);
      options?.onError?.(error, variables, context, { client: queryClient, meta: undefined });
    },
  });
}
