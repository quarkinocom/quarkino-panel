import "server-only";

import { QUARKINO_ENDPOINTS } from "./quarkino-endpoints.ts";

/**
 * Which backend this fork talks to, and where its auth endpoints are.
 *
 * `server-only`: this module names a base URL and reads tokens, and both belong
 * on our server. The import is the guard — a component that pulls this in gets
 * a build error rather than a runtime surprise.
 *
 * The base never hardcodes a backend. A fork sets `API_BACKEND` and
 * `API_BASE_URL`, the same way `BRANDING_CONFIG_URL` works: unset is a
 * supported configuration, not a degraded one, and the panel says so plainly
 * rather than pretending a backend is down.
 */
export type BackendName = "quarkino";

export interface BackendConfig {
  name: BackendName;
  baseUrl: string;
  /** Where a password sign-in goes. */
  loginPath: string;
  /** Where the second factor of a sign-in goes. */
  twoFactorPath: string;
  /** Where a passkey is asked for, in place of the code. */
  passkeyOptionsPath: string;
  /** Where a session is rotated. */
  refreshPath: string;
  /** Where a session is ended. */
  logoutPath: string;
  /** Where a link to set a new password is asked for. */
  passwordResetPath: string;
  /** Where that link is spent. */
  passwordResetCompletePath: string;
  /** Where an operator proves again that it is them. */
  stepUpPath: string;
  /** Where a passkey is asked for, in place of the code, to prove it again. */
  stepUpPasskeyOptionsPath: string;
  /**
   * Identity plus capabilities.
   *
   * `/admin/auth/me` rather than `/admin/me`: it is the one identity route that
   * answers an operator who still has to replace their first password, and it
   * says so. It does not name the acting organisation; `accessPath` does.
   */
  mePath: string;
  /** What the operator may do in the workspace the call names, and which that is. */
  accessPath: string;
  /** The workspaces the operator can act in. */
  workspacesPath: string;
  /** The request header that names the workspace a call acts in. */
  workspaceHeader: string;
  /** The public configuration, where the branding is. */
  configPath: string;
  /** What signing in here takes, a password's least length among it. Public too. */
  signInConfigPath: string;
  /**
   * What the backend calls its cookies, from its own spec.
   *
   * The backend sets its own HttpOnly cookies; the panel never forwards them to
   * the browser. Quarkino declares `cookieAuth` as `in: cookie, name:
   * access_token`, and its refresh endpoint *"issues a fresh access + refresh
   * token pair from the `refresh_token` cookie"*. The panel reads these two out
   * of the backend's `Set-Cookie` and replays them on its own server-side
   * calls; the browser never holds the backend's cookies at all.
   *
   * `stepUp` is the short-lived proof of a recent re-authentication, set by a
   * sign-in and by `stepUpPath`.
   */
  cookieNames: { access: string; refresh: string; stepUp: string };
  /**
   * How many proxies of ours stand between the browser and this server, each
   * adding the address it saw to `X-Forwarded-For`. Unset or zero: none is
   * believed, and the backend is told nothing about where an operator is.
   */
  trustedProxies?: number;
}

/** `TRUSTED_PROXY_HOPS`. Anything but a small whole number is none. */
export function trustedProxiesOf(value: string | undefined): number {
  return value && /^[1-9]$/.test(value.trim()) ? Number(value) : 0;
}

const BACKENDS: Record<BackendName, Omit<BackendConfig, "baseUrl">> = {
  quarkino: QUARKINO_ENDPOINTS,
};

/** Null when the fork has not configured one. A supported state. */
export function backendConfig(): BackendConfig | null {
  const name = process.env.API_BACKEND as BackendName | undefined;
  const baseUrl = process.env.API_BASE_URL;
  if (!name || !baseUrl || !(name in BACKENDS)) return null;
  const trustedProxies = trustedProxiesOf(process.env.TRUSTED_PROXY_HOPS);
  return { ...BACKENDS[name], baseUrl, trustedProxies };
}

/** The backend as a browser reaches it, which need not be where this server calls it. */
export const publicBackendAddress = (): string | null =>
  backendConfig() && (process.env.API_PUBLIC_URL || process.env.API_BASE_URL || null);
