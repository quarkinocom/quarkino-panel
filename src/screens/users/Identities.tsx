"use client";
import { Link2 } from "lucide-react";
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
import { unlinkUserIdentity } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import type { User } from "./users";

/** The outside accounts this person signs in with. */
export function Identities({ record: { identities = [] } }: { record: User }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  if (identities.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-identities")}</p>;
  }
  return (
    <ItemGroup separated>
      {identities.map((identity) => (
        <Item key={identity.provider} className="flex-wrap">
          <ItemMedia variant="icon">
            <Link2 aria-hidden />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              <bdi>{identity.label}</bdi>
            </ItemTitle>
            <ItemDescription>
              <bdi>{identity.subject}</bdi>
            </ItemDescription>
          </ItemContent>
          {offered(unlinkUserIdentity) && (
            <ItemActions>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={words("unlink-one", { name: identity.label })}
                onClick={() => tools.open("unlink", identity, identity.label)}
              >
                {words("unlink")}
              </Button>
            </ItemActions>
          )}
        </Item>
      ))}
    </ItemGroup>
  );
}
