import {
  getBroadcast,
  listBroadcastDeliveries,
  listBroadcasts,
  listNotificationChannels,
  updateBroadcast,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  ChoiceSource,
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
  audienceOf,
  audienceText,
  channelOf,
  channelValue,
  classChip,
  contentOf,
  contentValues,
  hasSubject,
  isCounting,
  isDraft,
  isUnderway,
  kindName,
  localesOf,
  reasonText,
  scheduleOf,
  statusChip,
  WITH_IDENTITY,
  type Audience,
  type Broadcast,
  type Listed,
  type Told,
} from "./broadcasts";
import { DeliveryProgress, PassedOver } from "./DeliveryProgress";
import { MessageDialog } from "./MessageDialog";
import { PreviewDialog } from "./PreviewDialog";
import { SendDialog } from "./SendDialog";

/** The states a delivery that did not go can have, which no operation lists. */
const undelivered: ChoiceSource = {
  operation: listBroadcastDeliveries,
  pick: () => ["SKIPPED"],
  choice: (status: string, _page, _about, { words }) => ({
    value: status,
    label: words("only-skipped"),
  }),
};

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
  savedViews: {
    resource: "broadcasts",
    presets: {
      operation: listBroadcasts,
      items: [
        { id: "cancelled", label: "tab-cancelled", filters: () => ({ status: "CANCELLED" }) },
      ],
    },
  },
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
  narrowedBy: {
    key: "status",
    label: "delivery-status",
    all: "only-failed",
    choices: undelivered,
  },
  columns: {
    user: { value: ({ userId }) => userId },
    reason: {
      // A failure's reason is the provider's own; a skip's is one of core's few.
      value: ({ status, reason }, { words }) =>
        status === "SKIPPED" ? reasonText(reason, words) : reason,
    },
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

const detail: RecordBinding<Told> = {
  kind: "record",
  source: {
    operation: getBroadcast,
    pick: ({ broadcast, skippedByReason }: Answer<"getBroadcast">) =>
      broadcast && { ...broadcast, skippedByReason },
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
    callout: { kind: "callout", when: isCounting },
    "overview.progress": { kind: "custom", Component: DeliveryProgress },
    "overview.bars": { kind: "custom", Component: PassedOver },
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

const onChat = ({ channelId }: FormValues) => channelOf(channelId).kind === "chat";

const fields: FieldBindings = {
  title: { name: "title", rules: { maxLength: 200 } },
  class: { name: "class", values: { service: "service", marketing: "marketing" } },
  // Core asks for it, in its own words, where it was left off.
  confirmService: { name: "confirmService", when: ({ class: kind }) => kind === "service" },
  channel: {
    name: "channelId",
    choices: {
      operation: listNotificationChannels,
      pick: (answer: Answer<"listNotificationChannels">) => answer.channels,
      // One switched off since is still what its own draft was written for.
      choice: (channel: Channel, _page: PageParams, about: unknown, { words }: Reading) =>
        channel.isActive || (about as Broadcast | undefined)?.channelId === channel.id
          ? {
              value: channelValue(channel.kind, channel.id),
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
      // One whose parameters the form cannot ask for is offered only to the draft
      // already saved with it, whose parameters stay.
      choice: (audience: Audience, _page: PageParams, about: unknown, { words }: Reading) =>
        audience.takesParams &&
        audience.key !== WITH_IDENTITY &&
        (about as Broadcast | undefined)?.audience.key !== audience.key
          ? null
          : { value: audience.key, label: audienceName(audience, words) },
    },
  },
  provider: {
    name: "provider",
    required: true,
    errors: ["audience.params"],
    when: ({ audience }) => audience === WITH_IDENTITY,
    choices: {
      operation: listBroadcasts,
      pick: ({ availableAudiences }: Answer<"listBroadcasts">) =>
        availableAudiences.find(({ key }) => key === WITH_IDENTITY)?.paramOptions.provider ?? [],
      choice: ({ value, label }: { value: string; label: string }) => ({ value, label }),
    },
  },
  scheduledAt: { name: "scheduledAt" },
  subject: { name: "subject", when: ({ channelId }) => hasSubject(channelOf(channelId).kind) },
  text: { name: "text" },
  buttons: {
    name: "buttons",
    when: onChat,
    rules: { max: 8 },
    columns: {
      label: { name: "text", required: true },
      "url-or-data": { name: "target", required: true, ltr: true },
    },
  },
  asset: { name: "asset", when: onChat, control: "SETTING_IMAGE", config: () => ({ any: true }) },
};

/** Core takes a service message only with the answer that it sells nothing, and does not keep it. */
const classOf = (values: FormValues) => ({
  class: values.class as Body<"createBroadcast">["class"],
  ...(values.class === "service" ? { confirmService: values.confirmService === true } : {}),
});

/** Where the channels a broadcast goes out on are set up. */
const CHANNELS = "/system/notifications";

const create: FormBinding<Broadcast> = {
  kind: "form",
  fields,
  // As core: left unchosen, it is marketing.
  initial: { class: "marketing", confirmService: false },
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
      ...classOf(values),
      channelId: channelOf(values.channelId).id,
      audience: audienceOf(values),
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
      // Core kept it as a service message only because this was answered.
      confirmService: broadcast.class === "service",
      channelId: channelValue(broadcast.channelKind, broadcast.channelId),
      audience: broadcast.audience.key,
      provider: String((broadcast.audience.params as { provider?: string }).provider ?? ""),
      scheduledAt: broadcast.scheduledAt ?? null,
      ...contentValues(broadcast.content),
    }),
    request: (values, page, broadcast) => ({
      params: { id: page.id ?? broadcast.id },
      body: {
        title: String(values.title ?? "").trim(),
        ...classOf(values),
        channelId: channelOf(values.channelId).id,
        audience: audienceOf(values, broadcast.audience),
        content: contentOf(values, broadcast.content),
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
  answered: ({ stopped }: Answer<"cancelBroadcast">) => ({ count: stopped }),
};

const remove: ConfirmDialogBinding<Listed> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
  after: (_answer: unknown, tools) => tools.go("list"),
};

export const binding: PageBinding = {
  recordName: ({ title }: Broadcast) => title,
  views: { list, detail, form: create },
  actions: {
    "edit-draft": { when: isDraft },
    "set-up-a-channel": { href: () => CHANNELS },
    // A delivery passed over for want of an account has nobody to open.
    "open-the-account": {
      href: ({ userId }: Delivery, _page, { person }) => (userId ? person(userId) : null),
    },
    "test-and-estimate": { when: isDraft },
    "delete-draft": { when: isDraft },
    send: { when: (broadcast: Listed) => isDraft(broadcast) && broadcast.audience.available },
    stop: { when: isUnderway },
    "stop-sending": { when: isUnderway },
  },
  dialogs: {
    preview: { kind: "custom", Component: PreviewDialog },
    send: { kind: "custom", Component: SendDialog },
    message: { kind: "custom", Component: MessageDialog },
    cancel,
    delete: remove,
  },
};
