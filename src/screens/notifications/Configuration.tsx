"use client";
import { useTranslations } from "next-intl";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import type { CellValue } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";
import { BlockCard } from "@/lib/pages/block-card";

import { useHasWords } from "./channel-form";
import { useProviderName } from "./providers";
import { fieldLabel, holdsSecret, type Channel } from "./notifications";

/** A value a plugin's own settings hold, where it is one a person can read. */
const readable = (value: unknown): CellValue =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? value
    : null;

/**
 * What the channel is set up with: what every channel has, then what its
 * provider declares. A secret is only said to be there, whatever the answer
 * holds, and a setting nobody declared is not shown: it may be one.
 */
export function Configuration({ record: channel }: { record: Channel }) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const has = useHasWords();
  const providerName = useProviderName();
  const block = blocksOf(config.views.channel!).find(({ id }) => id === "configuration");
  if (block?.type !== "fields") return null;

  const own: Record<string, CellValue> = {
    name: channel.name,
    provider:
      channel.available === false
        ? words("unavailable-provider", { type: channel.type })
        : providerName(channel.type),
    destinations: channel.destinationMatch?.map((label) => ({ label, tone: "neutral" as const })),
    "default-for-its-kind": channel.isDefault,
  };
  const facts = [
    ...block.rows.map(({ id, label, kind }) => ({
      id,
      label: t(label),
      kind,
      value: own[id],
    })),
    ...(channel.configFields ?? []).flatMap(({ name, secret }) =>
      name
        ? [
            {
              id: `config.${name}`,
              label: fieldLabel(name, reading, has),
              kind: "text" as const,
              value: secret
                ? words(holdsSecret(channel.config, name) ? "stored" : "not-stored")
                : readable(channel.config[name]),
            },
          ]
        : [],
    ),
  ];
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={facts.map(({ id, label, kind, value }) => {
            const missing =
              value === null ||
              value === undefined ||
              value === "" ||
              (Array.isArray(value) && value.length === 0);
            return {
              id,
              label,
              value: missing ? undefined : <Cell kind={kind} value={value} />,
              missingReason: tPages("not-set"),
            };
          })}
        />
      </CardContent>
    </BlockCard>
  );
}
