"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { ActionMenu } from "@/lib/pages/actions";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { NO_SUBJECT, usePage } from "@/lib/pages/PageProvider";

import { quotable, RATE_ACTIONS, rateName, type Method, type Rate } from "./shipping";
import { useNames, useRatesOf } from "./use-rates";

const NONE: readonly Rate[] = [];

/** What this method costs in each zone that has a rate for it. */
export function MethodRates({ record: { id } }: { record: Method }) {
  const { reading, t } = usePage();
  const { money, words } = reading;
  const tPages = useTranslations("pages");
  const { data, error, refetch } = useRatesOf(id);
  const rates = data?.rates ?? NONE;
  const names = useNames(rates);
  if (!data) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  const label = t("views.method.tabs.rates.main.fee-in-each-zone.title");
  return (
    <div className="flex flex-col gap-3">
      {rates.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("no-method-rates")}</p>
      ) : (
        <TableScroll label={label} pinFirstColumn framed>
          <Table>
            <TableCaption visuallyHidden>{label}</TableCaption>
            <TableHeader>
              <TableRow>
                {["zone", "fee", "quotable"].map((column) => (
                  <TableHead key={column}>{words(column)}</TableHead>
                ))}
                <TableHead>
                  <span className="sr-only">{tPages("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.map((rate) => (
                <TableRow key={rate.id}>
                  <TableHead scope="row">
                    <bdi>{names.zone(rate.zoneId)}</bdi>
                  </TableHead>
                  <TableCell>
                    <Cell kind="money" value={money(rate.amountMinor, rate.currencyCode)} />
                  </TableCell>
                  <TableCell>
                    <Cell kind="chip" value={quotable(rate, reading)} />
                  </TableCell>
                  <TableCell>
                    <ActionMenu
                      actions={RATE_ACTIONS}
                      subject={{
                        ...NO_SUBJECT,
                        record: rate,
                        name: rateName(rate, names, reading),
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {!data.whole && (
        <p className="text-theme-sm text-foreground-muted">
          {words("rates-cut", { count: data.rates.length })}
        </p>
      )}
    </div>
  );
}
