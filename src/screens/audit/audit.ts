import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, FieldChoice, Reading } from "@/lib/pages/binding";

import { knownType, knownTypes, subjectOf, verbOf } from "./activity";

export type Entry = Row<"listAuditLogs", "logs">;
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

/** What it was done to, as a word: the record type's, or "a record". */
export const kindOf = (type: string | null | undefined, action: string, { words }: Reading) => {
  const known = knownType(type ?? subjectOf(action));
  return known ? words(`activity.target.${known}`) : words("activity.thing");
};

/** The marks a row carries. Only an erased account is told by the list itself. */
export const marksOf = (entry: Entry, { words }: Reading): Chip[] =>
  entry.actor?.deleted ? [{ label: words("erased"), tone: "neutral" }] : [];

/** A payload that says something, as text; an empty one is nothing. */
export function detailsOf(metadata: unknown): string | null {
  if (metadata === null || metadata === undefined) return null;
  if (typeof metadata === "object" && Object.keys(metadata as object).length === 0) return null;
  return JSON.stringify(metadata, null, 2);
}

/** The record types the panel names, as a filter offers them: by their words, in order. */
export const typeChoices = ({ words, locale }: Reading): FieldChoice[] =>
  knownTypes()
    .map((type) => ({ value: type, label: words(`activity.target.${type}`) }))
    .toSorted((a, b) => a.label.localeCompare(b.label, locale));

/** Whether a row names who did it, so the log can be narrowed to them. */
export const hasActor = (entry: Entry): boolean => Boolean(entry.actorId);
