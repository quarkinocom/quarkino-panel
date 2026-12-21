/**
 * The rules the twelve types add beyond required, bounds and pattern.
 *
 * A `.ts` file rather than living beside each control, and that is not a
 * filing preference: Node's type stripping cannot load `.tsx` — JSX is emitted
 * code, not erased types — so a validator inside a control is a validator no
 * test can import. These are also the only place the base makes a **security**
 * claim about a value it will later render, which is exactly the kind of claim
 * that should be tested rather than reviewed.
 *
 * Only `validatePhone` takes the field, for the dialling codes it offers
 *. The registry's signature offers it to all of them, and a function
 * that ignores a parameter is clearer for not declaring it — JavaScript is
 * happy to be called with more arguments than it names.
 */
import { phoneIssue } from "@/components/ui/phone-input-value";
import { isSlug } from "@/components/ui/slug-input-value";
import { normaliseColor } from "@/lib/forms/color";
import { hasDuplicateKeys, type KeyValuePair } from "@/lib/forms/key-value";
import { isRangeReversed, type NumberRange } from "@/lib/forms/range";
import type { FieldIssue, FieldMetadata } from "@/lib/forms/types";

import { diallingCodesOf } from "./options";

/**
 * Deliberately permissive.
 *
 * The full grammar for an address is RFC 5322 and almost nothing that claims
 * to implement it does; the strict regexes in circulation reject addresses
 * that work. The only thing a client can usefully catch is a shape that
 * obviously is not one — no `@`, nothing after it, whitespace in the middle.
 * The server, which can actually deliver mail, is the authority.
 */
export function validateEmail(value: string): FieldIssue | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : { key: "invalid-email" };
}

/**
 * The schemes a stored URL is allowed to have.
 *
 * An allowlist, not a blocklist. `security-review` names `javascript:` as the
 * one to reject, and a blocklist that names it lets through `data:`,
 * `vbscript:` and `JaVaScRiPt:` with a tab in the middle — every one of which
 * has been a real stored-XSS vector. Listing what is permitted cannot be got
 * round by inventing a scheme nobody thought of.
 *
 * `mailto:` and `tel:` are here because a settings URL is often one of those,
 * and neither can execute.
 */
const SAFE_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);

/** Control characters and whitespace, which is how this check is usually defeated. */
const INVISIBLE = /[\u0000-\u0020\u007f\u00a0\u200b-\u200f\u2028\u2029\ufeff]/g;

/**
 * A URL whose scheme cannot run code.
 *
 * The parse is `new URL`, not a regular expression, because the browser's own
 * parser is what will eventually resolve this value — a regex that disagrees
 * with it is a regex that can be walked past. Invisible characters are
 * stripped first: `java\tscript:` is `javascript:` to a parser and not to a
 * pattern, and a zero-width space does the same job.
 */
export function validateUrl(value: string): FieldIssue | null {
  const cleaned = value.replace(INVISIBLE, "");
  if (!cleaned) return null;
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    // A relative path has no scheme to be unsafe, but it is also not a URL a
    // server can store as one.
    return { key: "invalid-url" };
  }
  return SAFE_SCHEMES.has(parsed.protocol) ? null : { key: "unsafe-url" };
}

/**
 * A country code alone is not a phone number, and it is what an emptied field
 * leaves behind. A code the field's options give a `pattern` is held to it
 *; any other is held to E.164's six to fifteen digits.
 */
export function validatePhone(value: string, field?: FieldMetadata): FieldIssue | null {
  if (!value) return { key: "invalid-phone" };
  const codes = field ? diallingCodesOf(field) : [];
  return phoneIssue(value, codes.length ? codes : undefined);
}

/** A hex colour, in either spelling. The control writes `#RRGGBB`; a server may have sent less. */
export function validateColor(value: string): FieldIssue | null {
  return normaliseColor(value) ? null : { key: "invalid-color" };
}

/** A finished slug: lower-case Latin letters and digits, hyphen-joined. */
export function validateSlug(value: string): FieldIssue | null {
  return isSlug(value) ? null : { key: "invalid-slug" };
}

/** Two rows under one key would silently drop one on the way to a server's map. */
export function validateKeyValue(value: readonly KeyValuePair[]): FieldIssue | null {
  return hasDuplicateKeys(value) ? { key: "duplicate-keys" } : null;
}

/** A start past the end. Either end may be open. */
export function validateRange(value: NumberRange): FieldIssue | null {
  return isRangeReversed(value) ? { key: "range-order" } : null;
}
