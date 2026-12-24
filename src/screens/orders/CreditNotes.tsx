"use client";
import Link from "next/link";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import type { FiscalPage } from "./fiscal";
import { amount, day } from "./orders";

const Related = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link
    href={href}
    className="text-theme-sm focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
  >
    <bdi>{children}</bdi>
  </Link>
);

/** What a document belongs to and what corrects it, each with a page of its own. */
export function CreditNotes({ record: document }: { record: FiscalPage }) {
  const { creditNotes, currency, orderId, orderNumber } = document;
  const { reversesDocumentId, reversesDocumentNumber } = document;
  const { reading, viewHref } = usePage();
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-3">
        {orderId && orderNumber && (
          <Related href={viewHref("detail", { id: orderId })}>
            {reading.words("order-title", { number: orderNumber })}
          </Related>
        )}
        {reversesDocumentId && reversesDocumentNumber && (
          <Related href={viewHref("invoice", { id: reversesDocumentId })}>
            {reading.words("reverses", { number: reversesDocumentNumber })}
          </Related>
        )}
        {creditNotes.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{reading.words("no-credit-notes")}</p>
        ) : (
          <ItemGroup separated>
            {creditNotes.map(({ id, documentNumber, grossMinor, issuedAt }) => (
              <Item key={id} className="flex-wrap">
                <ItemContent className="min-w-40">
                  <ItemTitle>
                    <Related href={viewHref("invoice", { id })}>{documentNumber}</Related>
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
    </BlockCard>
  );
}
