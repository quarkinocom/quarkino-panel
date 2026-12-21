"use client";
import * as React from "react";

import { RETRY_AFTER_CAP_SECONDS, TRANSPORT_ERROR, isAppError, type AppError } from "../app-error";
import { postAuth, unusable } from "./auth-request";
import { askForPasskey } from "./passkey";
import { solveProof } from "../session/proof-of-work";
import { TWO_FACTOR_EXPIRED, readSignInAnswer, type SignInAnswer } from "../session/sign-in";

/**
 * Submitting the sign-in form, and everything that can come back.
 *
 * A hook rather than logic in the component so the form
 * does not have to remember that a 401 means "wrong credentials" while a 429
 * means "wait" — and, more importantly, so it does not have to remember that
 * `AppError.fields` exists at all. A form that shows only the top-level message
 * makes an operator hunt for the field that was rejected.
 */

export interface SignInState {
  /** Which half of the sign-in is on screen. */
  step: "credentials" | "two-factor";
  pending: boolean;
  /** Pending because the browser is solving the backend's puzzle, not waiting on it. */
  checking: boolean;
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

const IDLE: SignInState = {
  step: "credentials",
  pending: false,
  checking: false,
  error: null,
  fields: {},
  retryAt: null,
};

/** The backend asks for a CAPTCHA the panel cannot draw. */
const CAPTCHA_REQUIRED = "CAPTCHA_REQUIRED";
/** The passkey was offered and not accepted, by the browser or by the backend. */
const PASSKEY_FAILED = "PASSKEY_FAILED";
/** What the backend calls any refused second factor. */
const REFUSED_FACTOR = "security.invalid_two_factor_challenge";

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

export function useSignIn() {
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

  // Leaving the page stops a puzzle that is still being solved.
  const leaving = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    leaving.current = controller;
    return () => controller.abort();
  }, []);

  /** Shows a failure, on the step it belongs to. */
  const fail = React.useCallback((error: AppError) => {
    const wait = waitOf(error);
    const at = Date.now();
    setNow(at);
    setState((previous) => ({
      // The challenge ran out: there is no code that could still work, so the
      // operator is taken back to the password with the reason above it.
      step: error.code === TWO_FACTOR_EXPIRED ? "credentials" : previous.step,
      pending: false,
      checking: false,
      error: wait === null ? error : { ...error, retryAfterSeconds: wait },
      fields: error.fields ?? {},
      retryAt: wait === null ? null : at + wait * 1000,
    }));
  }, []);

  /**
   * Sends one half of the sign-in. Resolves to where to go when it is
   * complete, and to `null` whenever there is something more on screen: a
   * failure, or the second step.
   */
  const send = React.useCallback(
    async (
      action: "login" | "two-factor",
      body: Record<string, unknown>,
      fallbackMessage: string,
    ): Promise<string | null> => {
      setState((previous) => ({ ...IDLE, step: previous.step, pending: true }));
      try {
        let answer = await post(action, body, fallbackMessage);

        if (answer.step === "proof") {
          setState((previous) => ({ ...previous, checking: true }));
          const { challenge } = answer;
          const powSolution = await solveProof(challenge, leaving.current?.signal);
          if (powSolution === null) throw unusable(fallbackMessage);
          setState((previous) => ({ ...previous, checking: false }));
          answer = await post(
            action,
            { ...body, powPrefix: challenge.prefix, powSolution },
            fallbackMessage,
          );
          // Once. A solved puzzle answered with another is a server that will
          // not be satisfied, not one more thing to try.
          if (answer.step === "proof") throw unusable(fallbackMessage);
        }

        if (answer.step === "captcha") {
          throw { code: CAPTCHA_REQUIRED, message: fallbackMessage, status: 0 } satisfies AppError;
        }
        if (answer.step === "two-factor") {
          setState({ ...IDLE, step: "two-factor" });
          return null;
        }
        // Still pending: the page is about to be left, and a form that woke up
        // in the meantime could be sent twice.
        return answer.returnTo;
      } catch (cause) {
        if (leaving.current?.signal.aborted) return null;
        const failure = isAppError(cause) ? cause : unusable(fallbackMessage);
        // The backend refuses a code and a passkey with one key, and "that
        // code is wrong" is no answer to somebody who typed none.
        fail(
          "passkey" in body && failure.key === REFUSED_FACTOR
            ? { ...failure, key: undefined, code: PASSKEY_FAILED }
            : failure,
        );
        return null;
      }
    },
    [fail],
  );

  const submit = React.useCallback(
    (credentials: { email: string; password: string }, fallbackMessage: string) =>
      send("login", credentials, fallbackMessage),
    [send],
  );
  const submitCode = React.useCallback(
    (code: string, fallbackMessage: string) => send("two-factor", { code }, fallbackMessage),
    [send],
  );
  /** The second step, with a passkey in place of a code. */
  const submitPasskey = React.useCallback(
    async (fallbackMessage: string): Promise<string | null> => {
      setState((previous) => ({ ...IDLE, step: previous.step, pending: true }));
      let passkey: Record<string, unknown> | null;
      try {
        const asked = (await postAuth("passkey-options", {}, fallbackMessage)) as {
          options?: unknown;
        } | null;
        passkey = await askForPasskey(asked?.options, leaving.current?.signal);
      } catch (cause) {
        if (leaving.current?.signal.aborted) return null;
        fail(isAppError(cause) ? cause : { ...unusable(fallbackMessage), code: PASSKEY_FAILED });
        return null;
      }
      if (!passkey) {
        // Closed by the operator, which is not a failure to report.
        setState((previous) => ({ ...previous, pending: false }));
        return null;
      }
      return send("two-factor", { passkey }, fallbackMessage);
    },
    [fail, send],
  );
  /** Back from the second step to the password. */
  const restart = React.useCallback(() => setState(IDLE), []);

  return {
    ...state,
    /** Seconds until the form may be sent again; 0 when it may be sent now. */
    waitSeconds: secondsUntil(state.retryAt, now),
    submit,
    submitCode,
    submitPasskey,
    restart,
  };
}

/** One half of a sign-in, with the answer read rather than trusted. */
async function post(
  action: "login" | "two-factor",
  body: Record<string, unknown>,
  fallbackMessage: string,
): Promise<SignInAnswer> {
  const answer = readSignInAnswer(await postAuth(action, body, fallbackMessage));
  if (!answer) throw unusable(fallbackMessage);
  return answer;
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
  [TWO_FACTOR_EXPIRED]: "two-factor-expired",
  [CAPTCHA_REQUIRED]: "captcha-required",
  [PASSKEY_FAILED]: "passkey-failed",
  [TRANSPORT_ERROR.NETWORK]: "network",
  [TRANSPORT_ERROR.TIMEOUT]: "network",
};

/**
 * The refusals that share a code with a wrong password and are not one. Read
 * before the table above: *"that email and password do not match"* about a
 * mistyped code sends the operator to fix the wrong thing.
 */
const MESSAGE_KEY_BY_REFUSAL: Record<string, string> = {
  [REFUSED_FACTOR]: "wrong-code",
  "security.webauthn_no_passkeys": "no-passkeys",
  "auth.password_has_expired": "password-expired",
};

/**
 * The sentence for a failed sign-in, in the sign-in form's words.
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
  const key = MESSAGE_KEY_BY_REFUSAL[failure.key ?? ""] ?? SIGN_IN_MESSAGE_KEY[failure.code];
  // No key for this code: show the server's own message, which Quarkino
  // localises per request. `data-layer` — branch on the code, show the
  // message, never parse it.
  return key ? t(key) : failure.message || t("generic-failure");
}

/** What the submit button says while a wait runs, or `null` when none does. */
export function signInWaitLabel(
  waitSeconds: number,
  t: (key: string, values?: Record<string, number>) => string,
): string | null {
  if (waitSeconds === 0) return null;
  return waitSeconds >= 90
    ? t("wait-minutes", { minutes: Math.ceil(waitSeconds / 60) })
    : t("wait-seconds", { seconds: waitSeconds });
}
