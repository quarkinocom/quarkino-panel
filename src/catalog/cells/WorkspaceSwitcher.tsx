"use client";

import * as React from "react";

import { sampleLongWorkspaces, sampleWorkspaces } from "@/catalog/fixtures";
import { WorkspaceSwitcher } from "@/components/ui/workspace-switcher";
import type { Workspace } from "@/lib/workspace/resolve";
import { is, type CatalogRenderer } from "../cell-kit";

/** The switcher with a choice that sticks, as it does in the shell. */
function Switcher({ workspaces }: { workspaces: readonly Workspace[] }) {
  const [currentId, setCurrentId] = React.useState(workspaces[0]?.id ?? null);
  const current = workspaces.find((workspace) => workspace.id === currentId) ?? null;
  return <WorkspaceSwitcher workspaces={workspaces} current={current} onSelect={setCurrentId} />;
}

export const workspaceSwitcherCell: CatalogRenderer = ({ state }) => {
  // One workspace draws nothing, and that absence is the state: a menu with a
  // single entry is furniture.
  if (is(state, "empty")) return <Switcher workspaces={sampleWorkspaces.slice(0, 1)} />;
  if (is(state, "long")) {
    // Long names in both scripts, and more of them than a menu shows at once.
    return <Switcher workspaces={sampleLongWorkspaces} />;
  }
  return <Switcher workspaces={sampleWorkspaces} />;
};
