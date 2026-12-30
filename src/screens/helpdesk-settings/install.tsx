"use client";
import { ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { CopyableValue } from "@/components/ui/copyable-value";
import { FactList } from "@/components/ui/fact-list";
import { useBackendAddress } from "@/lib/api/react/backend-address";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";

import type { Opened } from "./widgets";

/** The core's own example of a page that talks to a widget. */
const EXAMPLE =
  "https://github.com/quarkinocom/quarkino-core/tree/main/docs/helpdesk/widget-example";

/** What a site has to be told: which widget, and where it answers. */
export function Install({ record }: { record: Opened }) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const address = useBackendAddress();
  const block = blocksOf(config.views.widget!).find(({ id }) => id === "what-the-site-needs");
  if (block?.type !== "list") return null;
  const values: Record<string, { value: string | null; copied: string }> = {
    "widget-key": { value: record.key, copied: words("key-copied") },
    "api-address": { value: address, copied: words("address-copied") },
  };
  const example = block.items.find(({ id }) => id === "example-of-using-the-api");
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">
        <FactList
          items={block.items.flatMap(({ id, label, action }) => {
            const one = values[id];
            if (!one) return [];
            return {
              id,
              label: t(label),
              value: one.value && (
                <CopyableValue
                  value={one.value}
                  copyLabel={`${action ? t(action.label) : ""}: ${t(label)}`}
                  copiedLabel={one.copied}
                />
              ),
              missingReason: words("no-address"),
            };
          })}
        />
        {example && (
          <Button asChild variant="outline" size="sm" className="self-start">
            <a href={EXAMPLE} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              {t(example.label)}
            </a>
          </Button>
        )}
      </CardContent>
    </BlockCard>
  );
}

/** How the secret is used, for whoever sets the site up. */
export function SigningNote() {
  const { words } = usePage().reading;
  return <p className="text-theme-sm text-foreground-muted leading-prose">{words("signing")}</p>;
}
