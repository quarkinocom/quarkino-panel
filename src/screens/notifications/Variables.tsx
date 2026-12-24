"use client";
import { CardContent } from "@/components/ui/card";
import { identifierProps } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { placeholderOf, variablesOf, type VariableInfo } from "./notifications";

interface Declared {
  variables: readonly string[];
  variableInfo?: readonly VariableInfo[] | null;
}

/** What an event's texts may name, written the way a text names it, with an example of each. */
export function VariableList({ declared }: { declared: Declared }) {
  const { words } = usePage().reading;
  const identifier = identifierProps();
  const variables = variablesOf(declared);
  if (variables.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-variables")}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {variables.map(({ name, example }) => (
        <li key={name} className="flex flex-col gap-0.5">
          <code dir={identifier.dir} className="text-theme-sm text-foreground wrap-anywhere">
            {placeholderOf(name)}
          </code>
          {example && (
            <span dir="auto" className="text-theme-xs text-foreground-subtle wrap-anywhere">
              {words("variable-example", { example })}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Variables({ record }: { record: Declared }) {
  return (
    <BlockCard>
      <CardContent>
        <VariableList declared={record} />
      </CardContent>
    </BlockCard>
  );
}
