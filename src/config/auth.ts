/**
 * Whether a visitor may create their own account. **The fork's edit surface
 * for sign-up**.
 *
 * Off, in the base, and that is the owner's decision rather than a default
 * nobody chose. An operator of an admin panel is usually invited, not
 * self-registered. And Quarkino has no endpoint to register against: its
 * authentication is a password, a second factor and WebAuthn, with no way in
 * that it did not issue itself.
 *
 * Off means **absent, not inert**: `/signup` answers 404, the *Sign up* link
 * on `/signin` is not drawn, and the navigation has no entry for it. That is
 * the rule `auth-chrome.tsx` records for the provider buttons, and
 * `e2e/app-routes.ts` reads this file so the route sweeps agree with it.
 *
 * On is an object rather than `true`, because a sign-up form asks a person to
 * agree to two documents and they must be able to read them before they do.
 * The type makes it impossible to switch registration on without saying where
 * those two documents are. Each is a URL the fork serves or links to, and both
 * open in a new tab so a half-filled form is not lost to reading them.
 *
 * On is also a claim about the backend. The page is present only where the
 * backend has a registration endpoint, and Quarkino has none
 * (`signUpOffer` in `src/lib/api/session/sign-up.ts`), so a fork that switches
 * this on gets the same 404 as one that left it off, rather than a form
 * nothing can answer.
 */
export interface AuthConfig {
  selfRegistration:
    | false
    | {
        /** The terms a person agrees to by creating an account. */
        termsUrl: string;
        /** The privacy policy a person agrees to beside them. */
        privacyUrl: string;
      };
}

export const authConfig: AuthConfig = {
  selfRegistration: false,
};
