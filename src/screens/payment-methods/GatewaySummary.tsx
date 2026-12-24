"use client";
import { useTranslations } from "next-intl";

import { Alert } from "@/components/ui/alert";
import { FactList } from "@/components/ui/fact-list";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { providerOf, type Method } from "./gateway";
import { useProviders } from "./providers";

/**
 * What a method holds for its gateway, by the names its provider gives them:
 * each credential as set or not set (never its value), and each setting as it
 * was stored.
 */
export function GatewaySummary({ record: method }: { record: Method }) {
  const { config, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const read = useProviders(config);
  const provider = providerOf(read.providers, method.providerKey);
  const stored = method.credentialFields ?? [];
  const settings = method.settings ?? {};

  if (read.loading) return <Skeleton className="h-24 w-full" />;

  // Where the provider declares nothing, the names the server holds are all there is.
  const credentials =
    provider?.credentialFields?.map(({ key, label, required }) => ({ key, label, required })) ??
    stored.map((key) => ({ key, label: key, required: false }));
  const declared = provider?.settingFields ?? [];
  const others = Object.keys(settings).filter((key) => !declared.some((one) => one.key === key));

  const shown = (value: unknown) =>
    value === undefined || value === null || value === "" ? null : typeof value === "boolean" ? (
      words(value ? "setting-yes" : "setting-no")
    ) : typeof value === "object" ? (
      words("setting-kept")
    ) : (
      <bdi className="font-mono wrap-anywhere">{String(value)}</bdi>
    );

  return (
    <div className="flex flex-col gap-5">
      {read.failed && (
        <Alert
          variant="warning"
          title={words("gateway-unread")}
          message={words("summary-unread")}
        />
      )}
      {!method.isOffline && (
        <Alert variant="info" title={words("ip-hint")} message={words("ip-hint-body")} />
      )}
      <section className="flex flex-col gap-2">
        <h3 className="text-theme-sm text-foreground font-medium">
          {words("gateway-credentials")}
        </h3>
        {credentials.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("none-stored")}</p>
        ) : (
          <ItemGroup separated>
            {credentials.map(({ key, label, required }) => {
              const set = stored.includes(key);
              return (
                <Item key={key}>
                  <ItemContent>
                    <ItemTitle>{label}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Chips
                      chips={[
                        set
                          ? { label: words("secret-set"), tone: "success" }
                          : {
                              label: words("secret-not-set"),
                              tone: required ? "warning" : "neutral",
                            },
                      ]}
                    />
                  </ItemActions>
                </Item>
              );
            })}
          </ItemGroup>
        )}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-theme-sm text-foreground font-medium">{words("gateway-settings")}</h3>
        {declared.length + others.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-settings")}</p>
        ) : (
          <FactList
            items={[
              ...declared.map(({ key, label }) => ({
                id: key,
                label,
                value: shown(settings[key]),
                missingReason: tPages("not-set"),
              })),
              ...others.map((key) => ({
                id: key,
                label: key,
                value: shown(settings[key]),
                missingReason: tPages("not-set"),
              })),
            ]}
          />
        )}
      </section>
    </div>
  );
}
