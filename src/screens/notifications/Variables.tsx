"use client";
import { Card, CardContent } from "@/components/ui/card";
import { identifierProps } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

/** What an event's texts may name, written the way a text names it. */
export function VariableList({ names }: { names: readonly string[] }) {
  const { words } = usePage().reading;
  const identifier = identifierProps();
  if (names.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-variables")}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {names.map((name) => (
        <li key={name}>
          <code dir={identifier.dir} className="text-theme-sm text-foreground wrap-anywhere">
            {`{{${name}}}`}
          </code>
        </li>
      ))}
    </ul>
  );
}

export function Variables({ record: { variables } }: { record: { variables: readonly string[] } }) {
  return (
    <Card>
      <CardContent>
        <VariableList names={variables} />
      </CardContent>
    </Card>
  );
}
