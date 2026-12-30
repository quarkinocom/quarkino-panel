"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { formatNumber } from "@/lib/format";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { useProvider } from "./lists";
import type { Carrier } from "./shipping";

/** What the connection was told in the clear, in its own words. */
export function CarrierSettings({ record: { settings = {} } }: { record: Carrier }) {
  const { locale, words } = usePage().reading;
  const tPages = useTranslations("pages");
  const entries = Object.entries(settings);
  if (entries.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-settings")}</p>;
  }
  return (
    <Card>
      <CardContent>
        <FactList
          items={entries.map(([key, value]) => ({
            id: key,
            label: key,
            value:
              typeof value === "boolean" ? (
                words(value ? "setting-yes" : "setting-no")
              ) : typeof value === "number" ? (
                formatNumber(value, { locale })
              ) : value !== null && typeof value === "object" ? (
                words("setting-kept")
              ) : (
                <bdi className="font-mono wrap-anywhere">{String(value ?? "")}</bdi>
              ),
            missingReason: tPages("not-set"),
          }))}
        />
      </CardContent>
    </Card>
  );
}

/** The names of the secrets that are set. Their values never come back. */
export function CarrierSecrets({ record: { credentialFields, providerKey } }: { record: Carrier }) {
  const { words } = usePage().reading;
  const { provider } = useProvider(providerKey);
  if (credentialFields.length === 0) {
    // The one connection the server comes with. What another takes, its module knows.
    const none = providerKey === "manual" ? "manual-secrets" : "no-secrets";
    return <p className="text-theme-sm text-foreground-muted">{words(none)}</p>;
  }
  return (
    <ItemGroup separated>
      {credentialFields.map((name) => (
        <Item key={name}>
          <ItemContent>
            <ItemTitle>
              <bdi>
                {provider?.credentialFields?.find(({ key }) => key === name)?.label ?? name}
              </bdi>
            </ItemTitle>
          </ItemContent>
          <ItemActions>
            <Chips chips={[{ label: words("secret-set"), tone: "success" }]} />
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
