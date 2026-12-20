"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { StatusChip, statusTones } from "@/components/ui/status-chip";
import type { StatusTone } from "@/components/ui/status-chip";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `animated` puts a button beside the chip that moves it to the next tone,
 * because the thing `animateChanges` does happens between two renders and a
 * still has only one.
 */
function Advancing({
  initial,
  size,
  long,
  t,
}: {
  initial: StatusTone;
  size: "sm" | "md";
  long: boolean;
  t: RenderArgs["t"];
}) {
  const [tone, setTone] = React.useState(initial);
  const label = t(`tone-${tone}`);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <StatusChip tone={tone} size={size} animateChanges>
        {long ? `${label} — ${label} ${label}` : label}
      </StatusChip>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          setTone(statusTones[(statusTones.indexOf(tone) + 1) % statusTones.length] ?? initial)
        }
      >
        {t("advance-status")}
      </Button>
    </div>
  );
}

export const statusChipCell: CatalogRenderer = ({ state, variant, t }) => {
  const tone = (variant.tone ?? "neutral") as StatusTone;
  const size = (variant.size ?? "sm") as "sm" | "md";
  const long = is(state, "long");
  if (variant.changes === "animated") {
    return <Advancing initial={tone} size={size} long={long} t={t} />;
  }
  const label = t(`tone-${tone}`);
  return (
    <StatusChip tone={tone} size={size}>
      {long ? `${label} — ${label} ${label}` : label}
    </StatusChip>
  );
};
