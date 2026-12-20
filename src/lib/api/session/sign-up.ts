import "server-only";
import { connection } from "next/server";

/** The two documents a sign-up asks a person to agree to. */
export interface SignUpAgreement {
  termsUrl: string;
  privacyUrl: string;
}

/**
 * The sign-up this deployment offers, or `null` where it offers none.
 *
 * Always `null`: Quarkino has no registration endpoint — its authentication
 * has no way in that it did not issue itself — so there is no form a
 * submission could reach, whatever `src/config/auth.ts` says. The function
 * stays so the sign-in and sign-up pages ask one question, and `connection()`
 * keeps that question out of the prerender.
 */
export async function signUpOffer(): Promise<SignUpAgreement | null> {
  await connection();
  return null;
}
