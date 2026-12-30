import "server-only";

import { usingFixtures } from "../fixtures/index.ts";
import { backendConfig } from "./backend.ts";
import { isRecord } from "./sign-in.ts";

const TIMEOUT_MS = 2_000;

/** The one rule of a password the backend tells before it is typed, out of its answer. */
export function readPasswordLength(body: unknown): number | undefined {
  const policy = isRecord(body) && isRecord(body.passwordPolicy) ? body.passwordPolicy : {};
  const { minLength } = policy;
  return typeof minLength === "number" && Number.isInteger(minLength) && minLength > 0
    ? minLength
    : undefined;
}

/**
 * The least length of a password, or nothing where the backend does not say it
 * in time: the form works without, and a short password is refused with why.
 */
export async function passwordLength(): Promise<number | undefined> {
  const config = usingFixtures() ? null : backendConfig();
  if (!config) return undefined;
  try {
    const response = await fetch(new URL(config.signInConfigPath, config.baseUrl), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 60 },
    });
    return response.ok ? readPasswordLength(await response.json()) : undefined;
  } catch {
    return undefined;
  }
}
