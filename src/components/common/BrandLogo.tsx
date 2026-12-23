"use client";

import Image from "next/image";
import * as React from "react";

import { useBranding } from "@/components/common/BrandingProvider";
import { fallbackBrand } from "@/config/brand";

/** The Arabic script, which Persian is written in: cursive, so never letter-spaced. */
const CURSIVE = /\p{Script=Arabic}/u;

type BrandLogoProps = {
  /** Show the mark on its own, without the product name (collapsed sidebar). */
  markOnly?: boolean;
  /** Rendered size of the square mark, in pixels. */
  size?: number;
  /** Extra classes for the wordmark, e.g. to invert it on a dark panel. */
  wordmarkClassName?: string;
  /**
   * Preload the mark. On by default, because the header and the sidebar
   * paint it first. Off where it is hidden at some widths — a preload is
   * fetched whether or not the element is painted.
   */
  priority?: boolean;
  className?: string;
};

export default function BrandLogo({
  markOnly = false,
  size,
  wordmarkClassName = "text-foreground text-lg",
  className = "",
  priority = true,
}: BrandLogoProps) {
  const brand = useBranding();
  const markSize = size ?? brand.logo.markSize;
  // A mark supplied at runtime lives on a host `next/image` has not been told
  // about, and next.config cannot list a host that is only known at boot. A
  // bundled mark still goes through the optimiser.
  // A mark that will not load (missing, refused, or blocked by the host's
  // resource policy) gives way to the bundled one, never to a broken image.
  const [failed, setFailed] = React.useState<string | null>(null);
  const mark = failed === brand.logo.mark ? fallbackBrand.logo.mark : brand.logo.mark;
  const isRemote = /^https?:/.test(mark);

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {isRemote ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mark}
          alt={markOnly ? brand.name : ""}
          width={markSize}
          height={markSize}
          onError={() => setFailed(brand.logo.mark)}
          // An image in the server's HTML can fail before React listens for
          // its error, so a mark that has already failed is caught on mount.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailed(brand.logo.mark);
          }}
          loading={priority ? "eager" : "lazy"}
          className="shrink-0"
        />
      ) : (
        <Image
          src={mark}
          alt={markOnly ? brand.name : ""}
          width={markSize}
          height={markSize}
          priority={priority}
          className="shrink-0"
        />
      )}
      {!markOnly && (
        <span
          className={`font-semibold ${
            // A brand's name is the fork's, in whatever script it is written.
            // Tight tracking suits a Latin wordmark; in a cursive one it pulls
            // joined letters apart in WebKit, which letter-spaces by breaking
            // the joins. So it is applied to a name that can take it.
            CURSIVE.test(brand.name) ? "" : "tracking-tight"
          } ${wordmarkClassName}`}
        >
          {brand.name}
        </span>
      )}
    </span>
  );
}
