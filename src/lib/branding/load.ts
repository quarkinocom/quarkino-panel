import "server-only";

import { fallbackBrand, type Brand } from "@/config/brand";
import { parseBranding, type RemoteBranding } from "@/lib/branding/validate";

/**
 * Where runtime branding comes from.
 *
 * **Injected, never hardcoded.** Quarkino Core serves `GET /config/`. A base that named
 * that path would be a base that knows
 * about a product, which is the one thing this repo is not allowed to be — so
 * the URL is configuration and a fork sets it.
 *
 * `BRANDING_CONFIG_URL` unset is a **supported** configuration, not a degraded
 * one. A fork that brands by editing `globals.css` and `config/brand.ts` never
 * sets it and never pays for it.
 */
const CONFIG_URL = process.env.BRANDING_CONFIG_URL;

/** How long to wait before giving up and using the fallback. */
const TIMEOUT_MS = 2_000;

export interface ResolvedBranding {
  /** Everything a consumer needs, fallback already merged in. */
  brand: Brand;
  /** Only the parts that came from configuration; empty when none did. */
  remote: RemoteBranding;
}

/**
 * Reads branding once per render of the root layout.
 *
 * This runs on the server, so the resolved values are in the first HTML the
 * browser receives — which is how AC 5 is satisfied rather than mitigated:
 * there is no flash of the fallback brand because the fallback is never
 * painted. The cost is that a config change needs a new request, not a
 * re-render, which for branding is the right trade.
 *
 * Failure is never fatal. A config endpoint that is down, slow, or answering
 * with nonsense produces the bundled brand and a panel that works.
 */
export async function loadBranding(): Promise<ResolvedBranding> {
  const remote = await fetchRemote();
  return {
    remote,
    brand: {
      ...fallbackBrand,
      name: remote.name ?? fallbackBrand.name,
      tagline: remote.tagline ?? fallbackBrand.tagline,
      titleTemplate: remote.name ? `%s | ${remote.name}` : fallbackBrand.titleTemplate,
      defaultTitle: remote.name ?? fallbackBrand.defaultTitle,
      copyrightHolder: remote.name ?? fallbackBrand.copyrightHolder,
      logo: {
        ...fallbackBrand.logo,
        mark: remote.logoUrl ?? fallbackBrand.logo.mark,
        ...(remote.faviconUrl ? { favicon: remote.faviconUrl } : {}),
      },
    },
  };
}

async function fetchRemote(): Promise<RemoteBranding> {
  if (!CONFIG_URL) return {};

  try {
    const response = await fetch(CONFIG_URL, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Branding changes rarely and every page render would otherwise pay for
      // a network round trip. A minute is short enough that a rebrand lands
      // while someone is still watching for it.
      next: { revalidate: 60 },
    });
    if (!response.ok) return {};
    return parseBranding(await response.json());
  } catch {
    // Deliberately silent to the operator and deliberately not logged with the
    // payload: `security-review` forbids logging response bodies, and a
    // branding endpoint's response is the least interesting thing to leak but
    // the easiest to forget about.
    return {};
  }
}
