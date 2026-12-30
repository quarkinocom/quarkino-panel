import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

/** What a check or a test came to, in words. */
export interface Outcome {
  tone: "success" | "warning" | "danger";
  title: string;
  lines: readonly string[];
  /** The operator's own phone or browser is what is missing, and is set up on their account. */
  toAccount?: boolean;
}

type Trial = Answer<"testNotificationChannel">;

/** A check and a test are answered alike, and both answer 200 when they did not work. */
export function outcomeOf(
  { ok, blockedBy, reason, error, correlationId }: Trial,
  { words }: Reading,
  said: "check" | "test",
): Outcome {
  // What stopped it is the server's own sentence, in the reader's language.
  const why = ok
    ? words(`${said}-ok-body`)
    : blockedBy
      ? error || words(`blocked.${blockedBy}`)
      : words(`reason.${reason ?? "unknown"}`);
  return {
    tone: ok ? "success" : "danger",
    title: words(`${said}-${ok ? "ok" : "bad"}`),
    lines: [
      why,
      ...(!ok && error && !blockedBy ? [error] : []),
      ...(correlationId ? [words("correlation", { id: correlationId })] : []),
    ],
  };
}

export function sentTextOutcome(
  { status, destination, error }: Answer<"testSendNotificationTemplate">,
  { words }: Reading,
): Outcome {
  return status === "QUEUED"
    ? { tone: "success", title: words("queued", { to: destination }), lines: [] }
    : { tone: "danger", title: words("skipped"), lines: [error || words("skipped-body")] };
}
