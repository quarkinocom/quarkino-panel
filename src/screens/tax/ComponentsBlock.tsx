"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Row } from "@/lib/api/shapes";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { percent } from "./percent";

type Rate = Row<"listTaxRates", "rates">;

const HERE = "views.rate.tabs.overview.main.components";

/** The parts a rate is made of, from the rate the page already holds. */
export function ComponentsBlock({ record }: { record: Rate }) {
  const { t, reading } = usePage();
  const { components } = record;
  return (
    <BlockCard>
      <h2 className="text-foreground px-4 pt-4 text-base font-semibold">{t(`${HERE}.title`)}</h2>
      {components.length === 0 ? (
        <p className="text-foreground-muted p-4 text-sm">{reading.words("no-components")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["k", "l", "p", "kd", "c"].map((id) => (
                <TableHead key={id}>{t(`${HERE}.columns.${id}.label`)}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {components.map((part) => (
              <TableRow key={part.key}>
                <TableCell>
                  <Cell kind="code" value={part.key} />
                </TableCell>
                <TableCell>
                  <bdi>{part.label}</bdi>
                </TableCell>
                <TableCell>{percent(part.percent, reading.locale)}</TableCell>
                <TableCell>
                  <Cell
                    kind="chip"
                    // The server leaves the kind out where it is the default, an add-on.
                    value={{
                      label: reading.words(`component.${part.kind ?? "ADD_ON"}`),
                      tone: "info",
                    }}
                  />
                </TableCell>
                <TableCell>
                  <Cell kind="bool" value={part.compound === true} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </BlockCard>
  );
}
