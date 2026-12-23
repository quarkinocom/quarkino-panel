"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as React from "react";

import { getUser } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { fillPath } from "@/lib/pages/schema";

const WORD = /^[a-z0-9_]+$/;
/** The server's actor when nobody did it. */
const SYSTEM = "system";

/**
 * The verb an action ends in, under the one name the messages keep for it.
 * An audit action is `<subject>.<verb>`, and the verbs were written in two
 * tenses and a few synonyms over the years.
 */
const VERB: Readonly<Record<string, string>> = {
  created: "create",
  add: "create",
  added: "create",
  updated: "update",
  edited: "update",
  change: "update",
  deleted: "delete",
  force_deleted: "delete",
  restored: "restore",
  published: "publish",
  status_changed: "status_change",
  enabled: "enable",
  activate: "enable",
  disabled: "disable",
  deactivate: "disable",
  applied: "apply",
  moderated: "moderate",
  revoked: "revoke",
  removed: "remove",
  approved: "approve",
  rejected: "reject",
  cancelled: "cancel",
  completed: "complete",
  confirmed: "confirm",
  opened: "open",
  uploaded: "upload",
  downloaded: "download",
  sent: "send",
  assigned: "assign",
  tested: "test",
  started: "start",
  reported: "report",
};

const verbOf = (action: string) => {
  const last = action.split(".").at(-1) ?? "";
  return VERB[last] ?? last;
};

/** `type:id`, or a bare type for an act on something with no id of its own. */
export function targetOf(target: string): { type: string; id: string | null } {
  const at = target.indexOf(":");
  return at < 0
    ? { type: target, id: null }
    : { type: target.slice(0, at), id: target.slice(at + 1) || null };
}

type Person = Answer<"getUser">["user"];

/** A person's name as the panel shows it, or null when the record has none to give. */
export function nameOf(user: Partial<Person> | undefined): string | null {
  if (!user) return null;
  const full = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return full || user.email || null;
}

/** Who did it: named when their account can be read, and otherwise said plainly. */
function useActorName(id: string | null): string | null {
  const { data } = useDetail<Answer<"getUser">>(
    "dashboard-actor",
    fillPath(getUser.path, { id: id ?? "" }),
    id ?? "",
    { enabled: id !== null, staleTime: 5 * 60_000, retry: false },
  );
  return nameOf(data?.user);
}

/**
 * One event of the activity feed, as a sentence: who did what, to what.
 *
 * The feed sends an account id, an action key and `type:id`, none of which is
 * for reading. The actor is looked up and named, the action is a sentence the
 * panel has for its verb, and the target is the word for its type, linked to
 * that record's history. Ids are never shown; a verb or a type the panel has
 * no word for reads as a change to a record.
 */
export function ActivityLine({
  actor,
  action,
  target,
}: {
  actor: string;
  action: string;
  target: string;
}) {
  const t = useTranslations("screens.dashboard.activity");
  const person = actor && actor !== SYSTEM ? actor : null;
  const name = useActorName(person);
  // With no target the action's own subject says what it was done to.
  const { type, id } = target ? targetOf(target) : { type: action.split(".")[0] ?? "", id: null };

  const who = person ? (name ?? t("someone")) : t("system");
  const what = WORD.test(type) && t.has(`target.${type}`) ? t(`target.${type}`) : t("thing");
  const verb = verbOf(action);
  const key = WORD.test(verb) && t.has(`verb.${verb}`) ? `verb.${verb}` : "fallback";

  return (
    <>
      {t.rich(key, {
        who,
        what,
        actor: (chunks) =>
          person ? (
            <Link
              href={`/people/users/${encodeURIComponent(person)}`}
              className="text-foreground focus-visible:outline-ring rounded-mark font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <bdi>{chunks}</bdi>
            </Link>
          ) : (
            <span className="font-medium">{chunks}</span>
          ),
        target: (chunks) =>
          id && WORD.test(type) ? (
            <Link
              href={`/system/records/${encodeURIComponent(type)}/${encodeURIComponent(id)}`}
              className="text-primary-strong focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {chunks}
            </Link>
          ) : (
            <>{chunks}</>
          ),
      })}
    </>
  );
}
