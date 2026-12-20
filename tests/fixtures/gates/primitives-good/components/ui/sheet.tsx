// Everything here is allowed: a package, a primitive two ways, lib and hooks.
import * as React from "react";
import { usePortalContainer } from "@/components/ui/portal-container";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { layerSurface } from "./layer-surface";

// A comment naming @/components/common/PortalRoot is prose, not an import:
// import { PortalRoot } from "@/components/common/PortalRoot";
export const lazyPart = () => import("./sheet-dismiss");
export { React, usePortalContainer, cn, useMediaQuery, layerSurface };
