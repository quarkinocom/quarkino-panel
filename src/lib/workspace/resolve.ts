/**
 * Which workspace the operator is inside.
 *
 * Both products put almost everything inside a container the operator moves
 * between, and neither calls it this: one says *project*, the other
 * *organization*. **Workspace** appears in neither spec, which is why the base
 * uses it; a fork's own word goes in its `messages/*.json`.
 *
 * Pure, so every case of the decision is a test rather than a render: none, one,
 * several, and a link naming one the operator is not in.
 */
export interface Workspace {
  /** What the backend is sent to name it, and what cache keys carry. */
  id: string;
  /** What the operator calls it. Data, from the backend — never a message key. */
  name: string;
}

export type WorkspaceState =
  /** Nothing to be inside. The base, and any fork whose backend has no such thing. */
  | { kind: "none" }
  /** Exactly one: nothing to switch between, so no switcher. */
  | { kind: "one"; current: Workspace }
  | { kind: "many"; current: Workspace }
  /**
   * The address names a workspace this operator is not in — an invitation
   * revoked while the tab was open, or a link from somebody else. Not quietly
   * replaced by another one: acting in the wrong workspace is the failure.
   */
  | { kind: "not-a-member"; requested: string }
  /**
   * The list could not be read — an access token that expired between two
   * pages, most often. **Not `none`**: a request that named no workspace would
   * be answered from the backend's default one, under an address naming
   * another. So the name is kept, unproven, and the backend judges it.
   */
  | { kind: "unknown"; wanted: string | null };

/** The workspace the operator is in, if any. */
export function currentOf(state: WorkspaceState): Workspace | null {
  return state.kind === "one" || state.kind === "many" ? state.current : null;
}

/**
 * The workspace every request is made in, and every cache key starts with.
 *
 * One answer for both, so an answer from one workspace can never be stored
 * under another. A workspace the operator is not in is still named: the backend
 * refuses it, where leaving it out would quietly act in the default one.
 */
export function actingWorkspace(state: WorkspaceState): string | null {
  switch (state.kind) {
    case "none":
      return null;
    case "one":
    case "many":
      return state.current.id;
    case "not-a-member":
      return state.requested;
    case "unknown":
      return state.wanted;
  }
}

/**
 * The address wins, then the last choice this browser made, then the first.
 *
 * `requested` is `?workspace=` and `remembered` is the cookie. A remembered
 * workspace the operator has since left is simply passed over — it is this
 * browser's habit, not a link somebody sent — but a requested one is a claim
 * about where the operator meant to be, and is answered as such.
 *
 * `null` for the list is a list nobody could read, and an empty one is an
 * operator with no workspaces.
 */
export function resolveWorkspace(
  workspaces: readonly Workspace[] | null,
  requested: string | null,
  remembered: string | null,
): WorkspaceState {
  if (workspaces === null) return { kind: "unknown", wanted: requested || remembered || null };
  if (workspaces.length === 0) return { kind: "none" };
  const find = (id: string | null) =>
    id === null ? undefined : workspaces.find((workspace) => workspace.id === id);

  let current: Workspace | undefined;
  if (requested !== null && requested !== "") {
    current = find(requested);
    if (!current) return { kind: "not-a-member", requested };
  } else {
    current = find(remembered) ?? workspaces[0];
  }
  return { kind: workspaces.length === 1 ? "one" : "many", current: current! };
}

/** The search parameter that carries it, so a link names the workspace it was sent from. */
export const WORKSPACE_PARAM = "workspace";

/** The cookie that remembers it, readable by the server that renders the page. */
export const WORKSPACE_COOKIE = "workspace";
