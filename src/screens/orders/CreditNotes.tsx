"use client";
import Link from "next/link";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";

import type { FiscalPage } from "./fiscal";
import { amount, day } from "./orders";

/** What corrects a document: other documents, each with a page of its own. */
export function CreditNotes({ record: { creditNotes, currency } }: { record: FiscalPage }) {
  const { reading, viewHref } = usePage();
  return (
    <Card>
      <CardContent>
        {creditNotes.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{reading.words("no-credit-notes")}</p>
        ) : (
          <ItemGroup separated>
            {creditNotes.map(({ id, documentNumber, grossMinor, issuedAt }) => (
              <Item key={id} className="flex-wrap">
                <ItemContent className="min-w-40">
                  <ItemTitle>
                    <Link
                      href={viewHref("invoice", { id })}
                      className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <bdi>{documentNumber}</bdi>
                    </Link>
                  </ItemTitle>
                  <ItemDescription>{day(issuedAt, reading)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <bdi className="tabular-nums">{amount(grossMinor, currency, reading)}</bdi>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  );
}
