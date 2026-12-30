import { isAppError } from "@/lib/api/app-error";
import type { Answer } from "@/lib/api/shapes";
import { formatBytes } from "@/lib/format";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Status = Answer<"getStorageStatus">;
export type Place = Status["locations"][number];
export type Location = Answer<"listStorageLocations">["locations"][number];
export type Migration = Answer<"getStorageMigration">["migration"];
export type Tested = Answer<"testStorageLocation">;

/** The kinds of stored object the core names (`STORED_OBJECT_TABLES`); another is shown by its key. */
export const KINDS = [
  "assets",
  "upload_grants",
  "transfer_jobs",
  "data_export_requests",
  "legal_document_renders",
] as const;

/** What a kind of stored object is called, in the operator's words. */
export const kindName = (kind: string, { words }: Reading) =>
  (KINDS as readonly string[]).includes(kind) ? words(`kinds.${kind}`) : kind;

/** How many stored objects name this location, every kind together. */
export const objectsAt = (place: Pick<Place, "objects">) =>
  Object.values(place.objects).reduce((sum, count) => sum + count, 0);

/** The rows that record no location yet, every kind together. */
export const unrecordedRows = (status: Status) =>
  Object.values(status.unrecorded).reduce((sum, count) => sum + count, 0);

export type Role = "active" | "private" | "fallback" | "mirror";

/** What the instance points at this location for. */
export function rolesOf(name: string, status: Status): Role[] {
  return [
    status.activeLocation === name && ("active" as const),
    status.privateLocation === name && ("private" as const),
    status.fallbackLocation === name && ("fallback" as const),
    status.mirrorLocation === name && ("mirror" as const),
  ].filter((role): role is Role => role !== false);
}

/** Still queued or moving. */
export const live = ({ status }: Pick<Migration, "status">) =>
  status === "QUEUED" || status === "RUNNING";

/** Worth asking about again: moving, or its source's copies being removed. */
export const watching = (migration: Migration) =>
  live(migration) || (migration.sourceDeleteRequestedAt !== null && !migration.sourceDeletedAt);

/** Over, however it ended, and it moved files rather than counting them. */
export const moved = (migration: Migration) => !migration.dryRun && !live(migration);

/** Whether the source's copies may be asked to go: once, after any end of a move. */
export const clearable = (migration: Migration) =>
  moved(migration) && !migration.sourceDeleteRequestedAt;

/** Long enough in the queue to wonder whether anything reads it. */
const STUCK_AFTER = 3 * 60_000;
export const stuck = ({ status, createdAt }: Migration, now = Date.now()) =>
  status === "QUEUED" && now - Date.parse(createdAt) > STUCK_AFTER;

const TONES = {
  QUEUED: "neutral",
  RUNNING: "progress",
  COMPLETED: "success",
  FAILED: "danger",
  CANCELLED: "warning",
} as const satisfies Record<Migration["status"], Chip["tone"]>;

export const statusChip = ({ status }: Pick<Migration, "status">, { words }: Reading): Chip => ({
  label: words(`status.${status}`),
  tone: TONES[status],
});

/** Counting, moving, or moving and then switching to the target. */
export const purposeChip = (
  { dryRun, activate }: Pick<Migration, "dryRun" | "activate">,
  { words }: Reading,
): Chip =>
  dryRun
    ? { label: words("purpose.count"), tone: "info" }
    : activate
      ? { label: words("purpose.switch"), tone: "neutral" }
      : { label: words("purpose.move"), tone: "neutral" };

/**
 * Bytes, which the server sends as a decimal string because they can pass
 * 2^53. A size is read to one decimal place, which a double holds whole far
 * past that; a string that is not a count is shown as it came.
 */
export function bytesOf(decimal: string, locale: string): string {
  if (!/^\d+$/.test(decimal)) return decimal;
  const value = Number(decimal);
  return Number.isFinite(value) ? formatBytes(value, { locale }) : decimal;
}

/** The refusal an operator acting for one organisation meets: storage is the whole instance's. */
export const instanceOnly = (error: unknown) =>
  isAppError(error) && error.key === "storage.instance_only";

/** How the core spells a location's name: lower case, digits and underscores, from a letter. */
export const LOCATION_NAME = /^[a-z][a-z0-9_]{0,30}$/;
