import { isAppError } from "../app-error.ts";
import type { StepUpContext, StepUpAdapter } from "../react/step-up.ts";

/**
 * Quarkino's step-up: a 403 `STEP_UP_REQUIRED`, answered with a code by an
 * operator with a second factor and with the password by one without.
 */
export function quarkinoStepUp({ session, auth }: StepUpContext): StepUpAdapter {
  return {
    factor: () => (session()?.twoFactor ? "code" : "password"),
    required: (error) => isAppError(error) && error.code === "STEP_UP_REQUIRED",
    exchange: async (proof, signal) => {
      try {
        await auth.request({ method: "POST", path: "/step-up", body: proof, signal });
        return { granted: true };
      } catch (error) {
        if (!isAppError(error) || !REFUSED.has(error.status)) throw error;
        return {
          granted: false,
          error,
          // An operator whose only second factor is a passkey is not reported
          // as having one, and is refused a password all the same. The refusal
          // names a code, so a code is what the dialog asks for next.
          ...(error.key === "security.code_invalid" ? { factor: "code" as const } : {}),
        };
      }
    },
  };
}

/** The backend read the proof and said no, or not yet. Anything else is a failure. */
const REFUSED = new Set([400, 422, 429]);
