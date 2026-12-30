import {
  getUgcPost,
  listUgcPosts,
  listUgcProfiles,
  moderateUgcPost,
  moderateUgcProfile,
  replyToUgcPost,
  setUgcPostPrivate,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Post = Row<"listUgcPosts", "items">;
type Profile = Row<"listUgcProfiles", "items">;

const post = (id: string, more: Partial<Post> = {}): Post => ({
  id,
  kind: "COMMENT",
  status: "PENDING",
  title: null,
  bodySource: "A comment.",
  bodyHtml: null,
  rating: null,
  entryId: "ent_1",
  entryTitle: "Walnut kernels",
  parentId: null,
  userId: null,
  author: null,
  authorName: "A guest",
  authorEmail: null,
  authorPrivate: false,
  isOfficial: false,
  isPrivate: false,
  likeCount: 0,
  dislikeCount: 0,
  reportCount: 0,
  attachmentAssetId: null,
  editedAt: null,
  createdAt: "2026-12-21T06:00:00.000Z",
  ...more,
});

const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

/** Invented posts: nothing here was written by anybody. */
const seed = (): Post[] => [
  post("ugc_1", {
    bodySource: "Lovely and fresh.",
    author: person("usr_amir", "Amir Kazemi"),
    userId: "usr_amir",
    authorEmail: "amir@example.test",
    reportCount: 3,
    likeCount: 4,
    dislikeCount: 1,
  }),
  post("ugc_2", {
    kind: "REVIEW",
    title: "Worth it",
    bodySource: "Would buy again.",
    rating: 5,
    status: "APPROVED",
    author: person("usr_negar", "Negar Rezaei"),
    userId: "usr_negar",
  }),
  post("ugc_kept", {
    kind: "REVIEW",
    bodySource: "Only for the shop.",
    isPrivate: true,
    authorPrivate: true,
    attachmentAssetId: "asset_note",
    parentId: "ugc_2",
  }),
  post("ugc_3", { bodySource: "Buy cheap watches here", status: "SPAM", reportCount: 1 }),
];

const profile = (userId: string, handle: string, more: Partial<Profile> = {}): Profile => ({
  userId,
  handle,
  displayName: null,
  bio: null,
  isPublic: true,
  profileStatus: "PENDING",
  avatarAssetId: null,
  createdAt: "2026-12-20T08:00:00.000Z",
  ...more,
});

const seedProfiles = (): Profile[] => [
  profile("usr_reza", "reza.a", { displayName: "Reza Akbari", bio: "Walks and tea." }),
  profile("usr_sara", "sara.m", { profileStatus: "APPROVED" }),
];

export function ugcAnswers(): FixtureAnswer[] {
  let posts = seed();
  let profiles = seedProfiles();
  let replies = 0;
  const missing = () => refuse(404, "NOT_FOUND", "ugc.not_found", "There is no such post.");
  const find = (id: string | undefined) => posts.find((one) => one.id === id);
  const keep = (next: Post) => {
    posts = posts.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const withoutTitle = ({ entryTitle: _, ...rest }: Post) => rest;

  return [
    [
      listUgcPosts,
      (request) => {
        const { status, kind, reportedOnly } = request.query;
        return paged(
          "items",
          posts.filter(
            (one) =>
              (!status || one.status === status) &&
              (!kind || one.kind === kind) &&
              (reportedOnly !== "true" || (one.reportCount ?? 0) > 0),
          ),
          request,
        );
      },
    ],
    // The profiles come before a post: `/profiles` would otherwise be read as a post's id.
    [
      listUgcProfiles,
      (request) => {
        const { status } = request.query;
        return paged(
          "items",
          profiles.filter((one) => !status || one.profileStatus === status),
          request,
        );
      },
    ],
    [
      moderateUgcProfile,
      ({ params, body }) => {
        const found = profiles.find((one) => one.userId === params.userId);
        if (!found) return refuse(404, "NOT_FOUND", "ugc.not_found", "There is no such profile.");
        const changed = {
          ...found,
          profileStatus: String(body.status),
        } satisfies Answer<"moderateUgcProfile">;
        profiles = profiles.map((one) => (one.userId === found.userId ? changed : one));
        return ok(changed);
      },
    ],
    [
      getUgcPost,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const thread = posts.filter((one) => one.parentId === found.id).map(withoutTitle);
        const reports = Array.from({ length: found.reportCount ?? 0 }, (_, index) => ({
          id: `rep_${found.id}_${index}`,
          reporterId: `usr_reporter_${index}`,
          reason: index === 0 ? "Contains a phone number" : null,
          at: "2026-12-21T07:00:00.000Z",
          resolvedAt: null,
        }));
        return ok({ ...found, thread, reports });
      },
    ],
    [
      moderateUgcPost,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const { entryTitle: _, ...changed } = keep({
          ...found,
          status: String(body.status),
        });
        return ok(changed);
      },
    ],
    [
      setUgcPostPrivate,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const { entryTitle: _, ...changed } = keep({
          ...found,
          isPrivate: Boolean(body.isPrivate),
        });
        return ok(changed);
      },
    ],
    [
      replyToUgcPost,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        replies += 1;
        const made = post(`ugc_reply_${replies}`, {
          parentId: found.id,
          isOfficial: true,
          status: "APPROVED",
          bodySource: String(body.bodySource),
          authorName: "Store",
        });
        posts = [...posts, made];
        const { entryTitle: _, ...shown } = made;
        return ok(shown, 201);
      },
    ],
  ];
}
