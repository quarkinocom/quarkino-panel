import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Entry = Row<"listAuditLogs", "logs">;
export type Visit = Row<"listSupportVisits", "visits">;
export type Act = Row<"getSupportVisit", "actions">;
export type VisitPage = Answer<"getSupportVisit">;

type Who = Entry["actor"];

/** A person as a cell: who they are, or what stands where a person would. */
export const whoIs = (actor: Who, id: string | null | undefined, { words }: Reading) =>
  actor ? actor.displayName : id ? id : words("system");

/** The marks a row carries. Only an erased account is told by the list itself. */
export const marksOf = (entry: Entry, { words }: Reading): Chip[] =>
  entry.actor?.deleted ? [{ label: words("erased"), tone: "neutral" }] : [];

/** A payload that says something, as text; an empty one is nothing. */
export function detailsOf(metadata: unknown): string | null {
  if (metadata === null || metadata === undefined) return null;
  if (typeof metadata === "object" && Object.keys(metadata as object).length === 0) return null;
  return JSON.stringify(metadata, null, 2);
}
