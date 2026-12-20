"use client";
import * as React from "react";

import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

import type { KeyRoot } from "../query-keys";
import { useApi } from "./ApiProvider";

/**
 * The root every cache key in the panel starts from: the backend and the
 * workspace. The one place a hook gets one, so a switch moves every key
 * at once and none can be written that does not know where it is.
 */
export function useKeyRoot(): KeyRoot {
  const { adapterName } = useApi();
  const workspace = currentOf(useWorkspace().state)?.id ?? null;
  return React.useMemo(() => ({ backend: adapterName, workspace }), [adapterName, workspace]);
}
