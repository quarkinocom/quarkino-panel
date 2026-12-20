"use client";

import * as React from "react";

import { ConnectionBanner } from "@/components/ui/connection-banner";
import { type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The banner speaks of a change, and a still has none, so `back` mounts
 * offline and reconnects a moment later — which is the only way to arrive at
 * that sentence.
 */
function ConnectionCell({ variant }: RenderArgs) {
  const back = variant.connection === "back";
  const [online, setOnline] = React.useState(false);
  React.useEffect(() => {
    if (!back) return;
    const timer = setTimeout(() => setOnline(true), 0);
    return () => clearTimeout(timer);
  }, [back]);
  return <ConnectionBanner online={online} onRefresh={() => {}} className="w-full" />;
}

export const connectionBannerCell: CatalogRenderer = (args) => <ConnectionCell {...args} />;
