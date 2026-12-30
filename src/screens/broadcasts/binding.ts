import {
  createBroadcast,
  getBroadcast,
  listBroadcastDeliveries,
  listBroadcasts,
  listNotificationChannels,
  updateBroadcast,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import {
  audienceName,
  audienceText,
  classChip,
  contentOf,
  contentValues,
  isDraft,
  isUnderway,
  kindName,
  localesOf,
  scheduleOf,
  statusChip,
  type Audience,
  type Broadcast,
  type Listed,
} from "./broadcasts";
import { PreviewDialog } from "./PreviewDialog";
import { SendDialog } from "./SendDialog";

const FAILURE_CLASSES = ["terminal", "retry_elsewhere", "retry"];
type Delivery = Row<"listBroadcastDeliveries", "items">;
type Channel = Row<"listNotificationChannels", "channels">;

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listBroadcasts,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "drafts",
      words: "figure-drafts",
      filter: { key: "status", value: "DRAFT" },
      tone: "neutral",
    },
    {
      name: "queued",
      words: "figure-queued",
      filter: { key: "status", value: "QUEUED" },
      tone: "warning",
    },
    {
      name: "sending",
      words: "figure-sending",
      filter: { key: "status", value: "SENDING" },
      tone: "progress",
    },
    {
      name: "sent",
      words: "figure-sent",
      filter: { key: "status", value: "SENT" },
      tone: "success",
    },
    {
      name: "failed",
      words: "figure-failed",
      filter: { key: "status", value: "FAILED" },
      tone: "danger",
    },
  ],
  columns: {
    title: { value: ({ title }) => title, sort: "title" },
    status: { value: (broadcast, reading) => statusChip(broadcast, reading), sort: "status" },
    cls: { value: (broadcast, reading) => classChip(broadcast, reading) },
    aud: { value: (broadcast, reading) => audienceText(broadcast, reading) },
    when: { value: ({ scheduledAt, createdAt }) => scheduledAt ?? createdAt, sort: "createdAt" },
  },
  filters: {
    created: { key: "created", range: true },
    status: {
      key: "status",
      options: ({ words }) =>
        (["DRAFT", "QUEUED", "SENDING", "SENT", "CANCELLED", "FAILED"] as const).map((value) => ({
          value,
          label: words(value.toLowerCase()),
        })),
    },
  },
};

const failures: TableBlockBinding<Delivery> = {
  kind: "table",
  operation: listBroadcastDeliveries,
  rowId: ({ id }) => id,
  rowName: ({ userId, id }) => userId ?? id,
  empty: "no-failures",
  columns: {
    user: { value: ({ userId }) => userId },
    reason: { value: ({ reason }) => reason },
    cls: {
      value: ({ failureClass }, { words }) =>
        failureClass
          ? {
              label: FAILURE_CLASSES.includes(failureClass) ? words(failureClass) : failureClass,
              tone: "neutral" as const,
            }
          : null,
    },
    n: { value: ({ attempts }) => attempts },
    loc: { value: ({ locale }) => locale },
  },
};

const detail: RecordBinding<Broadcast> = {
  kind: "record",
  source: {
    operation: getBroadcast,
    pick: (answer: Answer<"getBroadcast">) => answer.broadcast,
  },
  title: ({ title }) => title,
  subtitle: (broadcast, reading) =>
    reading.words("detail-sub", {
      channel: kindName(broadcast.channelKind, reading.words),
      audience: audienceText(broadcast, reading),
      class: classChip(broadcast, reading).label,
    }),
  chips: (broadcast, reading) => [statusChip(broadcast, reading), classChip(broadcast, reading)],
  blocks: {
    "overview.stats": {
      kind: "stats",
      items: {
        sent: { value: ({ counts }: Broadcast) => counts.sent },
        pending: { value: ({ counts }: Broadcast) => counts.pending },
        skipped: { value: ({ counts }: Broadcast) => counts.skipped },
        failed: { value: ({ counts }: Broadcast) => counts.failed },
      },
    },
    "overview.details": {
      kind: "fields",
      rows: {
        channel: { value: ({ channelKind }: Broadcast, { words }) => kindName(channelKind, words) },
        audience: { value: (broadcast: Broadcast, reading) => audienceText(broadcast, reading) },
        class: { value: (broadcast: Broadcast, reading) => classChip(broadcast, reading) },
        locales: {
          // Each language by its name in the reader's, never by its code.
          value: (broadcast: Broadcast, { locale }) => {
            const names = new Intl.DisplayNames([locale], { type: "language" });
            return new Intl.ListFormat(locale, { type: "conjunction" }).format(
              localesOf(broadcast).map((code) => names.of(code) ?? code),
            );
          },
        },
        scheduled: { value: ({ scheduledAt }: Broadcast) => scheduledAt },
        queued: { value: ({ queuedAt }: Broadcast) => queuedAt },
        started: { value: ({ startedAt }: Broadcast) => startedAt },
        "created-by": { value: ({ createdBy }: Broadcast) => createdBy?.displayName },
      },
    },
    "not-delivered.failed": failures,
  },
};

const fields: FieldBindings = {
  title: { name: "title", rules: { maxLength: 200 } },
  class: { name: "class", values: { service: "service", marketing: "marketing" } },
  channel: {
    name: "channelId",
    choices: {
      operation: listNotificationChannels,
      pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
      choice: (channel: Channel, _page: PageParams, _about: unknown, { words }: Reading) =>
        channel.isActive
          ? {
              value: channel.id,
              label: words("channel-choice", {
                name: channel.name,
                kind: kindName(channel.kind, words),
              }),
            }
          : null,
    },
  },
  audience: {
    name: "audience",
    choices: {
      operation: listBroadcasts,
      pick: (answer: Answer<"listBroadcasts">) => answer.availableAudiences,
      // The form cannot ask for an audience's parameters, so one that takes them is
      // offered only to the draft already saved with it, whose parameters stay.
      choice: (audience: Audience, _page: PageParams, about: unknown, { words }: Reading) =>
        audience.takesParams && (about as Broadcast | undefined)?.audience.key !== audience.key
          ? null
          : { value: audience.key, label: audienceName(audience, words) },
    },
  },
  scheduledAt: { name: "scheduledAt" },
  subject: { name: "subject" },
  text: { name: "text" },
};

/**
 * The class is asked as "does this message sell anything?", so choosing service
 * is the operator's answer that it does not: core takes a service message only
 * with that answer given (`confirmService`, 422 without it).
 */
const serviceAnswer = (kind: unknown) => (kind === "service" ? { confirmService: true } : {});

/** Where the channels a broadcast goes out on are set up. */
const CHANNELS = "/system/notifications/channels";

const create: FormBinding<Broadcast> = {
  kind: "form",
  fields,
  blocks: {
    // An empty Channel field says nothing about why: this does, and leads to the fix.
    "no-channel-to-send-on": {
      kind: "callout",
      source: {
        operation: listNotificationChannels,
        pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
      },
      when: (channels: readonly Channel[] | undefined) =>
        !(channels ?? []).some(({ isActive }) => isActive),
    },
  },
  request: (values) => ({
    body: {
      title: String(values.title ?? "").trim(),
      class: values.class as Body<"createBroadcast">["class"],
      ...serviceAnswer(values.class),
      channelId: String(values.channelId ?? ""),
      audience: { key: String(values.audience ?? "") },
      content: contentOf(values),
      scheduledAt: scheduleOf(values.scheduledAt),
    } satisfies Body<"createBroadcast">,
  }),
  after: ({ broadcast }: Answer<"createBroadcast">, tools) =>
    tools.go("detail", { id: broadcast.id }),
  edit: {
    source: { operation: getBroadcast, pick: (answer: Answer<"getBroadcast">) => answer.broadcast },
    operation: updateBroadcast,
    name: ({ title }) => title,
    initial: (broadcast) => ({
      title: broadcast.title,
      class: broadcast.class,
      channelId: broadcast.channelId,
      audience: broadcast.audience.key,
      scheduledAt: broadcast.scheduledAt ?? null,
      ...contentValues(broadcast.content),
    }),
    request: (values, page, broadcast) => ({
      params: { id: page.id ?? broadcast.id },
      body: {
        title: String(values.title ?? "").trim(),
        class: values.class as Body<"updateBroadcast">["class"],
        ...serviceAnswer(values.class),
        channelId: String(values.channelId ?? ""),
        // The parameters an audience was saved with stay while it is the same audience.
        audience: {
          key: String(values.audience ?? ""),
          ...(values.audience === broadcast.audience.key
            ? { params: broadcast.audience.params }
            : {}),
        },
        content: contentOf(values),
        scheduledAt: scheduleOf(values.scheduledAt),
      } satisfies Body<"updateBroadcast">,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const cancel: ConfirmDialogBinding<Listed> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
};

export const binding: PageBinding = {
  recordName: ({ title }: Broadcast) => title,
  views: { list, detail, form: create },
  actions: {
    "edit-draft": { when: isDraft },
    "set-up-a-channel": { href: () => CHANNELS },
    // A delivery passed over for want of an account has nobody to open.
    "open-the-account": {
      href: ({ userId }: Delivery) =>
        userId ? `/people/users/${encodeURIComponent(userId)}` : null,
    },
    "test-and-estimate": { when: isDraft },
    send: { when: (broadcast: Listed) => isDraft(broadcast) && broadcast.audience.available },
    stop: { when: isUnderway },
    "stop-sending": { when: isUnderway },
  },
  dialogs: {
    preview: { kind: "custom", Component: PreviewDialog },
    send: { kind: "custom", Component: SendDialog },
    cancel,
  },
};
