import {
  getMedia,
  listMedia,
  listMediaFolders,
  listMediaUsages,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { Chip, Reading, RecordSource, RowSource } from "@/lib/pages/binding";

export type Asset = Answer<"getMedia">["asset"];
export type Orphan = Row<"listOrphanMedia", "assets">;
export type Folder = Row<"listMediaFolders", "folders">;
export type Usage = Row<"listMediaUsages", "usages">;

/** What is typed before a file goes for good. The same in every language. */
export const DELETE_WORD = "DELETE";

export const thisAsset: RecordSource<Asset> = {
  operation: getMedia,
  pick: ({ asset }: Answer<"getMedia">) => asset,
};

export const usagesOf = (id: string): RecordSource<Answer<"listMediaUsages">> => ({
  operation: listMediaUsages,
  params: () => ({ id }),
});

/** Every picture of the library, for a video to take its poster from. */
export const pictures: RowSource<Asset> = {
  operation: listMedia,
  query: () => ({ filters: { kind: "IMAGE" }, sort: [{ field: "createdAt", dir: "desc" }] }),
  rowId: ({ id }) => id,
  rowName: ({ originalName }) => originalName,
};

export const folders: RowSource<Folder> = {
  operation: listMediaFolders,
  rowId: ({ name }) => name,
  rowName: ({ name }) => name,
};

const KIND_TONES: Record<string, Chip["tone"]> = { IMAGE: "info", VIDEO: "progress" };
const KNOWN_KINDS = ["IMAGE", "VIDEO", "SVG", "RAW"];

export const kindOf = (kind: string, { words }: Reading): Chip => ({
  label: KNOWN_KINDS.includes(kind) ? words(`kind.${kind}`) : kind,
  tone: KIND_TONES[kind] ?? "neutral",
});

const isPicture = (kind: string) => kind === "IMAGE" || kind === "SVG";

/** The smallest picture there is of a file, or nothing where it has none. */
export const thumbOf = ({ kind, url, variants, poster }: Asset): string | null =>
  isPicture(kind)
    ? (variants.thumb?.url ?? url)
    : (poster?.variants.thumb?.url ?? poster?.url ?? null);

/** A picture's width by its height, in the reader's own digits. */
export const sizeOf = (
  { width, height }: { width?: number | null; height?: number | null },
  { locale }: Pick<Reading, "locale">,
) =>
  width && height
    ? `${formatNumber(width, { locale, useGrouping: false })}×${formatNumber(height, { locale, useGrouping: false })}`
    : null;

/** The languages a text is written in. A blank one is none. */
export const writtenIn = (text: Readonly<Record<string, string>>): string[] =>
  Object.keys(text).filter((code) => text[code]!.trim() !== "");

/**
 * Where a private file's link is opened.
 *
 * The server answers a path on its own API (`/media/private/…`), to be opened
 * without a session. A file's own `url` is that API's public address followed
 * by `/media/{id}`, so the link is put after the same address: the browser goes
 * straight to the API, as it does for every picture here, and carries no
 * credential of the operator's, which stays on the panel's server. The panel's
 * data route is not used for it: it would attach the operator's credential to
 * a request that needs none, and a new tab cannot name the workspace it acts in.
 * Only a path is taken, and only a web address comes out.
 */
export function privateLinkHref(
  path: string,
  { id, url }: Pick<Asset, "id" | "url">,
  origin: string,
): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  const at = url.indexOf(`/media/${id}`);
  const base = at >= 0 ? url.slice(0, at) : "";
  try {
    const href = new URL(`${base}${path}`, origin);
    return href.protocol === "https:" || href.protocol === "http:" ? href.href : null;
  } catch {
    return null;
  }
}
