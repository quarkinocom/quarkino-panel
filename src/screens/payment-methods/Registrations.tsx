"use client";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";

import { returnDomain, type Provider } from "./gateway";

/**
 * What the shop gives the gateway before it works, a line for each. No call says
 * what this server's address is, so the line says whom to ask.
 */
export function Registrations({
  provider,
  settings,
}: {
  provider: Provider;
  settings: Record<string, unknown> | undefined;
}) {
  const { words } = usePage().reading;
  const lines = (provider.registrations ?? []).map((one) => {
    if (one === "server_ip")
      return { one, title: words("register-server-ip"), how: words("register-server-ip-how") };
    if (one === "callback_domain")
      return {
        one,
        title: words("register-domain"),
        how: returnDomain(settings) ?? words("register-domain-how"),
      };
    return { one, title: one, how: null };
  });
  return (
    <ItemGroup separated aria-label={words("register")}>
      {lines.map(({ one, title, how }) => (
        <Item key={one}>
          <ItemContent>
            <ItemTitle>{title}</ItemTitle>
            {how && (
              <ItemDescription>
                <bdi>{how}</bdi>
              </ItemDescription>
            )}
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
