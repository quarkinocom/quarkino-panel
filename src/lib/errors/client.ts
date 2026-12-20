import * as React from "react";

import { errorReporter } from "@/config/error-reporting";

import {
  buildReport,
  deliver,
  digestOf,
  newReference,
  type ErrorKind,
  type ErrorReporter,
} from "./report";

/**
 * The browser's half of error reporting: a reference for every error,
 * and each error reported once.
 *
 * **Once** is harder than it looks, because one throw can reach two listeners.
 * An error in render reaches the route boundary; React may also surface it to
 * `window`, and the development overlay does. So the error object is the key: a
 * `WeakSet` of what has been sent, and a `WeakMap` from an error to the
 * reference it was given, so the id in the report is the id on the screen.
 * A thrown string or `undefined` cannot be a key. Those are reported every time
 * they arrive, which is rare and better than never.
 */

let reporter: ErrorReporter = errorReporter;

const references = new WeakMap<object, string>();
const reported = new WeakSet<object>();

/**
 * Report to something else for the length of a test. Returns the undo.
 *
 * Not for a fork: a fork edits `src/config/error-reporting.ts`, which is the
 * one place the choice is written.
 */
export function setErrorReporter(next: ErrorReporter): () => void {
  const previous = reporter;
  reporter = next;
  return () => {
    reporter = previous;
  };
}

/**
 * What the operator quotes for this error. Next's digest for a server error,
 * which matches the server's log line. Otherwise a reference made here, the
 * same one every time it is asked for the same error.
 */
export function referenceFor(error: unknown): string {
  const digest = digestOf(error);
  if (digest) return digest;
  if (typeof error !== "object" || error === null) return newReference();
  let id = references.get(error);
  if (!id) {
    id = newReference();
    references.set(error, id);
  }
  return id;
}

export function reportClientError(kind: ErrorKind, error: unknown): string {
  const id = referenceFor(error);
  // A digest means the server made this error, and `onRequestError` has
  // already reported it with the real message. What reaches the browser is
  // Next's generic stand-in, so a second report would say less than the first.
  // Measured in a production build: one server report, and the boundary showed
  // the same digest.
  if (digestOf(error)) return id;
  if (typeof error === "object" && error !== null) {
    if (reported.has(error)) return id;
    reported.add(error);
  }
  void deliver(
    reporter,
    buildReport(error, { kind, id, digest: digestOf(error), path: window.location.pathname }),
  );
  return id;
}

/**
 * For a boundary: report the error it caught, once, and return the reference
 * to show. The reference is known during render, so the screen and the report
 * carry the same one; the report goes after commit, so a render React throws
 * away sends nothing.
 */
export function useErrorReference(kind: ErrorKind, error: unknown): string {
  const id = referenceFor(error);
  React.useEffect(() => {
    reportClientError(kind, error);
  }, [kind, error]);
  return id;
}

/**
 * Listen for what no boundary sees: an error in an event handler, a timer or a
 * script, and a promise rejected with nobody awaiting it. Returns the undo.
 *
 * Only `ErrorEvent`s. A failed image or stylesheet fires `error` on its own
 * element, and that event does not bubble to `window`. `event.error` is null
 * for a cross-origin script's *"Script error."*, and that is still reported,
 * as the message the browser gave.
 */
export function installWindowReporting(target: Window = window): () => void {
  const onError = (event: ErrorEvent) => {
    reportClientError("window", event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    reportClientError("rejection", event.reason);
  };
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}
