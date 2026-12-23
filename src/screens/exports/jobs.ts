import { knownWords } from "@/lib/pages/known-words";
import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Job = NonNullable<Answer<"getExportJob">["job"]>;
export type Listed = Row<"listExportJobs", "jobs">;

type Standing = Pick<Job, "status" | "filePurgedAt" | "expiresAt">;

/** The state a person reads: a ready file whose time is over is gone, not ready. */
export type JobState =
  "queued" | "running" | "previewed" | "ready" | "failed" | "cancelled" | "expired";

/** Whether the work is still going: the page asks again until it is not. */
export const running = (job: Pick<Job, "status">) =>
  job.status === "QUEUED" || job.status === "RUNNING";

export function stateOf(job: Standing): JobState {
  switch (job.status) {
    case "READY":
      return job.filePurgedAt || (job.expiresAt && Date.parse(job.expiresAt) < Date.now())
        ? "expired"
        : "ready";
    case "QUEUED":
      return "queued";
    case "RUNNING":
      return "running";
    case "PREVIEWED":
      return "previewed";
    case "FAILED":
      return "failed";
    default:
      return "cancelled";
  }
}

const TONES: Record<JobState, Chip["tone"]> = {
  queued: "neutral",
  running: "info",
  previewed: "info",
  ready: "success",
  failed: "danger",
  cancelled: "neutral",
  expired: "neutral",
};

export const stateChip = (job: Standing, { words }: Reading): Chip => {
  const state = stateOf(job);
  return { label: words(state), tone: TONES[state] };
};

export const directionChip = (job: Pick<Job, "direction">, { words }: Reading): Chip | null =>
  job.direction
    ? { label: words(job.direction === "IMPORT" ? "import" : "export"), tone: "neutral" }
    : null;

/** The file's name where it has one yet, and the list it is from where it has not. */
export const nameOf = (job: Pick<Job, "fileName" | "definitionKey">) =>
  job.fileName || job.definitionKey || "";

/** Whether a file can still be collected. */
export const collectable = (job: Standing) => stateOf(job) === "ready";

/** The exporters the panel names in both languages. */
export const exporterWords = knownWords("exporter", [
  "system.audit_logs",
  "content.entries",
  "seo.redirects",
  "catalog.prices",
  "people.customers",
  "commerce.orders",
  "commerce.order_lines",
  "inventory.stock_movements",
  "catalog.units",
  "engagement.form_submissions",
]);
