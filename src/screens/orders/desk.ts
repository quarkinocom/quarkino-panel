import type { ComboboxOption } from "@/components/ui/combobox";
import { lookupDeskCustomers, lookupDeskPieces } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

import { amount, moment } from "./orders";

type Piece = Answer<"lookupDeskPieces">["pieces"][number];
export type FoundCustomer = Answer<"lookupDeskCustomers">["customers"][number];
export type BookAddress = Answer<"listDeskCustomerAddresses">["addresses"][number];

/** What a search needs before it is worth the server's while. */
export const SEARCH_FROM = 2;
export const SEARCH_TO = 120;

/** The one of `in_stock`, `reserved` and `sold` that cannot go on a draft: a hold can. */
const SOLD = "sold";

/** One thing that can go on an order: a piece, or one variant of it. */
export interface FoundPiece extends Pick<
  Piece,
  | "productEntryId"
  | "reference"
  | "kind"
  | "currency"
  | "sellable"
  | "availability"
  | "heldUntil"
  | "unitPriceCents"
> {
  /** Of the choice, and of nothing in the contract. */
  id: string;
  productUnitId?: string;
  title: string;
}

const said = (parts: readonly (string | null | undefined)[], between: string) =>
  parts.filter(Boolean).join(between);

const piecesIn = (pieces: readonly Piece[]): FoundPiece[] =>
  pieces.flatMap(({ variants = [], title, ...piece }): FoundPiece[] =>
    variants.length === 0
      ? [{ ...piece, title, id: piece.productEntryId }]
      : variants.map(({ productUnitId, code, options, unitPriceCents, availability }) => {
          const chosen = Object.values(options).filter(
            (one): one is string => typeof one === "string",
          );
          return {
            ...piece,
            id: `${piece.productEntryId}/${productUnitId}`,
            productUnitId,
            title: said([title, chosen.join(" / ") || code], " · "),
            unitPriceCents,
            // The piece says whether its kind holds stock at all, and the variant whether it is gone.
            availability: piece.availability && availability,
            sellable:
              typeof unitPriceCents === "number" && !(piece.availability && availability === SOLD),
          };
        }),
  );

/** A piece that cannot be sold is shown and not offered: silence answers nothing. */
const pieceOption = (piece: FoundPiece, reading: Reading): ComboboxOption => ({
  value: piece.id,
  label: piece.title,
  description: said(
    [
      piece.reference,
      amount(piece.unitPriceCents, piece.currency, reading) ?? reading.words("no-price"),
      piece.availability === SOLD ? reading.words("sold") : null,
      piece.heldUntil
        ? reading.words("held-until", { date: moment(piece.heldUntil, reading) ?? "" })
        : null,
    ],
    " · ",
  ),
  disabled: !piece.sellable,
});

export const personName = ({ firstName, lastName, email }: FoundCustomer, { words }: Reading) =>
  said([firstName, lastName], " ") || email || words("no-email");

const customerOption = (found: FoundCustomer, reading: Reading): ComboboxOption => ({
  value: found.userId,
  label: personName(found, reading),
  description: said(
    [
      found.email,
      found.phone,
      found.orderCount === undefined
        ? null
        : reading.words("orders-count", { count: found.orderCount }),
    ],
    " · ",
  ),
});

/** What the desk searches for: how it is asked, and how an answer is drawn. */
export interface Lookup<Found> {
  operation: Operation;
  pick(answer: never): Found[];
  option(found: Found, reading: Reading): ComboboxOption;
  /** The words of the box. */
  label: string;
  help: string;
}

export const PIECES: Lookup<FoundPiece> = {
  operation: lookupDeskPieces,
  pick: ({ pieces }: Answer<"lookupDeskPieces">) => piecesIn(pieces),
  option: pieceOption,
  label: "find-piece",
  help: "find-piece-help",
};

export const CUSTOMERS: Lookup<FoundCustomer> = {
  operation: lookupDeskCustomers,
  pick: ({ customers }: Answer<"lookupDeskCustomers">) => customers,
  option: customerOption,
  label: "find-customer",
  help: "find-customer-help",
};
