import type { MetadataRoute } from "next";

import { BASE_PRIMARY, CHROME_COLORS } from "@/lib/branding/chrome";
import { loadBranding } from "@/lib/branding/load";

/**
 * The web manifest, from the same branding the root layout resolves.
 *
 * **Per request, never at build time.** A generated manifest is cached by
 * default, which would bake in whatever branding existed when `next build`
 * ran — and `BRANDING_CONFIG_URL` is set where a fork is *deployed*, so every
 * fork would have installed under the base's name. `loadBranding` already
 * revalidates its own fetch every minute, so this costs a cached read.
 *
 * `theme_color` is the brand's primary, which a platform uses for the task
 * switcher and the splash screen; the page's own `theme-color` is the header's
 * surface instead — see `src/lib/branding/chrome.ts` for why the two differ.
 */
export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { brand, remote } = await loadBranding();
  return {
    name: brand.defaultTitle,
    short_name: brand.name,
    description: brand.description,
    start_url: "/",
    display: "standalone",
    background_color: CHROME_COLORS.light,
    theme_color: remote.palette?.primary ?? BASE_PRIMARY,
    icons: [
      { src: "/icon.png", sizes: "256x256", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      ...(brand.logo.favicon ? [{ src: brand.logo.favicon, sizes: "any" }] : []),
    ],
  };
}
