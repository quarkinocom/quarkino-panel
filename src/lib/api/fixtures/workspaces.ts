import type { Workspace } from "@/lib/workspace/resolve";

/**
 * Three workspaces for the fixture backend, so the switcher, the URL
 * and the cache keys have something to move between in development and in the
 * browser suites. Colourless names, on `records.ts`' terms: this file must drop
 * into any fork unchanged, and no product's container is called *North*.
 */
export const FIXTURE_WORKSPACES: readonly Workspace[] = [
  { id: "ws-north", name: "North" },
  { id: "ws-south", name: "South" },
  { id: "ws-east", name: "East" },
];
