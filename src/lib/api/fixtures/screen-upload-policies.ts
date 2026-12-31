import {
  createUploadPolicy,
  deleteUploadPolicy,
  getUploadPolicy,
  listUploadPolicies,
  regenerateUploadPolicyRenditions,
  simulateUploadPolicy,
  updateUploadPolicy,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Policy = Row<"listUploadPolicies", "policies">;
type Regeneration = NonNullable<Answer<"getUploadPolicy">["policy"]>["regeneration"];
type Asked = Body<"simulateUploadPolicy">;
type Verdict = Answer<"simulateUploadPolicy">;

const MEGABYTE = 1024 * 1024;

const policy = (id: string, key: string, name: string, more: Partial<Policy>): Policy => ({
  id,
  key,
  name,
  displayTitle: name,
  description: null,
  allowedKinds: [],
  allowedExtensions: [],
  allowedMimeTypes: [],
  minBytes: 0,
  maxBytes: 10 * MEGABYTE,
  kindMaxBytes: {},
  minFiles: 1,
  maxFiles: 1,
  isPrivate: false,
  isSystem: false,
  storageTarget: null,
  renditionSet: {},
  assetCount: 0,
  createdAt: "2026-02-10T09:00:00.000Z",
  updatedAt: "2026-02-10T09:00:00.000Z",
  ...more,
});

/** A frame taken from a video is neither fitted nor re-encoded, and PNG has no quality. */
const framed = (set: Policy["renditionSet"] | undefined) => {
  const wrong = Object.entries(set ?? {}).find(
    ([, one]) =>
      (one.fromVideoAtSec !== undefined &&
        [one.fit, one.format, one.quality].some((given) => given !== undefined)) ||
      (one.format === "png" && one.quality !== undefined),
  );
  return wrong
    ? refuse(
        422,
        "VALIDATION_ERROR",
        "upload_policy.rendition_invalid",
        `The rendition ${wrong[0]} is not valid.`,
      )
    : null;
};

const POLICIES: Policy[] = [
  policy("upl_1", "product_gallery", "Product gallery", {
    description: "Pictures and short films of a product.",
    allowedKinds: ["IMAGE", "VIDEO"],
    allowedExtensions: ["jpg", "png", "webp", "mp4"],
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "video/mp4"],
    maxBytes: 200 * MEGABYTE,
    kindMaxBytes: { IMAGE: 5 * MEGABYTE, VIDEO: 200 * MEGABYTE },
    maxFiles: 12,
    isSystem: true,
    renditionSet: {
      card: { width: 640, height: 640 },
      zoom: { width: 1600, height: 1600, fit: "contain", format: "avif", quality: 60 },
      poster: { width: 1280, fromVideoAtSec: 2 },
    },
    assetCount: 2480,
  }),
  policy("upl_2", "ticket_attachment", "Ticket attachment", {
    allowedKinds: ["IMAGE", "RAW"],
    allowedExtensions: ["jpg", "png", "pdf"],
    allowedMimeTypes: ["image/jpeg", "image/png", "application/pdf"],
    maxFiles: 5,
    isPrivate: true,
    assetCount: 312,
    createdAt: "2026-03-18T09:00:00.000Z",
  }),
  policy("upl_3", "launch_film", "Launch film", {
    allowedKinds: ["VIDEO"],
    allowedExtensions: ["mp4", "webm"],
    allowedMimeTypes: ["video/mp4", "video/webm"],
    maxBytes: 2048 * MEGABYTE,
    createdAt: "2026-06-02T09:00:00.000Z",
  }),
];

const UNSEEN: Verdict["checksNotEvaluated"] = [
  { key: "media.magic_bytes", message: "Whether the content is what the name says." },
  { key: "media.image_dimensions", message: "Whether the picture is too large to open." },
];

/** What the description alone is refused for. */
function verdict(one: Policy, { originalName, declaredMime, sizeBytes }: Asked): Verdict {
  const extension = originalName.split(".").at(-1)!.toLowerCase();
  const refusal =
    one.allowedExtensions!.length > 0 && !one.allowedExtensions!.includes(extension)
      ? {
          key: "media.extension_not_allowed",
          message: `Files that end in .${extension} are not accepted.`,
        }
      : one.allowedMimeTypes!.length > 0 && !one.allowedMimeTypes!.includes(declaredMime)
        ? { key: "media.mime_not_allowed", message: `${declaredMime} is not accepted.` }
        : sizeBytes > one.maxBytes!
          ? { key: "media.too_large", message: "The file is over the size limit." }
          : null;
  return { accepted: !refusal, refusal, checksNotEvaluated: UNSEEN };
}

const missing = () =>
  refuse(404, "NOT_FOUND", "upload_policy.not_found", "That upload policy does not exist.");

export function uploadPolicyAnswers(): FixtureAnswer[] {
  let policies = structuredClone(POLICIES);
  const rebuilds = new Map<string, Regeneration>([
    [
      "upl_1",
      {
        status: "done",
        requestedAt: "2026-12-19T09:08:00.000Z",
        startedAt: "2026-12-19T09:10:00.000Z",
        finishedAt: "2026-12-19T09:14:00.000Z",
        counts: { processed: 2400, skipped: 77, failed: 3 },
      },
    ],
  ]);
  const find = (id: unknown) => policies.find((one) => one.id === id);

  return [
    [listUploadPolicies, (request) => paged("policies", policies, request)],
    [
      getUploadPolicy,
      ({ params }) => {
        const found = find(params.id);
        return found
          ? ok({ policy: { ...found, regeneration: rebuilds.get(found.id!) ?? null } })
          : missing();
      },
    ],
    [
      createUploadPolicy,
      ({ body }) => {
        const wanted = body as Body<"createUploadPolicy">;
        const unfit = framed(wanted.renditionSet);
        if (unfit) return unfit;
        if (policies.some(({ key }) => key === wanted.key)) {
          return refuse(409, "CONFLICT", "upload_policy.key_taken", "This key is already taken.");
        }
        const made = policy(`upl_${Date.now().toString(36)}`, wanted.key, wanted.name, wanted);
        policies.push(made);
        return ok({ policy: made }, 201);
      },
    ],
    [
      updateUploadPolicy,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const unfit = framed((body as Partial<Policy>).renditionSet);
        if (unfit) return unfit;
        const next: Policy = { ...found, ...(body as Partial<Policy>) };
        next.displayTitle = next.name;
        policies = policies.map((one) => (one.id === found.id ? next : one));
        return ok({ policy: next });
      },
    ],
    [
      simulateUploadPolicy,
      ({ params, body }) => {
        const found = find(params.id);
        return found ? ok(verdict(found, body as Asked)) : missing();
      },
    ],
    [
      regenerateUploadPolicyRenditions,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        rebuilds.set(found.id!, {
          status: "queued",
          requestedAt: new Date().toISOString(),
          startedAt: null,
          finishedAt: null,
          counts: null,
        });
        return ok({ policyId: found.id, assetCount: found.assetCount }, 202);
      },
    ],
    [
      deleteUploadPolicy,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.isSystem || found.assetCount! > 0) {
          return refuse(
            409,
            "CONFLICT",
            "upload_policy.in_use_by_fields",
            "1 field(s) still name this policy: ticket.attachment. Point them elsewhere first.",
          );
        }
        policies = policies.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
  ];
}
