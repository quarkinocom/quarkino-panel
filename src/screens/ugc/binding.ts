import {
  getUgcPost,
  listLabels,
  listUgcPosts,
  listUgcProfiles,
  listBulkActions,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  ConfirmDialogBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RequestParts,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { savedViewsFor } from "../saved-views";
import { Attachment } from "./Attachment";
import {
  called,
  flags,
  hasId,
  idOf,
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

const statusFilter = {
  key: "status",
  options: ({ words }: Reading) =>
    STATUSES.map((value) => ({ value, label: words(value.toLowerCase()) })),
};
const kindFilter = {
  key: "kind",
  options: ({ words }: Reading) =>
    KINDS.map((value) => ({ value, label: words(value.toLowerCase()) })),
};

/** The filters of both screens: reported-only is the other one's whole point. */
const labelFilter = {
  key: "label",
  choices: {
    operation: listLabels,
    query: () => ({ filters: { ownerType: "ugc" } }),
    choice: (label: Row<"listLabels", "labels">) => ({
      value: label.key,
      label: label.displayName ?? label.name,
    }),
  },
};
export const queueFilters = { status: statusFilter, kind: kindFilter, label: labelFilter };

export const list: ListBinding<Post> = {
  kind: "list",
  operation: listUgcPosts,
  rowId: idOf,
  rowName: called,
  rowParams: (post) => ({ id: idOf(post) }),
  savedViews: {
    ...savedViewsFor("ugc", listUgcPosts.list),
    presets: {
      operation: listUgcPosts,
      items: [
        ...STATUSES.map((status) => ({
          id: status.toLowerCase(),
          label: status.toLowerCase(),
          filters: () => ({ status }),
        })),
        { id: "reported", label: "reported", filters: () => ({ reportedOnly: "true" }) },
      ],
    },
  },
  counts: [{ words: "count-total" }, { words: "count-waiting", filters: { status: "PENDING" } }],
  columns: {
    // What it is on, said as the board says it, and who wrote it with the address they wrote from.
    post: {
      value: (post, { words }) => ({
        title: called(post),
        subtitle: post.entryTitle ? words("detail-sub", { entry: post.entryTitle }) : null,
      }),
    },
    kind: { value: (post, reading) => kindChip(post, reading) },
    rating: { value: ({ rating }) => rating },
    author: {
      value: (post, reading) => ({ title: whoWrote(post, reading), subtitle: post.authorEmail }),
    },
    flags: { value: (post, reading) => flags(post, reading) },
    at: { value: ({ createdAt }) => createdAt },
  },
  filters: {
    ...queueFilters,
    "reported-only": {
      key: "reportedOnly",
      options: ({ words }) => [{ value: "true", label: words("reported-only") }],
    },
  },
  // Core's bulk resource for posts: each id is decided on its own, and answered for.
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "ugc" },
    acts: { approve: "approve", reject: "reject", spam: "spam" },
    most: 200,
    subject: "posts",
  },
};

const profiles: ListBinding<Profile> = {
  kind: "list",
  savedViews: savedViewsFor("public_profiles", listUgcProfiles.list),
  operation: listUgcProfiles,
  rowId: ({ userId }) => userId ?? "",
  rowName: ({ handle }) => handle ?? "",
  counts: [
    { words: "count-profiles" },
    { words: "count-profiles-waiting", filters: { status: "PENDING" } },
  ],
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
  rowId: idOf,
  rowName: called,
  empty: "no-thread",
  entry: (reply, reading) => ({
    title: called(reply),
    detail: [
      reply.isOfficial ? reading.words("official") : whoWrote(reply, reading),
      statusChip(reply, reading)?.label ?? "",
    ]
      .filter(Boolean)
      .join(" · "),
    at: reply.createdAt ?? "",
  }),
};

const reports: TableBlockBinding<Report> = {
  kind: "table",
  operation: getUgcPost,
  pick: (answer: Answer<"getUgcPost">) => answer.reports ?? [],
  rowId: idOf,
  rowName: idOf,
  empty: "no-reports",
  columns: {
    r: { value: ({ reason }, { words }) => reason || words("no-reason") },
    by: { value: ({ reporterId }) => reporterId },
    at: { value: ({ at }) => at },
    // An approval settles the open ones; they stay as history.
    st: {
      value: ({ resolvedAt }, { words }) =>
        resolvedAt
          ? { label: words("report-settled"), tone: "neutral" }
          : { label: words("report-open"), tone: "danger" },
    },
  },
};

export const detail: RecordBinding<Detail> = {
  kind: "record",
  // Its one table is a part of what the tab says, and not what the tab holds.
  badges: { "post-and-thread": false },
  source: { operation: getUgcPost },
  title: (post, reading) =>
    reading.words(post.kind === "REVIEW" ? "review-by" : "comment-by", {
      name: whoWrote(post, reading),
    }),
  subtitle: ({ entryTitle }, { words }) =>
    entryTitle ? words("detail-sub", { entry: entryTitle }) : "",
  chips: (post, reading) =>
    [statusChip(post, reading), kindChip(post, reading), ...flags(post, reading)].filter(
      (chip) => chip !== null,
    ),
  blocks: {
    // The count is of the open ones, and approving a post is what settles them.
    callout: {
      kind: "callout",
      when: ({ status, reportCount }) => status !== "APPROVED" && (reportCount ?? 0) > 0,
      values: ({ reportCount }) => ({ count: reportCount ?? 0 }),
    },
    "post-and-thread.the-author-kept-this-private": {
      kind: "callout",
      when: ({ authorPrivate }: Detail) => authorPrivate === true,
    },
    "post-and-thread.attachment": { kind: "custom", Component: Attachment },
    "post-and-thread.post": {
      kind: "fields",
      rows: {
        "text-rendered": { value: ({ bodySource }: Detail) => bodySource },
        edited: { value: ({ editedAt }: Detail) => editedAt },
        "likes-dislikes": {
          value: ({ likeCount, dislikeCount }: Detail, { words }) =>
            words("likes", { likes: likeCount ?? 0, dislikes: dislikeCount ?? 0 }),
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
    params: { id: idOf(post) },
    body: {
      status: values.status as Body<"moderateUgcPost">["status"],
      ...note(values),
    } satisfies Body<"moderateUgcPost">,
  }),
};

/** Nothing is sent to the author, but the note is kept on the post and in their own copy. */
export const spam: FormDialogBinding<Post> = {
  kind: "form",
  fields: { note: { name: "note", rules: { maxLength: 500 } } },
  request: (values, _page, post) => ({
    params: { id: idOf(post) },
    body: { status: "SPAM", ...note(values) } satisfies Body<"moderateUgcPost">,
  }),
};

const profile: FormDialogBinding<Profile> = {
  kind: "form",
  fields: decision,
  request: (values, _page, one) => ({
    params: { userId: one.userId ?? "" },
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
    params: { id: idOf(post) },
    body: {
      bodySource: text(values.bodySource),
      bodyFormat: (text(values.bodyFormat) || "plain") as Body<"replyToUgcPost">["bodyFormat"],
    } satisfies Body<"replyToUgcPost">,
  }),
};

const hidden = (isPrivate: boolean) => ({
  request: (post: Post) => ({
    params: { id: idOf(post) },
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
        isProfile(record)
          ? Boolean(record.userId) && record.profileStatus !== "APPROVED"
          : hasId(record) && record.status !== "APPROVED",
      request: (record: Post | Profile): RequestParts => ({
        params: isProfile(record) ? { userId: record.userId ?? "" } : { id: idOf(record) },
        body: { status: "APPROVED" } as const,
      }),
    },
    "reject-with-a-note": { when: (post: Post) => hasId(post) && post.status !== "REJECTED" },
    spam: { when: (post: Post) => hasId(post) && post.status !== "SPAM" },
    "open-the-author": {
      // An erased account has no page to open, and a guest never had one.
      href: (post: Post, _page, { person }) =>
        post.author && !post.author.deleted ? person(post.author.id) : null,
    },
    // Anywhere else the reply is mailed and nobody can read it.
    "official-reply": {
      when: (post: Post) => post.status === "APPROVED" && post.isPrivate !== true,
    },
    "open-the-entry": {
      href: ({ entryId }: Post) => (entryId ? `/content/entries/${entryId}` : null),
    },
    "parent-comment": {
      href: ({ parentId }: Post) => (parentId ? `/engagement/ugc/${parentId}` : null),
    },
    "see-the-reporter": {
      href: ({ reporterId }: Report, _page, { person }) => (reporterId ? person(reporterId) : null),
    },
    "make-private": { when: (post: Post) => hasId(post) && post.isPrivate !== true },
    "make-public-again": {
      // Core refuses it for one its author keeps private.
      when: (post: Post) => hasId(post) && post.isPrivate === true && post.authorPrivate !== true,
      ...hidden(false),
    },
  },
  dialogs: { moderate, spam, reply, private: makePrivate, profile },
};
