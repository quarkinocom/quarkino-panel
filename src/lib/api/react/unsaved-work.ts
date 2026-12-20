import * as React from "react";

/**
 * Whether anything on this page holds input the operator has not saved yet.
 *
 * It exists for one moment: the session ending underneath a form. The usual
 * answer to an ended session is to reload the page through sign-in, and a
 * reload discards a half-filled form — which `schema-forms` names as the single
 * most resented thing an admin panel does. So a form that holds unsaved input
 * says so here, and `session-refresh.ts` asks before it leaves.
 *
 * A module-level set rather than a context, because the question is asked from
 * the refresh coordinator's callback, outside React, and because the answer is
 * about the page rather than about any one subtree. Each holder gets its own
 * token, so two forms releasing in either order cannot release each other.
 */
const holders = new Set<symbol>();

/** Mark this page as holding unsaved input. Returns the release. */
export function holdUnsavedWork(): () => void {
  const token = Symbol("unsaved-work");
  holders.add(token);
  return () => {
    holders.delete(token);
  };
}

export function hasUnsavedWork(): boolean {
  return holders.size > 0;
}

/**
 * Hold while `dirty` is true; release when it goes false or the caller unmounts.
 *
 * `SchemaForm` calls this, so every form rendered from metadata is covered
 * without a call site remembering. A form assembled any other way calls it
 * with its own notion of dirty.
 */
export function useUnsavedWork(dirty: boolean): void {
  React.useEffect(() => (dirty ? holdUnsavedWork() : undefined), [dirty]);
}
