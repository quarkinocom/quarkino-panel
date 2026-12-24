"use client";
import { BadgePercent } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { listCustomerGroupMemberships } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { Chip } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Groups = Answer<"listCustomerGroupMemberships">;

/** The customer groups this person is in, each leading to its own page. */
export function CustomerGroups() {
  const { reading } = usePage();
  const { words } = reading;
  const {
    record: held,
    error,
    refetch,
  } = useRecord<Groups>({
    operation: listCustomerGroupMemberships,
    params: ({ id }) => ({ userId: id ?? "" }),
  });
  if (!held) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={2} />
    );
  }
  const chipsOf = ({ isDefault, taxExempt }: Groups["groups"][number]): Chip[] => [
    ...(isDefault ? ([{ label: words("default-group"), tone: "neutral" }] satisfies Chip[]) : []),
    ...(taxExempt ? ([{ label: words("tax-exempt"), tone: "info" }] satisfies Chip[]) : []),
  ];
  if (held.groups.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-groups")}</p>;
  }
  return (
    <ItemGroup separated>
      {held.groups.map((group) => (
        <Item key={group.id} className="flex-wrap">
          <ItemMedia variant="icon">
            <BadgePercent aria-hidden />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              <Link
                href={`/commerce/customer-groups/${encodeURIComponent(group.id)}`}
                className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <bdi>{group.name}</bdi>
              </Link>
            </ItemTitle>
            <ItemDescription>
              <bdi dir="ltr" translate="no">
                {group.key}
              </bdi>
            </ItemDescription>
          </ItemContent>
          {(group.isDefault || group.taxExempt) && (
            <ItemActions>
              <Chips chips={chipsOf(group)} />
            </ItemActions>
          )}
        </Item>
      ))}
    </ItemGroup>
  );
}
