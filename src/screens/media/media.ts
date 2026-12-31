import {
  getMedia,
  listMedia,
  listMediaFolders,
  listMediaUsages,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import { isServed, sizeAddress } from "@/lib/media/policy";
import type { Chip, Reading, RecordSource, RowSource } from "@/lib/pages/binding";
import type { PageIconName } from "@/lib/pages/icons";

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

/**
 * What the library says of itself beside its files: how much they weigh, and
 * whether the instance checks files at all. Only the list's answer says either.
 */
export const library: RecordSource<Answer<"listMedia">> = {
  operation: listMedia,
  query: () => ({ page: "1", pageSize: "1", withSize: "true" }),
};

/** Not to be offered only where the server said that nothing is checked. */
export const scans = (known: unknown): boolean =>
  (known as Answer<"listMedia"> | undefined)?.scanningEnabled !== false;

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

const SCAN_TONES: Record<string, Chip["tone"]> = {
  CLEAN: "success",
  SKIPPED: "neutral",
  PENDING: "warning",
  INFECTED: "danger",
  FAILED: "danger",
};

/** What the virus scanner said of a file. */
export const scanChip = (status: string, { words }: Pick<Reading, "words">): Chip => ({
  label: status in SCAN_TONES ? words(`scan.${status}`) : status,
  tone: SCAN_TONES[status] ?? "neutral",
});
export const scanOf = ({ scan }: Pick<Asset, "scan">, reading: Pick<Reading, "words">) =>
  scan ? scanChip(scan.status, reading) : null;

/** The one state each of the two questions about a second check is for. */
export const checkFailed = ({ scan }: Pick<Asset, "scan">) => scan?.status === "FAILED";
export const neverChecked = ({ scan }: Pick<Asset, "scan">) => scan?.status === "SKIPPED";

/** The sign of a file nobody is shown a picture of. */
export const signOf = (kind: string): PageIconName =>
  isPicture(kind) ? "image" : kind === "VIDEO" ? "play" : "file";

/** The address a visitor opens it by, or nothing where there is none that works. */
export const addressOf = (one: Pick<Asset, "scan" | "url">): string | null =>
  isServed(one) ? one.url : null;

const isPicture = (kind: string) => kind === "IMAGE" || kind === "SVG";

/** A picture of the file at that size, or nothing where it has none. */
export const pictureOf = (asset: Asset, size: "thumb" | "card"): string | null => {
  const shown = isPicture(asset.kind) ? asset : asset.poster;
  return isServed(asset) && shown ? sizeAddress(shown, size) : null;
};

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

/** An empty tab for a file still to come, or `null` where the browser blocks it. */
export function blankTab(): Window | null {
  const tab = window.open("", "_blank");
  // `noopener` would leave nothing to point at the file, so the tab is cut off here.
  if (tab) tab.opener = null;
  return tab;
}

/**
 * Where a private file's link is opened.
 *
 * The server answers a path on its own API (`/media/private/…`), to be opened
 * without a session, so it goes after the address a browser reaches that API
 * at. The browser goes straight there, as it does for every picture here, and
 * carries no credential of the operator's, which stays on the panel's server.
 * The panel's data route is not used for it: it would attach the operator's
 * credential to a request that needs none, and a new tab cannot name the
 * workspace it acts in. Only a path is taken, and only a web address comes out.
 */
export function privateLinkHref(path: string, api: string | null, origin: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  const base = (api ?? "").replace(/\/+$/, "");
  try {
    const href = new URL(`${base}${path}`, origin);
    return href.protocol === "https:" || href.protocol === "http:" ? href.href : null;
  } catch {
    return null;
  }
}
