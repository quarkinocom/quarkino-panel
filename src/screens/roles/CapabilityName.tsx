import type { Reading } from "@/lib/pages/binding";

import { nameOf } from "./capabilities";

/** A capability by its name, with the key the backend knows it by under it. */
export function CapabilityName({ capability, reading }: { capability: string; reading: Reading }) {
  const name = nameOf(capability, reading);
  return (
    <span className="flex flex-col">
      <span className="text-foreground font-medium">{name}</span>
      {name !== capability && (
        <span dir="ltr" translate="no" className="text-theme-xs text-foreground-muted text-start">
          {capability}
        </span>
      )}
    </span>
  );
}
