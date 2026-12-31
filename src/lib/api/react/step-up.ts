"use client";
import * as React from "react";

import type { AppError } from "../app-error";
import type { Session } from "../session/capabilities";
import type { ApiClient } from "../transport";

/**
 * Step-up re-authentication, as a seam.
 *
 * Quarkino's `POST /me/security/step-up` takes a TOTP or recovery code from an
 * operator with two factors, or the password from one without, and answers
 * with a short-lived cookie its write guard honours. The base owns the part
 * that does not depend on that exchange — the interception, the dialog, the
 * retry — and the fork supplies the rest here.
 */

/** What the operator proves. Per operator, not per install. */
export type StepUpFactor = "password" | "code";

export type StepUpOutcome =
  | { granted: true }
  /**
   * The factor was refused. `error` is what the server said, through the
   * adapter's allowlist, and its `retryAfterSeconds` is a wait to count down;
   * `attemptsLeft` is drawn when the backend sends one.
   */
  | {
      granted: false;
      error: AppError;
      attemptsLeft?: number;
      /** The backend wants this factor instead; the dialog asks for it next. */
      factor?: StepUpFactor;
    };

export interface StepUpAdapter {
  /**
   * Which factor this operator proves. A function where it depends on who is
   * signed in — Quarkino asks a code of an operator with two factors and the
   * password of one without — and it is read each time the dialog asks.
   */
  factor: StepUpFactor | (() => StepUpFactor);
  /**
   * Whether a failed action means *step up first*. Recognising it is the
   * backend's own knowledge, not the generic layer's guess.
   */
  required: (error: unknown) => boolean;
  /**
   * Trade the factor for a grant. The grant itself should never reach the
   * browser: Quarkino's is a cookie, held by the panel's server and attached
   * there, where the session's is.
   */
  exchange: (
    proof: { password?: string; code?: string },
    signal: AbortSignal,
  ) => Promise<StepUpOutcome>;
  /**
   * A passkey, where the backend takes one as the proof. Offered beside the
   * typed factor, never instead of it: the code always works.
   */
  passkey?: StepUpPasskey;
}

export interface StepUpPasskey {
  /** Whether to offer it to this operator, in this browser. Read when the dialog opens. */
  offered: () => boolean;
  /**
   * Ask the browser for the passkey and trade it for a grant. `null` when the
   * operator closed the browser's prompt: nothing to say, the dialog stays.
   */
  prove: (signal: AbortSignal) => Promise<StepUpOutcome | null>;
}

/** What an adapter is built from: who is signed in, and the panel's auth route. */
export interface StepUpContext {
  session: Session | null;
  /** A client on `/api/auth`, sharing the one session refresh. */
  auth: ApiClient;
}

export type StepUpFactory = (context: StepUpContext) => StepUpAdapter;

/** Why the dialog is asking: the first time, or because the grant lapsed. */
export type StepUpReason = "required" | "expired";

/** Opens the dialog; resolves `true` once a grant is held, `false` if cancelled. */
export type StepUpAsk = (reason: StepUpReason) => Promise<boolean>;

export interface StepUpGate {
  adapter: StepUpAdapter;
  ask: StepUpAsk;
}

const StepUpContext = React.createContext<StepUpGate | null>(null);

export const StepUpGateProvider = StepUpContext.Provider;

/** The gate, or `null` where the fork has none — then `stepUp` does nothing. */
export const useStepUpGate = (): StepUpGate | null => React.useContext(StepUpContext);

/**
 * Run an action, stepping up if it asks, and run it again with the same input.
 *
 * Twice at most. A grant can lapse between the exchange and the re-run —
 * short-lived is the point of it — and then the dialog says so and asks once
 * more. A second lapse is not answered with a third dialog: the action fails
 * with its own error rather than trapping the operator in a loop.
 *
 * Cancelling fails the action with the error that asked, so the screen's own
 * failure path runs and nothing it holds is thrown away.
 *
 * `beforeAsk` runs right before the dialog opens, for an action holding
 * something that would cover it, like a tab opened in the click.
 */
export async function runWithStepUp<T>(
  run: () => Promise<T>,
  gate: StepUpGate | null,
  beforeAsk?: () => void,
): Promise<T> {
  if (!gate) return run();
  let reason: StepUpReason = "required";
  for (let round = 0; ; round++) {
    try {
      return await run();
    } catch (error) {
      if (round >= 2 || !gate.adapter.required(error)) throw error;
      beforeAsk?.();
      if (!(await gate.ask(reason))) throw error;
      reason = "expired";
    }
  }
}

/**
 * The same for a write an operator pressed for that is no `useApiMutation`, because
 * its answer may not be kept or it goes out several at once. A write nobody pressed
 * for, like a heartbeat, does not use it: a dialog out of nowhere is no answer.
 */
export function useStepUpRun(): <T>(run: () => Promise<T>, beforeAsk?: () => void) => Promise<T> {
  const gate = useStepUpGate();
  return React.useCallback((run, beforeAsk) => runWithStepUp(run, gate, beforeAsk), [gate]);
}
