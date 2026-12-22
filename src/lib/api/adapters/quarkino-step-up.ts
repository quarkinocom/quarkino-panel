import { isAppError } from "../app-error.ts";
import { askForPasskey, supportsPasskeys } from "../react/passkey.ts";
import type { StepUpContext, StepUpAdapter, StepUpOutcome } from "../react/step-up.ts";

/**
 * Quarkino's step-up: a 403 `STEP_UP_REQUIRED`, answered with a code by an
 * operator with a second factor and with the password by one without. An
 * operator with a second factor may answer with a passkey instead.
 */
export function quarkinoStepUp({ session, auth }: StepUpContext): StepUpAdapter {
  /** A refusal the dialog shows; anything else is thrown as a failure. */
  const refusal = (error: unknown): StepUpOutcome => {
    if (!isAppError(error) || !REFUSED.has(error.status)) throw error;
    return {
      granted: false,
      error,
      // An operator whose only second factor is a passkey is not reported
      // as having one, and is refused a password all the same. The refusal
      // names a code, so a code is what the dialog asks for next.
      ...(error.key === "security.code_invalid" ? { factor: "code" as const } : {}),
    };
  };

  return {
    factor: session?.twoFactor ? "code" : "password",
    required: (error) => isAppError(error) && error.code === "STEP_UP_REQUIRED",
    exchange: async (proof, signal) => {
      try {
        await auth.request({ method: "POST", path: "/step-up", body: proof, signal });
        return { granted: true };
      } catch (error) {
        return refusal(error);
      }
    },
    passkey: {
      // The contract does not say whether the operator has a passkey, only
      // that they have a second factor, which a passkey counts as. One without
      // is told so by the server's own refusal, and the code is still there.
      offered: () => session?.twoFactor === true && supportsPasskeys(),
      prove: async (signal) => {
        let options: unknown;
        try {
          const asked = await auth.request<{ options?: unknown }>({
            method: "POST",
            path: "/step-up-passkey-options",
            body: {},
            signal,
          });
          options = asked.options;
        } catch (error) {
          return refusal(error);
        }
        const response = await askForPasskey(options, signal);
        if (!response) return null;
        try {
          await auth.request({
            method: "POST",
            path: "/step-up",
            body: { passkey: response },
            signal,
          });
          return { granted: true };
        } catch (error) {
          return refusal(error);
        }
      },
    },
  };
}

/** The backend read the proof and said no, or not yet. Anything else is a failure. */
const REFUSED = new Set([400, 422, 429]);
