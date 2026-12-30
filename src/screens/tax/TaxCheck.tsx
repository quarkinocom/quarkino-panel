"use client";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { getCustomerTaxProfile, getUser, listUsers } from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { BlockCard, SectionCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { PageBlock } from "@/lib/pages/schema";

import { userOption } from "../users/pick";
import {
  buyerOf,
  checkFields,
  checkRequest,
  evidenceOf,
  placeOf,
  pricesOf,
  rateOf,
  treatmentChip,
  type Resolved,
} from "./check-fields";
import { config } from "./config";

type User = Answer<"getUser">["user"];

const drawn = (() => {
  const { hub } = config.views;
  const blocks: readonly PageBlock[] =
    hub?.kind === "blocks" ? hub.tabs.flatMap(({ main }) => main) : [];
  return blocks.find((block) => block.type === "form");
})();

function Resolution({ answer }: { answer: Resolved }) {
  const { reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const row = (id: string, value: React.ReactNode, missing: string) => ({
    id,
    label: words(id),
    value: value ?? undefined,
    missingReason: missing,
  });
  return (
    <>
      <FactList
        items={[
          row("treatment-label", <Cell kind="chip" value={treatmentChip(answer, reading)} />, ""),
          row("zero-rated", <Cell kind="bool" value={answer.treatment.zeroRated} />, ""),
          row("destination-rate", rateOf(answer, reading), words("no-rate")),
          row("place", placeOf(answer, reading), words("no-place")),
          row("evidence", evidenceOf(answer, reading), words("evidence-none")),
          row("prices", pricesOf(answer, reading), tPages("not-set")),
          row("buyer", buyerOf(answer, reading), words("buyer-none")),
        ]}
      />
      <p className="text-theme-sm text-foreground-muted mt-4">{words("answer-note")}</p>
    </>
  );
}

/**
 * What would be charged: the checkout's own working-out, asked with an address and
 * a customer. A question changes nothing, so it is asked beside the page's own reads.
 */
export function TaxCheck() {
  const { offered, reading, runElsewhere, t } = usePage();
  const { words } = reading;
  const api = useApi();
  const asked = useSearchParams().get("userId");
  // In one organisation of several a customer is one of its own people: the accounts
  // are read by the instance alone.
  const ownPeople = runElsewhere(getCustomerTaxProfile);
  const readsUser = asked !== null && !ownPeople && offered(getUser) && offered(listUsers);
  const { record: user, isPending } = useRecord<User>(
    readsUser
      ? {
          operation: getUser,
          params: () => ({ id: asked }),
          pick: ({ user }: Answer<"getUser">) => user,
        }
      : undefined,
  );
  const [answer, setAnswer] = React.useState<Resolved | null>(null);
  if (!drawn || drawn.type !== "form" || !drawn.submit) return null;
  // The field opens on the customer the address names, once it is known what they are called.
  if (readsUser && isPending) return null;
  const chosen = user && userOption(user as Parameters<typeof userOption>[0]);
  const { user: who, ...others } = checkFields(ownPeople);
  const bindings = {
    ...others,
    user: {
      ...who!,
      choices: {
        ...who!.choices!,
        search: { ...who!.choices!.search, chosen: () => chosen ?? null },
      },
    },
  };
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <BlockCard className="min-w-0 xl:flex-1">
        <CardContent>
          <PageForm
            groups={[{ id: "check", fields: drawn.fields }]}
            bindings={bindings}
            initial={{ supplyKind: "PHYSICAL", ...(chosen && { userId: chosen.value }) }}
            submitLabel={t(drawn.submit.label)}
            successMessage={words("answer")}
            onSubmit={async (values) => {
              setAnswer(null);
              setAnswer(await api.request<Resolved>(checkRequest(values)));
            }}
          />
        </CardContent>
      </BlockCard>
      <div className="min-w-0 xl:flex-1" aria-live="polite">
        <SectionCard title={words("answer")}>
          {answer ? (
            <Resolution answer={answer} />
          ) : (
            <p className="text-theme-sm text-foreground-muted">{words("answer-first")}</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
