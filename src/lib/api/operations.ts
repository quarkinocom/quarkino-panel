/**
 * What the backend's contract says about one operation, in the panel's words.
 *
 * The values are generated (`generated/quarkino-operations.ts`, by
 * `npm run api:types`), so who may call an operation, whether its shape is
 * promised and how its list is paged are read from the contract rather than
 * copied into a screen, where nothing would notice them change.
 */
import type { ListEndpoint } from "./list-query.ts";

export type OperationAccess =
  /** A held permission must cover this one: see `covers`. */
  | { kind: "permission"; permission: string }
  /** The session must carry exactly this capability. */
  | { kind: "capability"; capability: string }
  /** Decided per record: offer it for what the group's own list returned. */
  | { kind: "target" }
  /** Any signed-in operator: it is their own, or already filtered for them. */
  | { kind: "session" }
  /** Before signing in. */
  | { kind: "public" };

export interface Operation {
  /** The contract's `operationId`. */
  id: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** With its `{parameters}` still in it. */
  path: string;
  /** Absent where the contract does not say how it decides. */
  access?: OperationAccess;
  /** Its shape may change in a minor release of the backend. */
  experimental?: true;
  /**
   * The whole instance's, so an operator acting for one organisation is refused.
   * `all_orgs` lets in whoever holds its permission for every organisation too;
   * `root` only whoever acts in the instance's own.
   */
  instanceOnly?: "all_orgs" | "root";
  /** How its list is asked for, where it is a paged one. */
  list?: ListEndpoint;
  /** It answers a file, not JSON. */
  file?: true;
  /** It takes a key that makes a repeated attempt the same attempt. */
  idempotent?: true;
}

/** What is held, as much of it as the decision reads. */
export interface Held {
  capabilities: readonly string[];
  permissions: readonly string[];
  /** Whether they act in the instance's own organisation. Left out where it is not known. */
  atRoot?: boolean;
}

const SCOPES = new Set(["own", "all", "all_orgs"]);

/** A grant without its scope suffix, which narrows the rows and never the right. */
function withoutScope(grant: string): string {
  const colon = grant.lastIndexOf(":");
  return colon !== -1 && SCOPES.has(grant.slice(colon + 1)) ? grant.slice(0, colon) : grant;
}

/**
 * Whether a held permission covers a wanted one, by the backend's own rule:
 * the same number of segments, each equal or `*` on either side. In what is
 * held, `*` is every type; in what is wanted, it is at least one.
 */
export function covers(held: string, wanted: string): boolean {
  const have = withoutScope(held).split(".");
  const want = wanted.split(".");
  return (
    have.length === want.length &&
    have.every((segment, i) => segment === "*" || want[i] === "*" || segment === want[i])
  );
}

const EVERY_ORGANIZATION = ":all_orgs";

/**
 * Whether an operation is refused for where the operator acts, and not for what
 * they hold. Where that is not known, the server says.
 */
export function runElsewhere({ instanceOnly, access }: Operation, held: Held | null): boolean {
  if (!instanceOnly || held?.atRoot !== false) return false;
  if (instanceOnly === "root" || access?.kind !== "permission") return true;
  return !held.permissions.some(
    (grant) => grant.endsWith(EVERY_ORGANIZATION) && covers(grant, access.permission),
  );
}

/**
 * - `yes` and `no`: draw the control, or do not.
 * - `ask-target`: the operation alone cannot say; the record can.
 */
export type Offer = "yes" | "no" | "ask-target";

/**
 * Whether the panel offers an operation. UX, like `can()`: the server decides.
 *
 * An experimental operation is not offered until it is named in
 * `experimentalOperations` (`src/config/backend.ts`), so building on a shape
 * that may change is a decision somebody wrote down. One the contract says
 * nothing about is offered: hiding it would claim a rule the backend never
 * stated.
 */
export function offerOf(
  operation: Operation,
  held: Held | null,
  accepted: readonly string[] = [],
): Offer {
  if (operation.experimental && !accepted.includes(operation.id)) return "no";
  if (runElsewhere(operation, held)) return "no";
  const access = operation.access;
  switch (access?.kind) {
    case "permission":
      return held?.permissions.some((grant) => covers(grant, access.permission)) ? "yes" : "no";
    case "capability":
      return held?.capabilities.includes(access.capability) ? "yes" : "no";
    case "target":
      return "ask-target";
    default:
      return "yes";
  }
}
