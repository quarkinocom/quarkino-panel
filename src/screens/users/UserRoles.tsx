"use client";
import { ShieldCheck, UserRound } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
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
import {
  listUserRoles,
  replaceUserRoles,
  updateUserRoleGrant,
} from "@/lib/api/generated/quarkino-operations";
import { formatDate } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { nameOf, type HeldRole, type HeldRoles, type User } from "./users";
import { roleName } from "@/screens/roles/system-roles";

/** The roles this person holds and until when, each with its own end date to set. */
export function UserRoles({ record: user }: { record: User }) {
  const { offered, reading, tools } = usePage();
  const { locale, words } = reading;
  const { record: held, error, refetch } = useRecord<HeldRoles>({ operation: listUserRoles });
  if (!held) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={2} />
    );
  }

  const until = ({ expired, expiresAt }: HeldRole) =>
    expiresAt && !expired
      ? words("until", { date: formatDate(expiresAt, { locale }) })
      : words("no-end");

  return (
    <div className="flex flex-col items-start gap-3">
      {held.roles.length === 0 && user.role === "CUSTOMER" ? (
        // A customer holds no role of the panel's: being a customer is the default one.
        <ItemGroup separated className="w-full">
          <Item>
            <ItemMedia variant="icon">
              <UserRound aria-hidden />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{words("customer")}</ItemTitle>
              <ItemDescription>{words("default-role")}</ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>
      ) : held.roles.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("no-roles")}</p>
      ) : (
        <ItemGroup separated className="w-full">
          {held.roles.map((role) => (
            <Item key={role.id} className="flex-wrap">
              <ItemMedia variant="icon">
                <ShieldCheck aria-hidden />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <bdi>{roleName(role, words)}</bdi>
                </ItemTitle>
                {!role.expired && <ItemDescription>{until(role)}</ItemDescription>}
              </ItemContent>
              <ItemActions>
                {role.expired && <Chips chips={[{ label: words("ended"), tone: "warning" }]} />}
                {offered(updateUserRoleGrant) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={words("set-end", { name: roleName(role, words) })}
                    onClick={() => tools.open("grant", role, roleName(role, words))}
                  >
                    {words("end-short")}
                  </Button>
                )}
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
      {offered(replaceUserRoles) && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => tools.open("roles", held, nameOf(user))}
        >
          {words("change-roles")}
        </Button>
      )}
    </div>
  );
}
