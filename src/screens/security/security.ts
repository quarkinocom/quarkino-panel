import type { StatusTone } from "@/components/ui/status-chip";
import { listIpBlocks, listLoginAttempts } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { Chip, ColumnBindings, Reading, RowSource } from "@/lib/pages/binding";
import type { PageAction, PageColumn } from "@/lib/pages/schema";

export type Block = Answer<"listIpBlocks">["ipBlocks"][number];
export type Attempt = Answer<"listLoginAttempts">["items"][number];
export type Overview = Answer<"getIpBlockOverview">;
export type Policies = Answer<"listSensitiveActions">;

/** A block of every action; any other closes that one alone. */
export const EVERY_ACTION = "*";

/** A single address is kept hashed, so only a range has anything to be called by. */
export const targetOf = ({ cidr }: Pick<Block, "cidr">, { words }: Reading): string =>
  cidr || words("hashed");

export type BlockState = "active" | "lifted" | "ended";

export const stateOf = (
  { liftedAt, expiresAt }: Pick<Block, "liftedAt" | "expiresAt">,
  now = Date.now(),
): BlockState => {
  if (liftedAt) return "lifted";
  return Date.parse(expiresAt) > now ? "active" : "ended";
};

const STATE_TONES: Record<BlockState, StatusTone> = {
  active: "danger",
  lifted: "success",
  ended: "neutral",
};

export const stateChip = (block: Block, { words }: Reading): Chip => {
  const state = stateOf(block);
  return { label: words(state), tone: STATE_TONES[state] };
};

export const makerChip = ({ createdByKind, actor }: Block, { words }: Reading): Chip =>
  createdByKind === "SYSTEM"
    ? { label: words("system"), tone: "neutral" }
    : { label: actor?.displayName ?? words("operator"), tone: "info" };

/** The values the backend records today. A new one is shown as it came. */
const FAILURES = new Set([
  "bad_password",
  "unknown_account",
  "inactive",
  "twofa_failed",
  "locked",
  "rate_limited",
  "expired",
  "twofa_required",
  "risk_challenged",
  "risk_challenge_failed",
  "challenge_reused",
  "otp_failed",
]);
/** Not a refusal: the door is waiting for one thing more. */
const WAITING = new Set(["twofa_required", "risk_challenged"]);
const SIGNALS = new Set(["new_ip", "new_device", "failure_run"]);

export function resultChip({ success, failureReason }: Attempt, { words }: Reading): Chip {
  if (success) return { label: words("succeeded"), tone: "success" };
  if (!failureReason) return { label: words("failed"), tone: "danger" };
  return {
    label: FAILURES.has(failureReason) ? words(`failure.${failureReason}`) : failureReason,
    tone: WAITING.has(failureReason) ? "info" : "danger",
  };
}

export const signalChips = ({ signals = [] }: Attempt, { words }: Reading): Chip[] =>
  signals.map((signal) => ({
    label: SIGNALS.has(signal) ? words(`signal.${signal}`) : signal,
    // The other two happen to anybody with a new phone.
    tone: signal === "failure_run" ? "danger" : "neutral",
  }));

export const whereOf = ({ context }: Attempt, { words }: Reading): string =>
  context === "admin" || context === "customer" ? words(context) : context;

/** Minutes as the largest unit that says them exactly. */
export function lengthOf(minutes: number, { words }: Reading): string {
  if (minutes >= 1440 && minutes % 1440 === 0) return words("days", { count: minutes / 1440 });
  if (minutes >= 60 && minutes % 60 === 0) return words("hours", { count: minutes / 60 });
  return words("minutes", { count: minutes });
}

/** Whether today stands out: a quiet week makes one block no news. */
export const isSurge = ({ createdToday, weeklyDailyAverage }: Overview): boolean =>
  createdToday >= 3 && createdToday >= 2 * weeklyDailyAverage;

/** An attempt has no id of its own. */
const attemptId = ({ at, email, ipAddress, method }: Attempt) =>
  [at, email, ipAddress, method].join("|");

export const ATTEMPTS: RowSource<Attempt> = {
  operation: listLoginAttempts,
  rowId: attemptId,
  rowName: ({ email }) => email,
};

export const FAILED: RowSource<Attempt> = {
  ...ATTEMPTS,
  query: () => ({ filters: { success: "false" } }),
};

export const FAILED_COLUMNS: readonly PageColumn[] = [
  { id: "e", label: "words.email", kind: "code" },
  { id: "r", label: "words.reason", kind: "chip" },
  { id: "ip", label: "words.address", kind: "code" },
  { id: "at", label: "words.when", kind: "date" },
];

export const FAILED_CELLS: ColumnBindings<Attempt> = {
  e: { value: ({ email }) => email },
  r: { value: resultChip },
  ip: { value: ({ ipAddress }) => ipAddress },
  at: { value: ({ at }) => at },
};

/** The two things done with one attempt, as the attempts page has them. */
export const attemptActions = (actions: readonly PageAction[] = []): readonly PageAction[] =>
  actions.filter(({ to }) => to?.startsWith("dialog:"));

export const ENDING: RowSource<Block> = {
  operation: listIpBlocks,
  query: () => ({ sort: [{ field: "expiresAt", dir: "asc" }] }),
  rowId: ({ id }) => id,
  rowName: targetOf,
  rowParams: ({ id }) => ({ id }),
};

/** The sensitive actions the panel names in both languages; any other keeps the server's label. */
const SENSITIVE: ReadonlySet<string> = new Set([
  "auth.sign_in",
  "auth.otp_request",
  "auth.otp_verify",
  "auth.password_reset",
  "commerce.payment_attempt",
  "media.public_upload",
  "engagement.form_submission",
  "engagement.reaction",
]);

/** How a person signs in, as the panel names it; an unknown way keeps its code. */
const METHODS: ReadonlySet<string> = new Set([
  "password",
  "google",
  "otp",
  "totp",
  "recovery",
  "webauthn",
  "email_code",
]);

type Words = (key: string) => string;

export const sensitiveLabel = (key: string, label: string, words: Words) =>
  SENSITIVE.has(key) ? words(`sensitive.${key}`) : label;

export const methodLabel = (method: string, words: Words) =>
  METHODS.has(method) ? words(`how.${method}`) : method;
