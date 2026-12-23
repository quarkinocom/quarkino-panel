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
