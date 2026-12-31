"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as React from "react";

import { getUser } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { usePersonHref } from "@/lib/navigation/usePersonHref";
import { fillPath } from "@/lib/pages/schema";
import { knownType, subjectOf, targetOf, verbOf } from "@/screens/audit/activity";

/** The server's actor when nobody did it. */
const SYSTEM = "system";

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
  label,
  target,
}: {
  actor: string;
  action: string;
  /** What the server calls the action, for one the panel has no sentence for. */
  label?: string;
  target: string;
}) {
  const t = useTranslations("screens.audit.words.activity");
  const person = actor && actor !== SYSTEM ? actor : null;
  const name = useActorName(person);
  const personHref = usePersonHref();
  const personPage = person ? personHref(person) : null;
  const { type, id } = target ? targetOf(target) : { type: subjectOf(action), id: null };

  const who = person ? (name ?? t("someone")) : t("system");
  const known = knownType(type);
  const what = known ? t(`target.${known}`) : t("thing");
  const verb = verbOf(action);
  const key = verb ? `verb.${verb}` : label ? "labelled" : "fallback";

  return (
    <>
      {t.rich(key, {
        who,
        what,
        act: label ?? "",
        actor: (chunks) =>
          personPage ? (
            <Link
              href={personPage}
              className="text-foreground focus-visible:outline-ring rounded-mark font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <bdi>{chunks}</bdi>
            </Link>
          ) : (
            <span className="font-medium">{chunks}</span>
          ),
        target: (chunks) =>
          id && known ? (
            <Link
              href={`/system/records/${encodeURIComponent(type)}/${encodeURIComponent(id)}`}
              className="text-primary-strong decoration-border-strong focus-visible:outline-ring rounded-mark underline underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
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
