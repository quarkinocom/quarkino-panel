"use client";
import * as React from "react";

import { CodeBlock } from "@/components/ui/code-block";
import { usePage } from "@/lib/pages/PageProvider";

import type { Method } from "./shipping";

/** The rules as the server keeps them. The contract does not say what any of them means. */
export function MethodRules({ record: { rules = [] } }: { record: Method }) {
  const { words } = usePage().reading;
  if (rules.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-rules")}</p>;
  }
  return (
    <ol className="flex flex-col gap-4">
      {rules.map(({ type, config }, index) => (
        <li key={index} className="flex flex-col gap-2">
          <bdi className="text-foreground font-medium">{type}</bdi>
          {config && Object.keys(config).length > 0 && (
            <CodeBlock
              code={JSON.stringify(config, null, 2)}
              label={words("rule-settings", { type })}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
