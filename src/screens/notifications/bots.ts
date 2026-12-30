import {
  listChatBotUpdates,
  retryChatBotUpdate,
  settleChatBotUpdate,
} from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { Chip, ColumnBindings, Reading, RowSource } from "@/lib/pages/binding";
import type { PageAction, PageColumn } from "@/lib/pages/schema";

export type Update = Row<"listChatBotUpdates", "updates">;

const TONES: Record<Update["status"], Chip["tone"]> = {
  PENDING: "info",
  HANDLED: "success",
  FAILED: "danger",
  KEPT: "warning",
  UNHANDLED: "warning",
  SETTLED: "neutral",
};
export const BOT_STATUSES = Object.keys(TONES) as Update["status"][];

export const updateStatus = ({ status }: Pick<Update, "status">, { words }: Reading): Chip => ({
  label: words(`bot.${status}`),
  tone: TONES[status],
});

/** Somebody still has to do something about it. */
export const unsettled = ({ status }: Pick<Update, "status">) =>
  status === "FAILED" || status === "KEPT";

/** What a kept payment notice says was paid, or `null` for anything else. */
export const paidOf = ({ detail }: Pick<Update, "detail">, { money }: Reading): string | null =>
  detail?.amountMinor != null && detail.currencyCode
    ? money(detail.amountMinor, detail.currencyCode)
    : null;

export const updateRows: RowSource<Update> = {
  operation: listChatBotUpdates,
  rowId: ({ id }) => id,
  rowName: ({ kind, updateId }) => `${kind} · ${updateId}`,
};

export const UPDATE_COLUMNS: readonly PageColumn[] = [
  { id: "k", label: "words.bot.kind", kind: "code" },
  { id: "s", label: "words.bot.status", kind: "chip" },
  { id: "d", label: "words.bot.detail", kind: "text" },
  { id: "n", label: "words.bot.tries", kind: "num" },
  { id: "at", label: "words.bot.received", kind: "date" },
];

export const updateColumns: ColumnBindings<Update> = {
  k: { value: ({ kind }) => kind },
  s: { value: updateStatus },
  d: {
    value: (update, reading) => {
      const amount = paidOf(update, reading);
      return amount && update.detail?.reference
        ? reading.words("bot.ref", { amount, reference: update.detail.reference })
        : (amount ?? update.reason);
    },
  },
  n: { value: ({ attempts }) => attempts },
  at: { value: ({ receivedAt }) => receivedAt, sort: "receivedAt" },
};

export const UPDATE_ACTIONS: readonly PageAction[] = [
  {
    id: "bot-details",
    label: "words.bot.details",
    icon: "eye",
    operation: listChatBotUpdates,
    to: "dialog:botUpdate",
  },
  {
    id: "bot-retry",
    label: "words.bot.retry",
    icon: "refresh",
    operation: retryChatBotUpdate,
    to: "dialog:botRetry",
  },
  {
    id: "bot-settle",
    label: "words.bot.settle",
    icon: "check",
    operation: settleChatBotUpdate,
    to: "dialog:botSettle",
  },
];
