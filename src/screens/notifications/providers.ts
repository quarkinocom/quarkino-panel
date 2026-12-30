"use client";
import { listNotificationProviders } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";

type Catalogue = Answer<"listNotificationProviders">;
type Provider = Catalogue["channels"][number]["providers"][number];

/**
 * What each provider is called, in the core's own words: a channel and a
 * delivery answer its code alone. One whose module is not installed is not
 * among them, and keeps its code.
 */
export const providerNames: ChoiceSource = {
  operation: listNotificationProviders,
  pick: ({ channels }: Catalogue) => channels.flatMap(({ providers }) => providers),
  choice: ({ type, localizedLabel }: Provider) => ({ value: type, label: localizedLabel }),
};

const ASKED = [{ id: "provider", choices: providerNames }];

/** A provider's name, for the parts a table does not draw. */
export function useProviderName(): (type: string) => string {
  const { byId } = useChoices(ASKED);
  return (type) => byId.provider!.find(({ value }) => value === type)?.label ?? type;
}
