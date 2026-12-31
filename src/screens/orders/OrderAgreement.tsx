"use client";
import Link from "next/link";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { getUser } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import { usePersonHref } from "@/lib/navigation/usePersonHref";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { nameOf } from "../users/users";
import type { Order } from "./orders";

/** The ways an operator is asked to choose from. Any other is shown as it was written. */
const CHANNELS: readonly string[] = ["phone", "in_person", "email"];

/**
 * What the customer agreed to, how and when. At the checkout they agree to a
 * published document; at the desk an operator writes down which version it was,
 * in their own words, so `agreedTerms` stays empty there.
 */
export function OrderAgreement({ record: order }: { record: Order }) {
  const { offered, reading } = usePage();
  const { locale, words } = reading;
  const personHref = usePersonHref();
  const { agreedTerms, consentAcceptedAt, consentChannel, consentDocVersion } = order;
  const by = order.consentRecordedByUserId;
  const operator = useRecord(
    by && offered(getUser)
      ? {
          operation: getUser,
          params: () => ({ id: by }),
          pick: ({ user }: Answer<"getUser">) => user,
        }
      : undefined,
  ).record;
  const none = words("agreed-none");
  const page = by ? personHref(by) : null;
  const name = operator ? nameOf(operator) : words("agreed-operator");
  const agreed = Boolean(consentAcceptedAt || agreedTerms);

  return (
    <BlockCard>
      <CardContent>
        <FactList
          columns="one"
          items={[
            {
              id: "version",
              label: words("agreed-version"),
              value: agreedTerms ? (
                words("terms", { key: agreedTerms.key, version: agreedTerms.version })
              ) : consentDocVersion ? (
                <bdi>{consentDocVersion}</bdi>
              ) : undefined,
              missingReason: none,
            },
            {
              id: "how",
              label: words("agreed-how"),
              value: consentChannel ? (
                CHANNELS.includes(consentChannel) ? (
                  words(`agreed-channel.${consentChannel}`)
                ) : (
                  <bdi>{consentChannel}</bdi>
                )
              ) : agreed && !order.consentMethod ? (
                words("agreed-self")
              ) : undefined,
              missingReason: none,
            },
            {
              id: "at",
              label: words("agreed-at"),
              value: consentAcceptedAt ? formatDateTime(consentAcceptedAt, { locale }) : undefined,
              missingReason: none,
            },
            ...(by
              ? [
                  {
                    id: "by",
                    label: words("agreed-by"),
                    value: page ? (
                      <Link
                        href={page}
                        className="text-primary-strong focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        <bdi>{name}</bdi>
                      </Link>
                    ) : (
                      <bdi>{name}</bdi>
                    ),
                    missingReason: none,
                  },
                ]
              : []),
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
