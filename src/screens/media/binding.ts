import {
  listMedia,
  listMediaFolders,
  listMediaUsages,
  listOrphanMedia,
  updateMediaMetadata,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatBytes, formatDateTime, formatNumber, formatPercent, metaLine } from "@/lib/format";
import { toTranslations } from "@/lib/forms/translations";
import type { FormValues } from "@/lib/forms/types";
import type {
  FormBinding,
  ListBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { DeleteDialog } from "./DeleteDialog";
import { FocalDialog } from "./FocalDialog";
import { FoldersDialog } from "./FoldersDialog";
import {
  kindOf,
  sizeOf,
  thisAsset,
  thumbOf,
  writtenIn,
  type Asset,
  type Folder,
  type Orphan,
  type Usage,
} from "./media";
import { PosterDialog } from "./PosterDialog";
import { DescribedPreview, Preview } from "./Preview";
import { Texts } from "./Texts";
import { UploadDialog } from "./UploadDialog";

type Unused = Answer<"listOrphanMedia">;
type Changes = Body<"updateMediaMetadata">;

const list: ListBinding<Asset> = {
  kind: "list",
  operation: listMedia,
  rowId: ({ id }) => id,
  rowName: ({ originalName }) => originalName,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    file: {
      value: (asset) => ({ title: asset.originalName, image: thumbOf(asset) }),
      sort: "name",
    },
    kind: { value: ({ kind }, reading) => kindOf(kind, reading) },
    folder: { value: ({ folder }) => folder },
    alt: {
      value: ({ kind, altText }, { words }) => {
        const languages = writtenIn(altText);
        if (languages.length > 0) return { label: languages.join(" · "), tone: "success" };
        // Only a picture is worse off without one.
        return kind === "IMAGE" ? { label: words("no-alt"), tone: "danger" } : null;
      },
    },
    dims: { value: sizeOf },
    size: {
      value: ({ sizeBytes }, { locale }) => formatBytes(sizeBytes, { locale }),
      sort: "size",
    },
    created: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    kind: {
      key: "kind",
      options: ({ words }) =>
        ["IMAGE", "VIDEO", "SVG", "RAW"].map((value) => ({ value, label: words(`kind.${value}`) })),
    },
    folder: {
      key: "folder",
      // The server takes a folder or the files in none, never both.
      excludes: ["unfiled"],
      choices: {
        operation: listMediaFolders,
        choice: ({ name }: Folder) => ({ value: name, label: name }),
      },
    },
    "format-family": {
      key: "mimeFamily",
      options: ({ words }) =>
        ["image", "video", "audio", "application", "text", "font"].map((value) => ({
          value,
          label: words(`family.${value}`),
        })),
    },
    uploaded: { key: "uploaded", range: true },
  },
  // The board's tabs: each kind, and the files in no folder, each counted by
  // the server. It keeps no saved views of files, and has no filter for a
  // missing alt text, so the board's last tab is not among them.
  savedViews: {
    resource: "media",
    presets: {
      operation: listMedia,
      items: [
        ...["IMAGE", "VIDEO", "SVG", "RAW"].map((kind) => ({
          id: kind.toLowerCase(),
          label: `tab.${kind}`,
          filters: () => ({ kind }),
        })),
        { id: "unfiled", label: "tab.unfiled", filters: () => ({ unfiled: "true" }) },
      ],
    },
  },
};

interface Rendition {
  name: string;
  url: string | null;
  width: number;
  height: number;
}

const sizes: TableBlockBinding<Rendition> = {
  kind: "table",
  operation: thisAsset.operation,
  pick: ({ asset }: Answer<"getMedia">) =>
    Object.entries(asset.variants).map(([name, one]) => ({ name, ...one })),
  rowId: ({ name }) => name,
  rowName: ({ name }) => name,
  columns: {
    v: { value: ({ name }) => name },
    d: { value: sizeOf },
    u: { value: ({ url }) => url },
  },
  empty: "no-sizes",
};

const usages: TableBlockBinding<Usage> = {
  kind: "table",
  operation: listMediaUsages,
  pick: ({ usages: found }: Answer<"listMediaUsages">) => found ?? [],
  rowId: ({ ownerType, ownerId, group, sortOrder }) =>
    [ownerType, ownerId, group, sortOrder].join("/"),
  rowName: ({ ownerId }) => ownerId ?? "",
  columns: {
    t: { value: ({ ownerType }) => ownerType && { label: ownerType, tone: "info" } },
    id: { value: ({ ownerId }) => ownerId },
    g: { value: ({ group }) => group },
    o: { value: ({ sortOrder }) => sortOrder },
  },
  empty: "no-usages",
};

const detail: RecordBinding<Asset> = {
  kind: "record",
  source: thisAsset,
  title: ({ originalName }) => originalName,
  subtitle: ({ mimeType, sizeBytes, durationSec, ...asset }, { locale, words }) =>
    metaLine(
      [
        mimeType,
        sizeOf(asset, { locale }),
        durationSec ? words("seconds", { count: durationSec }) : null,
        formatBytes(sizeBytes, { locale }),
      ],
      { locale },
    ),
  chips: ({ kind }, reading) => [kindOf(kind, reading)],
  blocks: {
    "overview.preview": { kind: "custom", Component: Preview },
    "overview.file": {
      kind: "fields",
      rows: {
        address: { value: ({ url }: Asset) => url },
        "original-name": { value: ({ originalName }: Asset) => originalName },
        "mime-type": { value: ({ mimeType }: Asset) => mimeType },
        dimensions: { value: sizeOf },
        size: { value: ({ sizeBytes }: Asset, { locale }) => formatBytes(sizeBytes, { locale }) },
        folder: { value: ({ folder }: Asset) => folder },
        "focal-point": {
          value: ({ focalPoint }: Asset, { locale, words }) =>
            focalPoint &&
            words("focal-at", {
              x: formatPercent(focalPoint.x, { locale }),
              y: formatPercent(focalPoint.y, { locale }),
            }),
        },
        uploaded: {
          value: ({ createdAt }: Asset, { locale }) => formatDateTime(createdAt, { locale }),
        },
      },
    },
    "overview.texts-per-language": { kind: "custom", Component: Texts },
    "overview.old-crop-still-showing": {
      kind: "callout",
      when: ({ focalPoint }: Asset) => Boolean(focalPoint),
    },
    "sizes.sizes-cut-by-the-upload-policy": sizes,
    "usages.records-this-file-is-attached-to": usages,
  },
};

const TEXTS = ["altText", "title", "caption"] as const;

/** An emptied box takes that language away: the map is replaced whole. */
const written = (value: unknown) =>
  Object.fromEntries(
    Object.entries(toTranslations(value)).filter(([, text]) => text.trim() !== ""),
  );

/**
 * Only the texts that were changed. A map that is not sent is left alone, so
 * two people on two different texts do not undo each other.
 */
function changed(values: FormValues, asset: Asset): Changes {
  const changes: Changes = { folder: String(values.folder ?? "").trim() || null };
  for (const key of TEXTS) {
    const next = written(values[key]);
    const before = written(asset[key]);
    const codes = new Set([...Object.keys(next), ...Object.keys(before)]);
    if ([...codes].some((code) => next[code] !== before[code])) changes[key] = next;
  }
  return changes;
}

const text = (name: (typeof TEXTS)[number], maxLength: number) => ({
  name,
  config: () => ({ multiline: name !== "title", maxLength }),
});

const describe: FormBinding<Asset> = {
  kind: "form",
  fields: {
    altText: text("altText", 500),
    title: text("title", 200),
    caption: text("caption", 1000),
    folder: { name: "folder", rules: { maxLength: 120 } },
  },
  edit: {
    source: thisAsset,
    operation: updateMediaMetadata,
    name: ({ originalName }) => originalName,
    initial: ({ altText, title, caption, folder }) => ({
      altText,
      title,
      caption,
      folder: folder ?? "",
    }),
    request: (values, _page, asset) => ({ body: changed(values, asset) }),
  },
  blocks: { media: { kind: "custom", Component: DescribedPreview } },
};

const files: TableBlockBinding<Orphan> = {
  kind: "table",
  operation: listOrphanMedia,
  rowId: ({ id }) => id,
  rowName: ({ originalName }) => originalName,
  rowParams: ({ id }) => ({ id }),
  columns: {
    f: { value: ({ originalName }) => ({ title: originalName }) },
    k: { value: ({ kind }, reading) => kindOf(kind, reading) },
    s: { value: ({ sizeBytes }, { locale }) => formatBytes(sizeBytes, { locale }) },
    a: { value: ({ ageDays }, { words }) => words("days", { count: ageDays }) },
  },
  empty: "no-orphans",
};

const orphans: RecordBinding<Unused> = {
  kind: "record",
  source: { operation: listOrphanMedia },
  blocks: {
    "all.stats": {
      kind: "stats",
      items: {
        files: { value: ({ total }: Unused, { locale }) => formatNumber(total, { locale }) },
        "total-size": {
          value: ({ totalBytes }: Unused, { locale }) => formatBytes(totalBytes, { locale }),
        },
        "image-video-file": {
          value: ({ byKind }: Unused, { locale }) =>
            [
              byKind.IMAGE ?? 0,
              byKind.VIDEO ?? 0,
              // Everything that is neither: a drawing is a file here, as in the design.
              Object.entries(byKind)
                .filter(([kind]) => kind !== "IMAGE" && kind !== "VIDEO")
                .reduce((sum, [, count]) => sum + count, 0),
            ]
              .map((count) => formatNumber(count, { locale }))
              .join(" / "),
        },
        grace: { value: ({ graceDays }: Unused, { words }) => words("days", { count: graceDays }) },
      },
    },
    "all.the-text-search-was-not-complete": {
      kind: "callout",
      when: ({ contentScanComplete }: Unused) => !contentScanComplete,
    },
    "all.files": files,
  },
};

export const binding: PageBinding = {
  recordName: ({ originalName }: Asset) => originalName,
  views: { list, detail, describe, orphans },
  actions: {
    "focal-point": { when: ({ kind }: Asset) => kind === "IMAGE" },
    "where-is-it-used": { query: () => ({ tab: "usages" }) },
  },
  dialogs: {
    upload: { kind: "custom", Component: UploadDialog },
    folders: { kind: "custom", Component: FoldersDialog },
    focal: { kind: "custom", Component: FocalDialog },
    poster: { kind: "custom", Component: PosterDialog },
    delete: { kind: "custom", Component: DeleteDialog },
  },
};
