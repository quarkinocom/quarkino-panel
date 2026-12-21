import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

/** What a check or a test came to, in words. */
export interface Outcome {
  tone: "success" | "warning" | "danger";
  title: string;
  lines: readonly string[];
}

type Trial = Answer<"testNotificationChannel">;

/** A check and a test are answered alike, and both answer 200 when they did not work. */
export function outcomeOf(
  { ok, blockedBy, reason, error, correlationId }: Trial,
  { words }: Reading,
  said: "check" | "test",
): Outcome {
  const why = ok
    ? words(`${said}-ok-body`)
    : // What stopped it says more than what went wrong after.
      blockedBy
      ? words(`blocked.${blockedBy}`)
      : words(`reason.${reason ?? "unknown"}`);
  return {
    tone: ok ? "success" : "danger",
    title: words(`${said}-${ok ? "ok" : "bad"}`),
    lines: [
      why,
      ...(!ok && error ? [error] : []),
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
