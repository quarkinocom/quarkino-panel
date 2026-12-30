import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

import { knownType, subjectOf, verbOf } from "./activity";

export type Entry = Row<"listAuditLogs", "logs">;
/** One entry read by its id, which adds the organisation it was recorded in. */
export type FullEntry = Answer<"getAuditLog">["log"];
export type Visit = Row<"listSupportVisits", "visits">;
export type Act = Row<"getSupportVisit", "actions">;
export type VisitPage = Answer<"getSupportVisit">;

type Who = Entry["actor"];

/** A person as a cell: who they are, or what stands where a person would. */
export const whoIs = (actor: Who, id: string | null | undefined, { words }: Reading) =>
  actor
    ? // An erased account's name is the server's English stand-in; the panel says it.
      actor.deleted
      ? words("erased")
      : actor.displayName
    : id
      ? id
      : words("system");

/** What was done, as a word: the verb's name, or "change" for one the panel has none for. */
export const actOf = (action: string, { words }: Reading) => {
  const verb = verbOf(action);
  return verb ? words(`activity.act.${verb}`) : words("activity.change");
};

/** What it was done to: the record type's word, or its code where the panel has none. */
export const kindOf = (type: string | null | undefined, action: string, { words }: Reading) => {
  const known = knownType(type ?? subjectOf(action));
  return known ? words(`activity.target.${known}`) : (type ?? words("activity.thing"));
};

/** The marks a row carries: an erased account, and an act done in somebody's place. */
export const marksOf = (entry: Entry, { words }: Reading): Chip[] => [
  ...(entry.actor?.deleted ? [{ label: words("erased"), tone: "neutral" } as const] : []),
  ...(entry.impersonator ? [{ label: words("in-visit"), tone: "warning" } as const] : []),
];

/** A payload that says something, as text; an empty one is nothing. */
export function detailsOf(metadata: unknown): string | null {
  if (metadata === null || metadata === undefined) return null;
  if (typeof metadata === "object" && Object.keys(metadata as object).length === 0) return null;
  return JSON.stringify(metadata, null, 2);
}

/** Whether a row names who did it, so the log can be narrowed to them. */
export const hasActor = (entry: Entry): boolean => Boolean(entry.actorId);

/** What an entry recorded beside itself, by name. Its shape is the action's own. */
export const recordedOf = (metadata: unknown): Readonly<Record<string, unknown>> =>
  typeof metadata === "object" && metadata !== null && !Array.isArray(metadata)
    ? (metadata as Record<string, unknown>)
    : {};
