import { localeDirection, localeNames, locales } from "@/i18n/config";
import {
  listBulkActions,
  listLabels,
  listMedia,
  listMediaFolders,
  listMediaUsages,
  listOrphanMedia,
  runBulkAction,
  updateMediaMetadata,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import {
  formatBytes,
  formatDateTime,
  formatLanguage,
  formatNumber,
  formatPercent,
  metaLine,
} from "@/lib/format";
import { toTranslations } from "@/lib/forms/translations";
import type { FormValues } from "@/lib/forms/types";
import { isServed } from "@/lib/media/policy";
import type {
  FieldBinding,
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
  addressOf,
  checkFailed,
  DELETE_WORD,
  kindOf,
  library,
  neverChecked,
  scanOf,
  scans,
  signOf,
  sizeOf,
  thisAsset,
  pictureOf,
  writtenIn,
  type Asset,
  type Folder,
  type Orphan,
  type Usage,
} from "./media";
import { PosterDialog } from "./PosterDialog";
import { DescribedPreview, Preview } from "./Preview";
import { PrivateLinkDialog } from "./PrivateLinkDialog";
import { RescanDialog } from "./RescanDialog";
import { Texts } from "./Texts";
import { UploadDialog } from "./UploadDialog";
import { useLibrary } from "./useLibrary";

type Unused = Answer<"listOrphanMedia">;
type Changes = Body<"updateMediaMetadata">;

const list: ListBinding<Asset> = {
  kind: "list",
  operation: listMedia,
  rowId: ({ id }) => id,
  rowName: ({ originalName }) => originalName,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  counted: {
    source: library,
    value: ({ totalBytes }: Answer<"listMedia">, { locale }) =>
      totalBytes === undefined ? null : formatBytes(totalBytes, { locale }),
  },
  columns: {
    file: {
      value: (asset) => ({
        title: asset.originalName,
        image: pictureOf(asset, "thumb"),
        icon: signOf(asset.kind),
      }),
      sort: "name",
    },
    kind: {
      value: ({ kind, isPrivate }, reading) => {
        const chip = kindOf(kind, reading);
        return isPrivate
          ? { label: reading.words("kind-private", { kind: chip.label }), tone: "warning" }
          : chip;
      },
    },
    scan: { value: scanOf },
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
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        query: () => ({ filters: { ownerType: "media" } }),
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
    uploaded: { key: "uploaded", range: true },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "media" },
    acts: { "delete-selected": "delete" },
    most: 200,
    subject: "bulk-files",
    rehearses: true,
    warns: { "delete-selected": { body: "bulk-delete-body", typed: DELETE_WORD } },
  },
  // The board's tabs: each kind, the files in no folder and the pictures without
  // an alt text, each counted by the server. It keeps no saved views of files.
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
        { id: "no-alt", label: "tab.no-alt", filters: () => ({ missingAltText: "true" }) },
      ],
    },
  },
};

interface Rendition {
  name: string;
  url: string | null;
  width: number;
  height: number;
  /** Left out on one made before it could be chosen, which is WebP. */
  format?: string;
  /** The file's own: what is cut from it is served or held back with it. */
  scan?: Asset["scan"];
}

const sizes: TableBlockBinding<Rendition> = {
  kind: "table",
  operation: thisAsset.operation,
  pick: ({ asset }: Answer<"getMedia">) =>
    Object.entries(asset.variants).map(([name, one]) => ({ name, scan: asset.scan, ...one })),
  rowId: ({ name }) => name,
  rowName: ({ name }) => name,
  columns: {
    v: { value: ({ name, format }, { locale }) => metaLine([name, format], { locale }) },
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
  chips: (asset, reading) => [
    kindOf(asset.kind, reading),
    asset.isPrivate
      ? { label: reading.words("private"), tone: "warning" }
      : { label: reading.words("public"), tone: "success" },
    // Said beside the name only where it keeps the file from everybody.
    ...(isServed(asset) ? [] : [scanOf(asset, reading)!]),
  ],
  blocks: {
    "overview.preview": { kind: "custom", Component: Preview },
    "overview.file": {
      kind: "fields",
      rows: {
        address: { value: ({ url }: Asset) => url, empty: "no-address" },
        "original-name": { value: ({ originalName }: Asset) => originalName },
        "mime-type": { value: ({ mimeType }: Asset) => mimeType },
        dimensions: { value: sizeOf },
        size: { value: ({ sizeBytes }: Asset, { locale }) => formatBytes(sizeBytes, { locale }) },
        folder: { value: ({ folder }: Asset) => folder },
        "virus-scan": { value: scanOf },
        "checked-at": { value: ({ scan }: Asset) => scan?.scannedAt },
        "what-the-scanner-said": { value: ({ scan }: Asset) => scan?.detail },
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
    "overview.the-virus-scanner-refused-this-file": {
      kind: "callout",
      when: ({ scan }: Asset) => scan?.status === "INFECTED",
    },
    "overview.this-file-could-not-be-checked": { kind: "callout", when: checkFailed },
    "overview.this-file-is-being-checked": {
      kind: "callout",
      when: ({ scan }: Asset) => scan?.status === "PENDING",
    },
    "overview.some-files-open-from-their-own-record": {
      kind: "callout",
      when: ({ isPrivate }: Asset) => isPrivate,
    },
    "overview.a-new-crop-shows-at-once": {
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

/**
 * The panel's languages, and any other the file has a text in: the server refuses
 * a text in a language that was switched off since, and an operator can only
 * empty a box that is there.
 */
const languagesOf = (texts: Readonly<Record<string, string>> = {}, locale: string) => [
  ...locales.map((code) => ({ code, label: localeNames[code], dir: localeDirection[code] })),
  ...writtenIn(texts)
    .filter((code) => !locales.some((own) => own === code))
    .map((code) => ({ code, label: formatLanguage(code, { locale }) })),
];

const text = (name: (typeof TEXTS)[number], maxLength: number): FieldBinding => ({
  name,
  config: ({ locale }, asset: Asset | undefined) => ({
    multiline: name !== "title",
    maxLength,
    locales: languagesOf(asset?.[name], locale),
  }),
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
    f: { value: ({ originalName, kind }) => ({ title: originalName, icon: signOf(kind) }) },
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

/** Where the records of each kind have a page here, by the server's name for the kind. */
const PAGES: Readonly<Record<string, string>> = {
  entry: "/content/entries",
  ugc_post: "/engagement/ugc",
  case: "/engagement/cases",
  claim: "/commerce/claims",
};

export const binding: PageBinding = {
  recordName: ({ originalName }: Asset) => originalName,
  views: { list, detail, describe, orphans },
  // Only the list's answer says whether the instance checks files at all.
  useKnown: useLibrary,
  actions: {
    "focal-point": { when: ({ kind }: Asset) => kind === "IMAGE" },
    "where-is-it-used": { query: () => ({ tab: "usages" }) },
    // Of a file, or of one of its sizes: neither while the scanner holds it back.
    "copy-address": { copies: (one: Asset | Rendition) => addressOf(one) },
    "private-link": { when: ({ isPrivate }: Asset) => isPrivate },
    "open-by-a-private-link": { when: ({ isPrivate }: Asset) => isPrivate },
    "check-again": { when: (asset: Asset, known) => checkFailed(asset) && scans(known) },
    "check-again-2": { when: (asset: Asset, known) => neverChecked(asset) && scans(known) },
    "open-the-record": {
      href: ({ ownerType, ownerId }: Usage) => {
        const page = ownerType && PAGES[ownerType];
        return page && ownerId ? `${page}/${encodeURIComponent(ownerId)}` : null;
      },
    },
  },
  dialogs: {
    upload: { kind: "custom", Component: UploadDialog },
    privateLink: { kind: "custom", Component: PrivateLinkDialog },
    rescan: { kind: "custom", Component: RescanDialog },
    rescanServed: { kind: "custom", Component: RescanDialog },
    folders: { kind: "custom", Component: FoldersDialog },
    focal: { kind: "custom", Component: FocalDialog },
    poster: { kind: "custom", Component: PosterDialog },
    delete: { kind: "custom", Component: DeleteDialog },
  },
};
