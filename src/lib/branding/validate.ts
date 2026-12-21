/**
 * Validation for branding that arrives at runtime.
 *
 * Everything here is an **allowlist**. Not an escaper, not a sanitiser — a
 * parser that returns the value only when it matches a shape we already know
 * is safe, and `null` otherwise. That distinction is the whole security story
 * of this file: these values end up inside a `<style>` element, and a value
 * that can contain `}` can close our declaration and open its own.
 *
 * Deliberately dependency-free and free of path aliases, so
 * `scripts/check-branding.mjs` imports *this* module rather than carrying a
 * second copy of the same rules.
 */

/** `#rgb`, `#rrggbb`, `#rrggbbaa`. Nothing else. */
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Functional notations — `rgb()`, `oklch()`, `color-mix()` — are deliberately
 * refused. They are legitimate CSS, and every one of them widens the set of
 * characters a config value may contain for a benefit a hex code already
 * covers. A backend that sends one gets the fallback colour, which is a
 * working panel rather than a broken one.
 */
export function parseColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return HEX.test(trimmed) ? trimmed.toLowerCase() : null;
}

const LENGTH = /^(\d+(?:\.\d+)?)(rem|px)$/;

/**
 * The corner roles a config may set. `chip` is not one: a capsule is a shape
 * rather than a size, and 99px is past what `parseRadius` accepts.
 */
export const RADIUS_ROLES = [
  "mark",
  "item",
  "control",
  "panel",
  "surface",
  "dialog",
  "sheet",
] as const;
export type RadiusRole = (typeof RADIUS_ROLES)[number];

/** A corner radius, bounded. A 900rem radius is not a brand, it is a mistake. */
export function parseRadius(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = LENGTH.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const max = match[2] === "rem" ? 4 : 64;
  return amount >= 0 && amount <= max ? `${amount}${match[2]}` : null;
}

// One family name: letters, digits, spaces and hyphens. No quotes, no commas,
// no semicolons, no braces — so the value cannot leave the declaration it is
// written into, whatever it contains.
const FAMILY = /^[A-Za-z0-9 -]{1,48}$/;

/**
 * A font stack, rebuilt rather than passed through.
 *
 * The input is split, each family checked against the allowlist, and the
 * output re-quoted by us. Nothing the caller wrote survives verbatim, which is
 * why a family called `x; } body { display: none } .y {` cannot do anything —
 * it fails the pattern and the whole stack is dropped.
 */
export function parseFontStack(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const families = value
    .split(",")
    .map((family) => family.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  if (families.length === 0 || families.length > 6) return null;
  if (!families.every((family) => FAMILY.test(family))) return null;
  return families.map((family) => `"${family}"`).join(", ");
}

/**
 * A logo or favicon URL.
 *
 * `security-review` is explicit that a URL field must have its scheme checked,
 * because `javascript:` in an href is still live. Same-origin absolute paths
 * and http(s) URLs are allowed; `data:` is refused too — it is not executable
 * in an `img`, but it is an arbitrary-payload channel into the page for no
 * benefit a hosted file does not already give.
 */
export function parseAssetUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // A same-origin path. `//host` is protocol-relative and goes off-origin, so
  // it is not one of these.
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;

  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// Control characters have no business in a product name, and are how a value
// smuggles a line break into something that splits on them.
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Plain text shown to a person: a product name, a tagline. */
export function parseText(value: unknown, maxLength = 120): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return CONTROL.test(trimmed) ? null : trimmed;
}

export interface RemoteBranding {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  faviconUrl?: string;
  palette?: {
    primary?: string;
    primaryHover?: string;
  };
  radius?: Partial<Record<RadiusRole, string>>;
  fontStack?: string;
}

/**
 * Validates a whole payload, field by field.
 *
 * A bad field is dropped, not fatal. A backend that sends one broken colour
 * should not cost the operator their entire brand — and certainly should not
 * cost them a panel that renders at all.
 */
export function parseBranding(raw: unknown): RemoteBranding {
  if (!raw || typeof raw !== "object") return {};
  const input = raw as Record<string, unknown>;
  const palette = (input.palette ?? {}) as Record<string, unknown>;
  const radius = (input.radius ?? {}) as Record<string, unknown>;

  const result: RemoteBranding = {};
  const name = parseText(input.name, 48);
  if (name) result.name = name;
  const tagline = parseText(input.tagline);
  if (tagline) result.tagline = tagline;
  const logoUrl = parseAssetUrl(input.logoUrl);
  if (logoUrl) result.logoUrl = logoUrl;
  const faviconUrl = parseAssetUrl(input.faviconUrl);
  if (faviconUrl) result.faviconUrl = faviconUrl;
  const fontStack = parseFontStack(input.fontStack);
  if (fontStack) result.fontStack = fontStack;

  const colors: NonNullable<RemoteBranding["palette"]> = {};
  // `primarySubtle` is deliberately not accepted. A subtle background needs a
  // different value in each theme, and a config payload that supplies one
  // cannot know the other — the light green it sends would land in the dark
  // panel too. It is derived from `primary` per theme instead; see tokens.ts.
  for (const key of ["primary", "primaryHover"] as const) {
    const parsed = parseColor(palette[key]);
    if (parsed) colors[key] = parsed;
  }
  if (Object.keys(colors).length) result.palette = colors;

  const radii: NonNullable<RemoteBranding["radius"]> = {};
  // The corner **roles**, not the old t-shirt sizes. They replaced
  // `--radius-sm/md/lg/xl/2xl/3xl` and set `--radius-*: initial`, so the three keys this loop used
  // to read had been writing custom properties no utility resolves. There is
  // no deployed contract to keep: no fork repository exists yet.
  for (const key of RADIUS_ROLES) {
    const parsed = parseRadius(radius[key]);
    if (parsed) radii[key] = parsed;
  }
  if (Object.keys(radii).length) result.radius = radii;

  return result;
}
