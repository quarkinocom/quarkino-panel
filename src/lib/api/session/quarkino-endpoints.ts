import type { BackendConfig } from "./backend.ts";

/**
 * Where Quarkino's session endpoints are, and what it calls its cookies.
 *
 * Apart from `backend.ts`, which is `server-only` because it reads the
 * environment: these are names out of a public contract, and the contract test
 * holds each one against it.
 */
export const QUARKINO_ENDPOINTS: Omit<BackendConfig, "baseUrl"> = {
  name: "quarkino",
  loginPath: "/admin/auth/login",
  twoFactorPath: "/auth/2fa",
  passkeyOptionsPath: "/auth/2fa/webauthn/options",
  refreshPath: "/auth/refresh",
  logoutPath: "/admin/auth/logout",
  passwordResetPath: "/admin/auth/password-reset",
  passwordResetCompletePath: "/admin/auth/password-reset/complete",
  stepUpPath: "/me/security/step-up",
  stepUpPasskeyOptionsPath: "/me/security/step-up/options",
  mePath: "/admin/auth/me",
  accessPath: "/admin/me",
  workspacesPath: "/me/organizations",
  workspaceHeader: "x-organization",
  configPath: "/config/",
  signInConfigPath: "/auth/config",
  cookieNames: { access: "access_token", refresh: "refresh_token", stepUp: "step_up" },
};
