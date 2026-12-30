import { useRecord } from "@/lib/pages/PageProvider";

import { nameIn, everyCapability, type Grantable } from "./capabilities";

/** A capability by its name, with the key the backend knows it by under it. */
export function CapabilityName({ capability }: { capability: string }) {
  const { record: listed = [] } = useRecord<readonly Grantable[]>(everyCapability);
  const name = nameIn(listed, capability);
  return (
    <span className="flex flex-col">
      <span className="text-foreground font-medium">{name}</span>
      {name !== capability && (
        // The key reads left to right, and still sits under the name, on the line's start.
        <span dir="ltr" translate="no" className="text-theme-xs text-foreground-muted self-start">
          {capability}
        </span>
      )}
    </span>
  );
}
