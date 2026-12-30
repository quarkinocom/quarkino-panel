"use client";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SectionCard } from "@/lib/pages/block-card";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { missingOf, providerOf, type Method } from "./gateway";
import { useProviders } from "./providers";
import { Registrations } from "./Registrations";

/** What stands between a method and a payer: the fields it lacks, and what its gateway has to be told. */
export function GatewaySetup({ record: method }: { record: Method }) {
  const { config, reading } = usePage();
  const { words } = reading;
  const provider = providerOf(useProviders(config).providers, method.providerKey);
  const missing = missingOf(provider, method);
  return (
    <>
      {missing.length > 0 && (
        <SectionCard title={words("missing")} ruled>
          <ItemGroup separated>
            {missing.map(({ label, place }) => (
              <Item key={place}>
                <ItemContent>
                  <ItemTitle>{label}</ItemTitle>
                  <ItemDescription>
                    <bdi className="font-mono">{place}</bdi>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Chips chips={[{ label: words("missing-required"), tone: "danger" }]} />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </SectionCard>
      )}
      {provider?.registrations?.length ? (
        <SectionCard title={words("register")} ruled>
          <Registrations provider={provider} settings={method.settings} />
        </SectionCard>
      ) : null}
    </>
  );
}
