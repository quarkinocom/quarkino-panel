/**
 * Asking the browser for a passkey.
 *
 * The options and the answer travel as JSON, and the browser's own
 * `parseRequestOptionsFromJSON` and `toJSON` do the converting. A browser
 * without them is not offered the button: the code beside it always works.
 */
export function supportsPasskeys(): boolean {
  return (
    typeof PublicKeyCredential !== "undefined" &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function"
  );
}

/** The signed answer, or `null` when the operator closed the prompt. */
export async function askForPasskey(
  options: unknown,
  signal?: AbortSignal,
): Promise<Record<string, unknown> | null> {
  try {
    const credential = await navigator.credentials.get({
      publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
        options as PublicKeyCredentialRequestOptionsJSON,
      ),
      signal,
    });
    if (!credential) return null;
    return { ...(credential as PublicKeyCredential).toJSON() };
  } catch (error) {
    // One name for closing the prompt, letting it time out and having no
    // passkey on this device: the browser does not say which, on purpose.
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "NotAllowedError" || name === "AbortError") return null;
    throw error;
  }
}

/** Whether this browser can make a passkey, and not only answer with one. */
export function createsPasskeys(): boolean {
  return (
    typeof PublicKeyCredential !== "undefined" &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function"
  );
}

/** The new passkey's public half, or `null` when the operator closed the prompt. */
export async function makePasskey(options: unknown): Promise<Record<string, unknown> | null> {
  try {
    const credential = await navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
        options as PublicKeyCredentialCreationOptionsJSON,
      ),
    });
    if (!credential) return null;
    return { ...(credential as PublicKeyCredential).toJSON() };
  } catch (error) {
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "NotAllowedError" || name === "AbortError") return null;
    throw error;
  }
}
