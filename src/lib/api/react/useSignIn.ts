"use client";
import * as React from "react";

import { RETRY_AFTER_CAP_SECONDS, TRANSPORT_ERROR, isAppError, type AppError } from "../app-error";

/**
 * Submitting the sign-in form, and everything that can come back.
 *
 * A hook rather than logic in the component so both forms behave identically
 * and neither has to remember that a 401 means "wrong credentials" while a 429
 * means "wait" — and, more importantly, so neither has to remember that
 * `AppError.fields` exists at all. A form that shows only the top-level message
 * makes an operator hunt for the field that was rejected.
 */

export interface SignInState {
  pending: boolean;
  /** The top-level failure. Shown once, above the form. */
  error: AppError | null;
  /** Per-field messages from the server, keyed by input name. */
  fields: Record<string, string>;
  /**
   * When the server's stated wait ends, as epoch milliseconds — or null when
   * there is no wait. Held as an instant rather than a count, so a tab
   * that was in the background for twenty seconds comes back to the right
   * number instead of one twenty seconds stale.
   */
  retryAt: number | null;
}

export interface SignInResult {
  ok: boolean;
  returnTo: string;
}

const IDLE: SignInState = { pending: false, error: null, fields: {}, retryAt: null };

/**
 * A wait read off a payload, which is data: a number, positive, finite and no
 * longer than the cap, or nothing. The route builds it that way already; this
 * is the browser not taking that on trust.
 */
function waitOf(error: AppError): number | null {
  const seconds = error.retryAfterSeconds;
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(Math.ceil(seconds), RETRY_AFTER_CAP_SECONDS);
}

/** Whole seconds left until `retryAt`, never negative. */
export function secondsUntil(retryAt: number | null, now: number): number {
  return retryAt === null ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000));
}

export function useSignIn(path = "/api/auth/login") {
  const [state, setState] = React.useState<SignInState>(IDLE);
  const [now, setNow] = React.useState(() => Date.now());
  const waiting = state.retryAt !== null;

  // One tick a second while a wait is running, and none otherwise. The tick
  // moves the visible count; nothing announced depends on it.
  React.useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      setState((previous) =>
        previous.retryAt !== null && current >= previous.retryAt
          ? { ...previous, retryAt: null }
          : previous,
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const submit = React.useCallback(
    async (credentials: Record<string, string>, fallbackMessage: string): Promise<SignInResult> => {
      setState({ pending: true, error: null, fields: {}, retryAt: null });

      try {
        const response = await fetch(path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(credentials),
        });

        const body = (await response.json().catch(() => null)) as {
          session?: unknown;
          returnTo?: string;
          error?: AppError;
        } | null;

        if (!response.ok) {
          const error: AppError =
            body?.error && isAppError(body.error)
              ? body.error
              : {
                  code: TRANSPORT_ERROR.UNKNOWN,
                  message: fallbackMessage,
                  status: response.status,
                };

          const wait = waitOf(error);
          const at = Date.now();
          setNow(at);
          setState({
            pending: false,
            error: wait === null ? error : { ...error, retryAfterSeconds: wait },
            fields: error.fields ?? {},
            retryAt: wait === null ? null : at + wait * 1000,
          });
          return { ok: false, returnTo: "/" };
        }

        setState(IDLE);
        return { ok: true, returnTo: body?.returnTo ?? "/" };
      } catch {
        // The request never completed. Same shape as every other failure, so
        // the form has one error path rather than two.
        setState({
          pending: false,
          error: { code: TRANSPORT_ERROR.NETWORK, message: fallbackMessage, status: 0 },
          fields: {},
          retryAt: null,
        });
        return { ok: false, returnTo: "/" };
      }
    },
    [path],
  );

  return {
    ...state,
    /** Seconds until the form may be sent again; 0 when it may be sent now. */
    waitSeconds: secondsUntil(state.retryAt, now),
    submit,
  };
}

/**
 * The message key for a failure code.
 *
 * `data-layer`: branch on `code`, never on `message`. The backend's message is
 * shown when there is no key for the code — Quarkino localises its messages
 * per request, so it is often the better text anyway — but the codes a person
 * needs to *act* differently on get their own words.
 *
 * `security-review` shapes one of these: an unknown email and a wrong password
 * must read identically, or the form becomes an account-enumeration oracle.
 * Quarkino's own spec says it "returns a single generic error for any failure"
 * for exactly this reason; the panel must not undo that by being more helpful.
 */
export const SIGN_IN_MESSAGE_KEY: Record<string, string> = {
  UNAUTHORIZED: "invalid-credentials",
  INVALID_CREDENTIALS: "invalid-credentials",
  FORBIDDEN: "account-locked",
  TOO_MANY_REQUESTS: "too-many-attempts",
  RATE_LIMITED: "too-many-attempts",
  VALIDATION_FAILED: "check-the-form",
  BACKEND_NOT_CONFIGURED: "backend-not-configured",
  [TRANSPORT_ERROR.NETWORK]: "network",
  [TRANSPORT_ERROR.TIMEOUT]: "network",
};

/**
 * The sentence for a failed sign-in or registration, in the sign-in form's
 * words — shared, because a 429 or a dropped connection reads the same
 * whichever form met it, and a second copy of this is how the two would come
 * to disagree.
 *
 * `t` is `auth.signinform`'s translator. `waitSeconds` is the live count from
 * `useSignIn`, so the sentence can change once when a wait is over.
 */
export function signInFailureMessage(
  failure: AppError,
  waitSeconds: number,
  t: (key: string, values?: Record<string, number>) => string,
): string {
  // The server said how long. Said once, in the words it was said:
  // the alert does not tick, because a live region whose text changes every
  // second is read out every second. The count is on the button instead, and
  // the alert changes exactly once more — when the wait is over.
  if (failure.retryAfterSeconds !== undefined) {
    if (waitSeconds === 0) return t("try-again-now");
    return failure.retryAfterSeconds >= 90
      ? t("too-many-attempts-minutes", { minutes: Math.ceil(failure.retryAfterSeconds / 60) })
      : t("too-many-attempts-seconds", { seconds: failure.retryAfterSeconds });
  }
  const key = SIGN_IN_MESSAGE_KEY[failure.code];
  // No key for this code: show the server's own message, which Quarkino
  // localises per request. `data-layer` — branch on the code, show the
  // message, never parse it.
  return key ? t(key) : failure.message || t("generic-failure");
}
