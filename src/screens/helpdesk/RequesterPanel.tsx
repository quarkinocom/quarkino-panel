"use client";
import Link from "next/link";

import { FactList } from "@/components/ui/fact-list";
import { StatusChip } from "@/components/ui/status-chip";
import { formatLanguage, formatNumber } from "@/lib/format";
import { SectionCard } from "@/lib/pages/block-card";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { usePersonHref } from "@/lib/navigation/usePersonHref";

import type { Opened } from "./desk";

const TONE = { account: "success", site: "info", typed: "warning" } as const;

/** Who is writing, as this conversation holds them, and who vouches for it. */
export function RequesterFacts({ opened }: { opened: Opened }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const person = usePersonHref();
  const { requester } = opened;
  const typed = requester.identity === "typed";
  // What was typed is not the account's, though a sign-in may have linked the two.
  const href = requester.userId && !typed ? person(requester.userId) : null;
  const name = requester.name && <bdi>{requester.name}</bdi>;
  return (
    <div className="flex flex-col gap-4">
      <FactList
        layout="aligned"
        items={[
          {
            id: "identity",
            label: words("identity"),
            value: (
              <StatusChip tone={TONE[requester.identity]} size="sm">
                {words(`identity-${requester.identity}`)}
              </StatusChip>
            ),
            missingReason: words("not-given"),
          },
          {
            id: "name",
            label: words("name"),
            value:
              name && href ? (
                <Link href={href} className="hover:underline">
                  {name}
                </Link>
              ) : (
                name
              ),
            missingReason: words("not-given"),
            missingShown: words("visitor-unnamed"),
          },
          {
            id: "email",
            label: words("email"),
            value: requester.email && <bdi dir="ltr">{requester.email}</bdi>,
            missingReason: words("no-address"),
            missingShown: words("no-address"),
          },
          ...(requester.phone
            ? [
                {
                  id: "phone",
                  label: words("phone"),
                  value: <bdi dir="ltr">{requester.phone}</bdi>,
                  missingReason: words("not-given"),
                },
              ]
            : []),
          ...(requester.locale
            ? [
                {
                  id: "language",
                  label: words("language"),
                  value: formatLanguage(requester.locale, { locale }),
                  missingReason: words("not-given"),
                },
              ]
            : []),
          {
            id: "others",
            label: words("other-conversations"),
            value: formatNumber(requester.previousCount, { locale }),
            missingReason: words("not-given"),
          },
        ]}
      />
      {typed && (
        <Note tone="warning">
          <strong className="block">{words("not-verified")}</strong>
          {words("not-verified-body")}
        </Note>
      )}
    </div>
  );
}

export function RequesterPanel({ opened }: { opened: Opened }) {
  const { reading } = usePage();
  return (
    <SectionCard title={reading.words("requester")}>
      <RequesterFacts opened={opened} />
    </SectionCard>
  );
}
