/**
 * What a slug may be: lower-case Latin letters and digits, joined by single
 * hyphens. One path segment, so no slash.
 *
 * Split out of `slug-input.tsx` for the reason the other `-value` modules are:
 * what can be wrong silently is a function of strings, and a test can hold it
 * without a browser.
 */
import { toLatinDigits } from "@/lib/format";

/**
 * Text as it is typed, made into the nearest slug.
 *
 * Keeps a trailing hyphen while typing (`my-` on the way to `my-post`) and
 * drops one when `final`. Persian digits become Latin ones; letters of any
 * other script are not slug characters and are dropped, which is why the field
 * is documented as Latin.
 */
export function slugify(text: string, { final = false }: { final?: boolean } = {}): string {
  const slug = toLatinDigits(text)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "");
  return final ? slug.replace(/-+$/, "") : slug;
}

/** Whether the text is already a finished slug. The empty string is not: that is `required`'s to say. */
export function isSlug(text: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text);
}
