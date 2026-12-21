/**
 * The three things a right-looking sign-in can answer.
 *
 * Quarkino sends all of them as a 200, so the status says nothing: a session,
 * a second factor still owed, or a puzzle to solve before the password is even
 * read. Taking every 200 for a session is how an operator with two factors was
 * sent to a panel with nobody signed in to it.
 */
import type { ProofChallenge } from "./proof-of-work.ts";

/** What the backend said, read from its body. `null` for a body that is none of them. */
export type UpstreamSignIn =
  | { kind: "signed-in" }
  | { kind: "two-factor"; challengeToken: string }
  | { kind: "proof"; challenge: ProofChallenge }
  | { kind: "captcha" };

/** What the panel's own route tells the browser. Carries no token of any kind. */
export type SignInAnswer =
  | { step: "done"; returnTo: string }
  | { step: "two-factor" }
  | { step: "proof"; challenge: ProofChallenge }
  /** The backend wants a CAPTCHA from a provider the panel does not embed. */
  | { step: "captcha" };

/** The panel's own code for a second step whose challenge is gone. */
export const TWO_FACTOR_EXPIRED = "TWO_FACTOR_EXPIRED";

/** What a passkey prompt needs: the options for the browser, the token for us. */
export function readPasskeyOptions(
  body: unknown,
): { options: Record<string, unknown>; token: string } | null {
  if (!isRecord(body) || !isRecord(body.options)) return null;
  return typeof body.token === "string" && body.token
    ? { options: body.options, token: body.token }
    : null;
}

export function readUpstreamSignIn(body: unknown): UpstreamSignIn | null {
  if (!isRecord(body)) return null;

  if (body.challengeRequired === true) {
    const challenge = readChallenge(body.powChallenge);
    if (challenge) return { kind: "proof", challenge };
    return isRecord(body.captcha) ? { kind: "captcha" } : null;
  }
  if (body.twoFactorRequired === true) {
    return typeof body.challengeToken === "string" && body.challengeToken
      ? { kind: "two-factor", challengeToken: body.challengeToken }
      : null;
  }
  return isRecord(body.admin) ? { kind: "signed-in" } : null;
}

/** The route's answer, rebuilt: the browser does not take its shape on trust. */
export function readSignInAnswer(body: unknown): SignInAnswer | null {
  if (!isRecord(body)) return null;
  switch (body.step) {
    case "done":
      return { step: "done", returnTo: typeof body.returnTo === "string" ? body.returnTo : "/" };
    case "two-factor":
    case "captcha":
      return { step: body.step };
    case "proof": {
      const challenge = readChallenge(body.challenge);
      return challenge && { step: "proof", challenge };
    }
    default:
      return null;
  }
}

function readChallenge(value: unknown): ProofChallenge | null {
  if (!isRecord(value)) return null;
  const { prefix, difficulty } = value;
  return typeof prefix === "string" && prefix && typeof difficulty === "number"
    ? { prefix, difficulty }
    : null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
