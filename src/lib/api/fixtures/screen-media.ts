import {
  deleteMedia,
  getMedia,
  listMedia,
  listMediaFolders,
  listMediaUsages,
  listOrphanMedia,
  mintMediaPrivateLink,
  setMediaFocalPoint,
  setMediaPoster,
  updateMediaMetadata,
  uploadEditorMedia,
  uploadMedia,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Asset = Answer<"getMedia">["asset"];
type Usage = Row<"listMediaUsages", "usages">;

const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;

/** A picture the panel serves itself: nothing here has a backend to ask for one. */
const PICTURE = "/images/cards/card-01.png";

const asset = (id: string, originalName: string, more: Partial<Asset>): Asset => ({
  id,
  kind: "IMAGE",
  mimeType: "image/jpeg",
  sizeBytes: 480 * KILOBYTE,
  originalName,
  altText: {},
  title: {},
  caption: {},
  folder: null,
  focalPoint: null,
  width: 1920,
  height: 1080,
  durationSec: null,
  isPrivate: false,
  url: PICTURE,
  variants: {
    card: { url: PICTURE, width: 600, height: 400 },
    thumb: { url: PICTURE, width: 200, height: 200 },
  },
  poster: null,
  createdAt: "2026-06-10T09:00:00.000Z",
  ...more,
});

const file = { width: null, height: null, variants: {} };

const ASSETS: Asset[] = [
  asset("med_1", "banner-home.jpg", {
    folder: "Banners",
    altText: { en: "A shop window in autumn", fa: "ویترین فروشگاه در پاییز" },
    title: { en: "Autumn window" },
    focalPoint: { x: 0.62, y: 0.35 },
    createdAt: "2026-07-01T09:00:00.000Z",
  }),
  asset("med_2", "intro.mp4", {
    ...file,
    kind: "VIDEO",
    mimeType: "video/mp4",
    sizeBytes: 48 * MEGABYTE,
    width: 1280,
    height: 720,
    durationSec: 102,
    folder: "Videos",
    altText: { fa: "معرفی فروشگاه" },
    url: "/media/med_2",
    createdAt: "2026-06-28T09:00:00.000Z",
  }),
  asset("med_3", "product-01.png", { mimeType: "image/png", width: 1200, height: 1200 }),
  asset("med_4", "price-list.pdf", {
    ...file,
    kind: "RAW",
    mimeType: "application/pdf",
    sizeBytes: 320 * KILOBYTE,
    folder: "Documents",
    url: "/media/med_4",
  }),
  // Accepted under a private rule: it has no address of its own.
  asset("med_5", "signed-contract.pdf", {
    ...file,
    kind: "RAW",
    mimeType: "application/pdf",
    sizeBytes: 210 * KILOBYTE,
    folder: "Documents",
    isPrivate: true,
    url: null,
  }),
];

const USAGES: Record<string, Usage[]> = {
  med_1: [
    { ownerType: "entry", ownerId: "ent_7Q2K", group: "cover", sortOrder: 0 },
    { ownerType: "menu_item", ownerId: "mni_44C", group: "icon", sortOrder: 0 },
  ],
};

const missing = () => refuse(404, "NOT_FOUND", "media.asset_not_found", "There is no such file.");

/** Fixed, or a page read twice would not read the same. */
const AGE_DAYS = 40;

export function mediaAnswers(): FixtureAnswer[] {
  let assets = structuredClone(ASSETS);
  const find = (id: unknown) => assets.find((one) => one.id === id);
  const change = (id: unknown, next: Partial<Asset>) => {
    const found = find(id);
    if (!found) return missing();
    const changed = { ...found, ...next };
    assets = assets.map((one) => (one.id === found.id ? changed : one));
    return ok({ asset: changed });
  };

  return [
    [
      listMedia,
      (request) => {
        const { kind, folder, mimeFamily } = request.query;
        return paged(
          "assets",
          assets.filter(
            (one) =>
              (!kind || one.kind === kind) &&
              (!folder || one.folder === folder) &&
              (!mimeFamily || one.mimeType.startsWith(`${mimeFamily}/`)),
          ),
          request,
        );
      },
    ],
    [
      uploadMedia,
      ({ body }) => {
        // A real form in a page, and nothing on the panel's server, which reads JSON.
        const sent = body instanceof FormData ? body.get("file") : null;
        const made = asset(
          `med_${assets.length + 1}`,
          sent instanceof File ? sent.name : "upload.jpg",
          sent instanceof File ? { sizeBytes: sent.size } : {},
        );
        assets.push(made);
        return ok({ asset: made }, 201);
      },
    ],
    [
      uploadEditorMedia,
      ({ body }) => {
        // The same file in the library, answered with only the address to embed.
        const sent = body instanceof FormData ? body.get("file") : null;
        const made = asset(
          `med_${assets.length + 1}`,
          sent instanceof File ? sent.name : "upload.jpg",
          sent instanceof File ? { sizeBytes: sent.size } : {},
        );
        assets.push(made);
        return ok({
          assetId: made.id,
          kind: made.kind,
          isPrivate: made.isPrivate,
          url: made.url,
        });
      },
    ],
    // These two before the file: "folders" is no id.
    [
      listMediaFolders,
      (request) => {
        const names = [...new Set(assets.flatMap(({ folder }) => folder ?? []))];
        const rows: Row<"listMediaFolders", "folders">[] = names.map((name) => ({
          name,
          count: assets.filter(({ folder }) => folder === name).length,
        }));
        return paged("folders", rows, request);
      },
    ],
    [
      listOrphanMedia,
      (request) => {
        const unused = assets.filter(({ id, folder }) => !USAGES[id] && !folder);
        const byKind: Record<string, number> = {};
        for (const { kind } of unused) byKind[kind] = (byKind[kind] ?? 0) + 1;
        const page = paged(
          "assets",
          unused.map(({ id, kind, sizeBytes, originalName, createdAt }) => ({
            id,
            kind,
            sizeBytes,
            originalName,
            createdAt,
            ageDays: AGE_DAYS,
          })),
          request,
        );
        return ok({
          ...(page.body as object),
          definition: "Nothing points at these files.",
          graceDays: 7,
          totalBytes: unused.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0),
          byKind,
          contentScanComplete: false,
        });
      },
    ],
    [
      listMediaUsages,
      ({ params }) => {
        const usages = USAGES[params.id!] ?? [];
        return find(params.id) ? ok({ total: usages.length, usages }) : missing();
      },
    ],
    [
      setMediaFocalPoint,
      ({ params, body }) => change(params.id, body as Body<"setMediaFocalPoint">),
    ],
    [
      setMediaPoster,
      ({ params, body }) => {
        const { posterAssetId } = body as Body<"setMediaPoster">;
        const picture = posterAssetId === null ? undefined : find(posterAssetId);
        if (posterAssetId !== null && picture?.kind !== "IMAGE") return missing();
        return change(params.id, {
          poster: picture
            ? {
                id: picture.id,
                isPrivate: picture.isPrivate,
                url: picture.url,
                variants: picture.variants,
              }
            : null,
        });
      },
    ],
    [
      mintMediaPrivateLink,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (!found.isPrivate) {
          return refuse(
            409,
            "CONFLICT",
            "media.private_link_public_file",
            "This file is public: use its ordinary address.",
          );
        }
        const variant = (body as Body<"mintMediaPrivateLink"> | undefined)?.variant ?? "original";
        return ok(
          {
            url: `/media/private/fixture.${found.id}.${variant}`,
            expiresAt: "2026-12-23T10:02:00.000Z",
            expiresInSeconds: 120,
            variant,
          },
          201,
        );
      },
    ],
    [
      getMedia,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ asset: found }) : missing();
      },
    ],
    [
      updateMediaMetadata,
      ({ params, body }) => change(params.id, body as Partial<Body<"updateMediaMetadata">>),
    ],
    [
      deleteMedia,
      ({ params, query }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (USAGES[found.id] && query.force !== "true") {
          return refuse(
            409,
            "CONFLICT",
            "media.this_media_is_in_use_by",
            "This file is in use, so it was not deleted.",
          );
        }
        assets = assets.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
  ];
}
