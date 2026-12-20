import "server-only";

import { usingFixtures } from "@/lib/api/fixtures";
import { FIXTURE_WORKSPACES } from "@/lib/api/fixtures/workspaces";
import type { Workspace } from "@/lib/workspace/resolve";

/**
 * The workspaces the signed-in operator can move between. **The fork's edit
 * surface for them**.
 *
 * Quarkino puts almost everything inside a container: its organizations
 * (`GET /me/organizations`). The base calls it a workspace, a word the spec
 * does not use, and knows nothing
 * else about it. This function is where a fork says what it is.
 *
 * - **Called on the server**, by the root layout, for a signed-in operator only.
 *   Fetch through the session helpers in `src/lib/api/session/`, which hold the
 *   credential the browser never sees.
 * - **An empty list is a supported answer**, and it is the base's: no workspace,
 *   no switcher, and every cache key says `null`.
 * - **One workspace draws no switcher.** A menu with one entry is furniture.
 * - **The first entry is the default** for an operator with no remembered
 *   choice, so a backend that knows a default workspace puts it first.
 *
 * The fixture backend has three, so the switcher is exercised wherever the
 * fixtures are.
 */
export async function loadWorkspaces(): Promise<readonly Workspace[]> {
  return usingFixtures() ? FIXTURE_WORKSPACES : [];
}
