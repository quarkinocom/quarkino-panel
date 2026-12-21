/**
 * What this session is allowed to do, as far as the panel is concerned.
 *
 * `security-review` states the boundary this file lives on, and it is the one
 * most worth repeating:
 *
 * > **Client-side RBAC is UX. Server-side RBAC is security.**
 *
 * So everything here hides doors an operator cannot open. None of it *is* an
 * access decision — the backend enforces capabilities itself, and the
 * panel's job is to not contradict them rather than to be them. A screen that
 * treats `can()` as permission has misread this file.
 *
 * The corollary is the part that gets broken in practice: **a capability comes
 * from the server's own answer, never from a role name parsed out of a JWT in
 * the browser.** Which is doubly true here, because the browser does
 * not have the JWT at all.
 */

export interface Session {
  /** Stable id of the signed-in operator. */
  id: string;
  email: string;
  displayName: string;
  /** Whatever the server said this session may do. Order is not meaningful. */
  capabilities: readonly string[];
  /**
   * The operator proves themselves with a code rather than a password. Only a
   * first guess at what to ask for: the backend has the last word.
   */
  twoFactor: boolean;
  /** Nothing but replacing the password is allowed until it is replaced. */
  passwordChangeRequired: boolean;
  /** The backend that answered. */
  backend: string;
}

/**
 * Reads a session out of whatever an identity endpoint returned.
 *
 * Defensive because an identity can arrive in more than one shape: Quarkino's
 * `GET /admin/auth/me` nests it under `admin`, `GET /admin/me` answers flat,
 * and a login body need not match either.
 *
 * Same posture as the error normaliser: read the shapes a server plausibly
 * sends, rebuild every value, and never pass anything through unread.
 */
export function readSession(body: unknown, backend: string): Session | null {
  const root = asRecord(body);
  if (!root) return null;

  // Wrappers to unwrap, because the identity arrives from more than one
  // endpoint: Quarkino's `/admin/me` answers flat, and a body may instead nest
  // the record under `data`, `user` or `admin`. Unwrapping in this order finds
  // it in each without the caller having to say which endpoint it came from.
  const outer = asRecord(root.data) ?? root;
  const record = asRecord(outer.user) ?? asRecord(outer.admin) ?? outer;

  const id = asString(record.id);
  if (!id) return null;

  return {
    id,
    email: asString(record.email) ?? "",
    displayName: displayNameOf(record) || (asString(record.email) ?? ""),
    capabilities: readCapabilities(record),
    twoFactor: asRecord(record.twoFactor)?.enabled === true,
    passwordChangeRequired: record.passwordChangeRequired === true,
    backend,
  };
}

/**
 * A `Session` this panel's own `/api/auth/me` sent, rebuilt field by field.
 *
 * Not `readSession`, which reads a *backend's* identity shapes and would
 * rename `displayName` out of existence. This reads ours, and still takes
 * nothing on trust: a value of the wrong type is a session that is not there
 *.
 */
export function restoreSession(value: unknown): Session | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = asString(record.id);
  const backend = asString(record.backend);
  if (!id || !backend) return null;
  const capabilities = Array.isArray(record.capabilities)
    ? record.capabilities.filter((entry): entry is string => typeof entry === "string")
    : [];
  return {
    id,
    email: asString(record.email) ?? "",
    displayName: asString(record.displayName) ?? asString(record.email) ?? "",
    capabilities: Object.freeze([...new Set(capabilities)]),
    twoFactor: record.twoFactor === true,
    passwordChangeRequired: record.passwordChangeRequired === true,
    backend,
  };
}

/**
 * Capabilities, from any of the shapes an identity endpoint might use.
 *
 * Deduplicated and frozen. A duplicate is harmless but makes a `can()` result
 * look like it came from somewhere it did not, and a mutable array on a session
 * object is an invitation for a component to "fix" its own permissions.
 */
function readCapabilities(record: Record<string, unknown>): readonly string[] {
  const found = new Set<string>();

  for (const key of ["capabilities", "permissions", "scopes"]) {
    const value = record[key];
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (typeof entry === "string" && entry.trim() !== "") found.add(entry);
      }
    }
  }

  return Object.freeze([...found]);
}

function displayNameOf(record: Record<string, unknown>): string {
  const full = asString(record.fullName) ?? asString(record.name);
  if (full) return full;
  const first = asString(record.firstName) ?? "";
  const last = asString(record.lastName) ?? "";
  return `${first} ${last}`.trim();
}

/**
 * Does this session carry a capability.
 *
 * A plain membership test. There is deliberately no wildcard matching and no
 * implication between capabilities — `orders.*` implying `orders.refund` is the
 * kind of rule that must live where it is enforced, and a second implementation
 * of it in the browser is a second implementation that can disagree.
 */
export function can(session: Session | null, capability: string): boolean {
  return Boolean(session?.capabilities.includes(capability));
}

/** Every one of them. For a screen that needs several to be useful at all. */
export function canAll(session: Session | null, capabilities: readonly string[]): boolean {
  return capabilities.every((capability) => can(session, capability));
}

/** Any one of them. For a menu entry that several capabilities can open. */
export function canAny(session: Session | null, capabilities: readonly string[]): boolean {
  return capabilities.some((capability) => can(session, capability));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}
