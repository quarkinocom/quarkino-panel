import { getFiscalDocument, listFiscalDocuments } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type {
  ActionBinding,
  CellValue,
  ListBinding,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { fixedTabs } from "../saved-views";
import { CreditNotes } from "./CreditNotes";
import {
  calendarWord,
  documentChip,
  renderChip,
  type FiscalDocument,
  type FiscalPage,
  type Render,
} from "./fiscal";
import { amount, day, languageWord } from "./orders";

type Asked = Answer<"getFiscalDocument">;

const said = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

export const invoices: ListBinding<FiscalDocument> = {
  kind: "list",
  operation: listFiscalDocuments,
  savedViews: fixedTabs("fiscal_documents", listFiscalDocuments, {
    "document.INVOICE": { kind: "INVOICE" },
    "document.CREDIT_NOTE": { kind: "CREDIT_NOTE" },
  }),
  rowId: ({ id }) => id,
  rowName: ({ documentNumber }) => documentNumber,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-documents" }],
  filters: {
    kind: {
      key: "kind",
      options: ({ words }) =>
        ["INVOICE", "CREDIT_NOTE"].map((kind) => ({
          value: kind,
          label: words(`document.${kind}`),
        })),
    },
    issued: { key: "issued", range: true },
    effective: { key: "effective", range: true },
  },
  columns: {
    no: { value: ({ documentNumber }) => documentNumber, sort: "number" },
    kind: { value: ({ kind }, reading) => documentChip(kind, reading) },
    order: { value: ({ orderNumber }) => orderNumber },
    // The name is what opens the document, so there is always something to press.
    buyer: { value: ({ buyerName }, { words }) => buyerName || words("no-buyer") },
    date: { value: ({ issuedAt }) => issuedAt, sort: "issuedAt" },
    total: {
      value: ({ grossMinor, currency }, reading) => amount(grossMinor, currency, reading),
      sort: "total",
    },
  },
};

/** A line has no currency of its own, and no id: its place is one. */
type DrawnLine = FiscalPage["lines"][number] & { id: string; currency: string };

const lines: TableBlockBinding<DrawnLine> = {
  kind: "table",
  operation: getFiscalDocument,
  pick: perAnswer(({ document }: Asked) =>
    document.lines.map((line, index) => ({
      ...line,
      id: String(index),
      currency: document.currency,
    })),
  ),
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  empty: "no-document-lines",
  columns: {
    item: {
      value: ({ title, reference, quantity, unitPriceMinor, currency }, reading) => ({
        title,
        subtitle: said(
          reference,
          reading.words("quantity-price", {
            count: quantity,
            price: reading.money(unitPriceMinor, currency),
          }),
        ),
      }),
    },
    net: { value: ({ netMinor, currency }, reading) => amount(netMinor, currency, reading) },
    tax: { value: ({ taxMinor, currency }, reading) => amount(taxMinor, currency, reading) },
    sum: { value: ({ grossMinor, currency }, reading) => amount(grossMinor, currency, reading) },
  },
};

const renders: TableBlockBinding<Render> = {
  kind: "table",
  operation: getFiscalDocument,
  pick: ({ document }: Asked) => document.renders,
  rowId: ({ id }) => id,
  rowName: ({ locale, calendar }, reading) =>
    said(languageWord(locale, reading), calendarWord(calendar, reading)),
  empty: "no-renders",
  columns: {
    loc: {
      value: ({ locale, calendar }, reading) =>
        said(languageWord(locale, reading), calendarWord(calendar, reading)),
    },
    st: { value: ({ status }, reading) => renderChip(status, reading) },
    tries: { value: ({ attemptCount }) => attemptCount },
    when: { value: ({ renderedAt }) => renderedAt },
  },
};

export const invoice: RecordBinding<FiscalPage> = {
  kind: "record",
  source: { operation: getFiscalDocument, pick: ({ document }: Asked) => document },
  title: ({ kind, documentNumber }, { words }) =>
    words("document-title", { kind: words(`document.${kind}`), number: documentNumber }),
  subtitle: ({ orderNumber, issuedAt, grossMinor, currency, reversesDocumentNumber }, reading) => {
    const values = {
      date: day(issuedAt, reading) ?? "",
      amount: reading.money(grossMinor, currency),
    };
    return said(
      orderNumber
        ? reading.words("document-sub", { ...values, order: orderNumber })
        : reading.words("document-sub-alone", values),
      reversesDocumentNumber && reading.words("reverses", { number: reversesDocumentNumber }),
    );
  },
  chips: ({ kind }, reading) => [documentChip(kind, reading)],
  blocks: {
    "document.seller-and-buyer-as-printed": {
      kind: "fields",
      rows: {
        seller: {
          value: ({ seller }: FiscalPage, { words }): CellValue =>
            seller.legalName && {
              title: seller.legalName,
              subtitle: said(
                seller.registrationNumber &&
                  words("registration", { number: seller.registrationNumber }),
                seller.vatNumber && words("vat", { number: seller.vatNumber }),
                seller.address,
                seller.city,
                seller.postalCode,
              ),
            },
        },
        // An order for a phone number alone has no email, and is found by the phone.
        "buyer-s-email-or-phone": {
          value: ({ buyer }: FiscalPage) => buyer.email ?? buyer.phone,
        },
        buyer: {
          value: ({ buyer, buyerName }: FiscalPage, { words }): CellValue => {
            const title = buyer.name || buyerName || buyer.email;
            return (
              title && {
                title,
                subtitle: said(
                  buyer.vatNumber && words("vat", { number: buyer.vatNumber }),
                  buyer.address,
                  buyer.city,
                  buyer.postalCode,
                ),
              }
            );
          },
        },
        due: { value: ({ dueAt }: FiscalPage, reading) => day(dueAt, reading) },
      },
    },
    "document.lines": lines,
    "document.credit-notes-on-this-invoice": { kind: "custom", Component: CreditNotes },
    "files.rendered-pages": renders,
  },
};

export const fiscalActions: Record<string, ActionBinding<unknown>> = {
  "download-pdf": { request: ({ id }: FiscalDocument) => ({ params: { id } }) },
  download: {
    when: ({ status }: Render) => status === "READY",
    request: ({ locale }: Render, page) => ({ params: { id: page.id ?? "" }, query: { locale } }),
  },
  "try-again": {
    when: ({ status }: Render) => status === "FAILED",
    request: ({ locale }: Render, page) => ({
      params: { id: page.id ?? "" },
      body: { locale } satisfies Body<"renderFiscalDocument">,
    }),
  },
};
