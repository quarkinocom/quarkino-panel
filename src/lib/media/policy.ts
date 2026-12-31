/**
 * Quarkino's upload policy, read off a field's `config`.
 *
 * Unusually for this spec, the policy has a **declared shape** —
 * `/admin/upload-policies/` returns real properties rather than an open
 * object — so this is a reader rather than a convention. It is still
 * defensive: the policy arrives inside `config`, which is open, so nothing
 * guarantees it is there or intact.
 *
 * `security-review` states the rule these checks live under: enforce them
 * client-side **for feedback**, and still handle the server's rejection. A
 * client-side check is a courtesy, never a control.
 */
import { formatBytes } from "../format.ts";
import type { FieldIssue, FieldMetadata } from "../forms/types.ts";

/** The four kinds the media endpoints declare. */
export type AssetKind = "IMAGE" | "VIDEO" | "RAW" | "SVG";

export interface MediaAsset {
  id: string;
  kind: AssetKind;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
  /**
   * Proxied by the backend — *"never a raw bucket URL"*. Nothing here builds one.
   * `null` for a private file, which has no address of its own.
   */
  url: string | null;
  width?: number | null;
  height?: number | null;
  durationSec?: number | null;
  /** Named renditions: webp, thumb, card, full. Empty for videos. */
  variants?: Record<string, { url: string | null; width: number; height: number }>;
  /** What a screen reader says, by locale. Absent or empty where nobody wrote one. */
  altText?: Record<string, string>;
  /** What the virus scanner said, where the server says it. */
  scan?: { status: string };
}

/**
 * Whether the server gives this file to anybody. One that waits for the virus
 * scanner, failed its check or did not pass it still has an address, and the
 * address answers 404: no picture is made from it and nobody is handed it.
 */
export const isServed = ({ scan }: { scan?: { status: string } }): boolean =>
  scan === undefined || scan.status === "CLEAN" || scan.status === "SKIPPED";

/**
 * The address of one of a picture's sizes, exactly as the server gave it, or the
 * picture's own where it has no such size. Never built or changed here: it holds
 * the file's name and the version of the cut, and a cache keeps each for a year.
 *
 * `thumb` is for a row, `card` for a grid and `full` for a preview. An upload
 * policy decides which there are, so none may be taken for granted.
 */
export const sizeAddress = (
  { url, variants }: Pick<MediaAsset, "url" | "variants">,
  size: "thumb" | "card" | "full",
): string | null => variants?.[size]?.url ?? url;

export interface UploadPolicy {
  minFiles?: number;
  maxFiles?: number;
  minBytes?: number;
  maxBytes?: number;
  /** A per-kind ceiling that overrides `maxBytes` — a video may be allowed more. */
  kindMaxBytes?: Record<string, number>;
  allowedMimeTypes?: string[];
  allowedExtensions?: string[];
  allowedKinds?: string[];
}

const numberAt = (source: Record<string, unknown>, key: string): number | undefined => {
  const value = source[key];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
};

const stringsAt = (source: Record<string, unknown>, key: string): string[] | undefined => {
  const value = source[key];
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((entry): entry is string => typeof entry === "string");
  return list.length ? list : undefined;
};

/**
 * The policy for a field, or an empty one.
 *
 * An empty policy permits everything, which is the right default: a field
 * whose metadata carries no policy is one the server has not constrained, and
 * refusing every file because a key was missing would break a form the backend
 * considers fine.
 */
export function uploadPolicyOf(field: FieldMetadata): UploadPolicy {
  const raw = field.config?.uploadPolicy ?? field.config?.policy ?? field.config;
  if (!raw || typeof raw !== "object") return {};
  const source = raw as Record<string, unknown>;

  const kindMaxBytes: Record<string, number> = {};
  const kinds = source.kindMaxBytes;
  if (kinds && typeof kinds === "object") {
    for (const [kind, bytes] of Object.entries(kinds as Record<string, unknown>)) {
      if (typeof bytes === "number" && Number.isFinite(bytes)) kindMaxBytes[kind] = bytes;
    }
  }

  return {
    minFiles: numberAt(source, "minFiles"),
    maxFiles: numberAt(source, "maxFiles"),
    minBytes: numberAt(source, "minBytes"),
    maxBytes: numberAt(source, "maxBytes"),
    kindMaxBytes: Object.keys(kindMaxBytes).length ? kindMaxBytes : undefined,
    allowedMimeTypes: stringsAt(source, "allowedMimeTypes"),
    allowedExtensions: stringsAt(source, "allowedExtensions"),
    allowedKinds: stringsAt(source, "allowedKinds"),
  };
}

/** The kind a mime type belongs to, by the same four names the server uses. */
export function kindOf(mimeType: string): AssetKind {
  if (mimeType === "image/svg+xml") return "SVG";
  if (mimeType.startsWith("image/")) return "IMAGE";
  if (mimeType.startsWith("video/")) return "VIDEO";
  return "RAW";
}

export function extensionOf(name: string): string {
  const at = name.lastIndexOf(".");
  return at === -1 ? "" : name.slice(at + 1).toLowerCase();
}

/**
 * Whether one file may be sent, and why not.
 *
 * Checked before the request so an operator finds out in the file picker
 * rather than after a minute of uploading — which is the entire value of a
 * client-side check, since the server checks again regardless.
 *
 * `kindMaxBytes` wins over `maxBytes` when it names the kind: a policy that
 * allows 200 MB of video and 2 MB of image says so with both, and applying the
 * smaller one to everything would refuse the video it just permitted.
 */
export function checkFile(
  file: { name: string; type: string; size: number },
  policy: UploadPolicy,
  /**
   * The locale the size in the message is written in. An issue carries its
   * values already formatted, and a message never reformats a string, so the
   * digits are decided here or nowhere.
   */
  locale: string,
): FieldIssue | null {
  const kind = kindOf(file.type);

  if (policy.allowedKinds && !policy.allowedKinds.includes(kind)) {
    return { key: "file-kind", values: { kinds: policy.allowedKinds.join(", ") } };
  }
  if (policy.allowedMimeTypes && !matchesMime(file.type, policy.allowedMimeTypes)) {
    return { key: "file-type", values: { types: policy.allowedMimeTypes.join(", ") } };
  }
  if (policy.allowedExtensions) {
    const extension = extensionOf(file.name);
    const permitted = policy.allowedExtensions.map((entry) =>
      entry.replace(/^\./, "").toLowerCase(),
    );
    if (!permitted.includes(extension)) {
      return { key: "file-extension", values: { extensions: permitted.join(", ") } };
    }
  }

  const ceiling = policy.kindMaxBytes?.[kind] ?? policy.maxBytes;
  if (ceiling !== undefined && file.size > ceiling) {
    return { key: "file-too-large", values: { size: formatBytes(ceiling, { locale }) } };
  }
  if (policy.minBytes !== undefined && file.size < policy.minBytes) {
    return { key: "file-too-small", values: { size: formatBytes(policy.minBytes, { locale }) } };
  }
  return null;
}

/** Whether adding this many more would break the count. */
export function checkCount(
  current: number,
  adding: number,
  policy: UploadPolicy,
): FieldIssue | null {
  if (policy.maxFiles !== undefined && current + adding > policy.maxFiles) {
    return { key: "file-too-many", values: { max: policy.maxFiles } };
  }
  return null;
}

/** A mime pattern may be a wildcard — `image/*` is how a policy says "any image". */
function matchesMime(type: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    if (pattern === type) return true;
    if (!pattern.endsWith("/*")) return false;
    return type.startsWith(pattern.slice(0, -1));
  });
}
