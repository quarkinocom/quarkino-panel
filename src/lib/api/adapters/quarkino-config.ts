/**
 * Quarkino's `GET /config/`, as the payload `parseBranding` reads.
 *
 * A translation and no validation: every value still goes through
 * `parseBranding`'s allowlists, so nothing here has to be trusted.
 *
 * Left out on purpose:
 *
 * - `fontFamily` names a web font the storefront loads. The panel ships its own
 *   faces and does not load that one, so the name would only take Persian text
 *   off the face that has its glyphs.
 * - `defaultLocale` and `textDirection` are the storefront's. The panel's
 *   language is the operator's.
 * - `secondaryColor` has no role in the panel.
 */
import { isRecord } from "../app-error.ts";

/**
 * What an instance answers before anybody has chosen a colour. Read as "not
 * set": taking it would paint every new panel in the storefront's placeholder.
 */
const UNSET_PRIMARY = "#0f172a";

export function quarkinoBranding(body: unknown): unknown {
  const branding = isRecord(body) && isRecord(body.branding) ? body.branding : null;
  // Not Quarkino's shape: an endpoint that already speaks the panel's.
  if (!branding) return body;
  const primary = branding.primaryColor;
  const chosen = typeof primary === "string" && primary.trim().toLowerCase() !== UNSET_PRIMARY;
  return {
    name: branding.siteTitle,
    logoUrl: branding.logo,
    faviconUrl: branding.favicon,
    palette: chosen ? { primary } : {},
  };
}
