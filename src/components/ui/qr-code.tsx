import * as React from "react";

import { cn } from "@/lib/cn";
import { encodeQr } from "@/lib/qr";

/** Modules of light ground around the code: the quiet zone a scanner needs to find it. */
const QUIET = 4;

export interface QrCodeProps extends Omit<
  React.ComponentPropsWithoutRef<"svg">,
  "children" | "role"
> {
  /** What a phone reads: a link, an authenticator's setup address. At most 213 bytes. */
  value: string;
  /**
   * What the picture is, for someone who cannot see it, already translated.
   * Never the value itself: it may be a secret, and the text beside the code
   * is where it is read and copied.
   */
  label: string;
  /** Drawn instead when the value is too long for a code a phone can read. */
  fallback?: React.ReactNode;
}

/** The dark modules as one path, a run of a row at a time. */
function pathOf(grid: readonly boolean[][]): string {
  const parts: string[] = [];
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let run = 1;
      while (row[x + run]) run++;
      parts.push(`M${x + QUIET} ${y + QUIET}h${run}v1h-${run}z`);
      x += run - 1;
    }
  });
  return parts.join("");
}

/**
 * A QR code for a phone to scan, drawn here from the value.
 *
 * Dark on light in both themes and never mirrored: a reversed or inverted code
 * is one many phones will not read, so it keeps its own ground in a dark
 * theme. It is a picture with a name; whatever it carries goes beside it as
 * text too, for the person who cannot scan.
 */
export function QrCode({ value, label, fallback = null, className, ...props }: QrCodeProps) {
  // No hook: a server component can draw one as well, and encoding is a few milliseconds.
  const grid = encodeQr(value);
  if (!grid) return <>{fallback}</>;
  const extent = grid.length + QUIET * 2;
  return (
    <svg
      {...props}
      role="img"
      aria-label={label}
      viewBox={`0 0 ${extent} ${extent}`}
      shapeRendering="crispEdges"
      className={cn("rounded-control size-48 shrink-0 bg-white text-black", className)}
    >
      <path d={pathOf(grid)} fill="currentColor" />
    </svg>
  );
}
