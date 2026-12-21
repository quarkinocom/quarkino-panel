import {
  getUgcPost,
  listUgcPosts,
  listUgcProfiles,
  moderateUgcPost,
  moderateUgcProfile,
  replyToUgcPost,
  setUgcPostPrivate,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import {
  called,
  flags,
  kindChip,
  KINDS,
  profileName,
  STATUSES,
  statusChip,
  whoWrote,
  type Detail,
  type Post,
  type Profile,
} from "./posts";

type Report = NonNullable<Detail["reports"]>[number];
type Reply = NonNullable<Detail["thread"]>[number];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export const list: ListBinding<Post> = {
  kind: "list",
  operation: listUgcPosts,
  rowId: ({ id }) => id,
  rowName: called,
  rowParams: ({ id }) => ({ id }),
  columns: {
    post: { value: (post) => ({ title: called(post), subtitle: post.entryTitle }) },
    kind: { value: (post, reading) => kindChip(post, reading) },
    rating: { value: ({ rating }) => rating },
    author: { value: (post, reading) => whoWrote(post, reading) },
    flags: { value: (post, reading) => flags(post, reading) },
    at: { value: ({ createdAt }) => createdAt },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) =>
        STATUSES.map((value) => ({ value, label: words(value.toLowerCase()) })),
    },
    kind: {
      key: "kind",
      options: ({ words }) => KINDS.map((value) => ({ value, label: words(value.toLowerCase()) })),
    },
    "reported-only": {
      key: "reportedOnly",
      options: ({ words }) => [{ value: "true", label: words("reported-only") }],
    },
  },
};

const profiles: ListBinding<Profile> = {
  kind: "list",
  operation: listUgcProfiles,
  rowId: ({ userId }) => userId,
  rowName: ({ handle }) => handle,
  columns: {
    handle: { value: ({ handle }) => handle },
    name: { value: (profile) => profileName(profile) },
    bio: { value: ({ bio }) => bio },
    pub: { value: ({ isPublic }) => isPublic },
    at: { value: ({ createdAt }) => createdAt },
  },
  filters: {
    status: {
      key: "status",
      options: ({ words }) =>
        STATUSES.map((value) => ({ value, label: words(value.toLowerCase()) })),
    },
  },
};

const thread: TimelineBlockBinding<Reply> = {
  kind: "timeline",
  operation: getUgcPost,
  pick: (answer: Answer<"getUgcPost">) => answer.thread ?? [],
  rowId: ({ id }) => id,
  rowName: called,
  empty: "no-thread",
  entry: (reply, reading) => ({
    title: called(reply),
    detail: [
      reply.isOfficial ? reading.words("official") : whoWrote(reply, reading),
      statusChip(reply, reading).label,
    ].join(" · "),
    at: reply.createdAt,
  }),
};

const reports: TableBlockBinding<Report> = {
  kind: "table",
  operation: getUgcPost,
  pick: (answer: Answer<"getUgcPost">) => answer.reports ?? [],
  rowId: ({ id }) => id,
  rowName: ({ id }) => id,
  empty: "no-reports",
  columns: {
    r: { value: ({ reason }, { words }) => reason || words("no-reason") },
    by: { value: ({ reporterId }) => reporterId },
    at: { value: ({ at }) => at },
  },
};

export const detail: RecordBinding<Detail> = {
  kind: "record",
  source: { operation: getUgcPost },
  title: (post, reading) =>
    reading.words(post.kind === "REVIEW" ? "review-by" : "comment-by", {
      name: whoWrote(post, reading),
    }),
  subtitle: ({ entryTitle }, { words }) =>
    entryTitle ? words("detail-sub", { entry: entryTitle }) : "",
  chips: (post, reading) => [
    statusChip(post, reading),
    kindChip(post, reading),
    ...flags(post, reading),
  ],
  blocks: {
    "post-and-thread.post": {
      kind: "fields",
      rows: {
        "text-rendered": { value: ({ bodySource }: Detail) => bodySource },
        edited: { value: ({ editedAt }: Detail) => editedAt },
        "likes-dislikes": {
          value: ({ likeCount, dislikeCount }: Detail, { words }) =>
            words("likes", { likes: likeCount, dislikes: dislikeCount }),
        },
        private: { value: ({ isPrivate }: Detail) => isPrivate },
      },
    },
    "post-and-thread.thread-any-status": thread,
    "post-and-thread.author": {
      kind: "fields",
      rows: {
        account: { value: (post: Detail, reading) => whoWrote(post, reading) },
        email: { value: ({ authorEmail }: Detail) => authorEmail },
      },
    },
    "reports.table": reports,
  },
};

const decision = {
  status: { name: "status", values: { approve: "APPROVED", reject: "REJECTED", spam: "SPAM" } },
  note: { name: "note", rules: { maxLength: 500 } },
} as const;

const note = (values: { note?: unknown }) => (text(values.note) ? { note: text(values.note) } : {});

export const moderate: FormDialogBinding<Post> = {
  kind: "form",
  fields: decision,
  request: (values, _page, post) => ({
    params: { id: post.id },
    body: {
      status: values.status as Body<"moderateUgcPost">["status"],
      ...note(values),
    } satisfies Body<"moderateUgcPost">,
  }),
};

const profile: FormDialogBinding<Profile> = {
  kind: "form",
  fields: decision,
  request: (values, _page, one) => ({
    params: { userId: one.userId },
    body: {
      status: values.status as Body<"moderateUgcProfile">["status"],
      ...note(values),
    } satisfies Body<"moderateUgcProfile">,
  }),
};

export const reply: FormDialogBinding<Post> = {
  kind: "form",
  fields: {
    bodyFormat: { name: "bodyFormat", values: { plain: "plain", markdown: "markdown" } },
    bodySource: { name: "bodySource", rules: { maxLength: 20000 } },
  },
  initial: () => ({ bodyFormat: "plain" }),
  request: (values, _page, post) => ({
    params: { id: post.id },
    body: {
      bodySource: text(values.bodySource),
      bodyFormat: (text(values.bodyFormat) || "plain") as Body<"replyToUgcPost">["bodyFormat"],
    } satisfies Body<"replyToUgcPost">,
  }),
};

const hidden = (isPrivate: boolean) => ({
  request: ({ id }: Pick<Post, "id">) => ({
    params: { id },
    body: { isPrivate } satisfies Body<"setUgcPostPrivate">,
  }),
});

export const makePrivate: ConfirmDialogBinding<Post> = { kind: "confirm", ...hidden(true) };

/** A post and a profile are both approved from a row; which one says which call. */
const isProfile = (record: Post | Profile): record is Profile => "handle" in record;

export const binding: PageBinding = {
  recordName: (post: Detail) => called(post),
  views: { list, detail, profiles },
  actions: {
    approve: {
      when: (record: Post | Profile) =>
        isProfile(record) ? record.profileStatus !== "APPROVED" : record.status !== "APPROVED",
      request: (record: Post | Profile) =>
        isProfile(record)
          ? {
              params: { userId: record.userId },
              body: { status: "APPROVED" } satisfies Body<"moderateUgcProfile">,
            }
          : {
              params: { id: record.id },
              body: { status: "APPROVED" } satisfies Body<"moderateUgcPost">,
            },
    },
    "reject-with-a-note": { when: (post: Post) => post.status !== "REJECTED" },
    spam: { when: (post: Post) => post.status !== "SPAM" },
    "make-private": { when: (post: Post) => !post.isPrivate },
    "make-public-again": { when: (post: Post) => post.isPrivate, ...hidden(false) },
  },
  dialogs: { moderate, reply, private: makePrivate, profile },
};
