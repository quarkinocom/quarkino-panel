"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import { isUnanswered, isAppError } from "@/lib/api/app-error";
import {
  createDeskCustomer,
  createOrderDraft,
  listDeskCustomerAddresses,
  setOrderDraftAddress,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { heldAddress, sentAddress } from "./address";
import { config } from "./config";
import { CUSTOMERS, PIECES, type BookAddress, type FoundCustomer, type FoundPiece } from "./desk";
import { LookupField } from "./LookupField";
import type { MadeCustomer } from "./order-dialogs";
import { addressLine, amount } from "./orders";

const view = config.views.newDraft!;

interface Wanted {
  piece: FoundPiece;
  quantity: number | null;
}

/** Whom it is for and what is on it. Everything else is settled on the draft itself. */
/** Enough of an address to be one; the server has the last word. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewDraft() {
  const { offered, perform, reading, t, tools, viewHref } = usePage();
  const { words } = reading;
  const { session } = useSession();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [customer, setCustomer] = React.useState<FoundCustomer | null>(null);
  const [guest, setGuest] = React.useState("");
  const [wanted, setWanted] = React.useState<readonly Wanted[]>([]);
  const [picked, setPicked] = React.useState("");
  const [opening, setOpening] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [silent, setSilent] = React.useState(false);

  const userId = customer?.userId;
  const keepsAddress = offered(setOrderDraftAddress);
  const book = useRecord<BookAddress[]>(
    React.useMemo<RecordSource<BookAddress[]> | undefined>(
      () =>
        userId && keepsAddress
          ? {
              operation: listDeskCustomerAddresses,
              params: () => ({ userId }),
              pick: ({ addresses }: Answer<"listDeskCustomerAddresses">) => addresses,
            }
          : undefined,
      [userId, keepsAddress],
    ),
  );
  const addresses = (userId && book.record) || [];

  // Nobody signed in is not somebody refused: the page guard deals with them.
  if (session && !offered(createOrderDraft)) return <ErrorState kind="forbidden" />;

  const choose = (found: FoundCustomer | null) => {
    setCustomer(found);
    setPicked("");
  };
  const change = (id: string, quantity: number | null) =>
    setWanted((now) => now.map((one) => (one.piece.id === id ? { ...one, quantity } : one)));

  const open = async () => {
    const email = guest.trim();
    if (!customer && !email) return setFailure(words("customer-missing"));
    if (!customer && !EMAIL.test(email)) return setFailure(words("guest-email-invalid"));
    if (wanted.length === 0) return setFailure(words("pieces-missing"));
    setOpening(true);
    setFailure(null);
    try {
      const body: Body<"createOrderDraft"> = {
        ...(customer ? { userId: customer.userId } : { email }),
        lines: wanted.map(({ piece: { productEntryId, productUnitId }, quantity }) => ({
          productEntryId,
          ...(productUnitId && { productUnitId }),
          quantity: quantity ?? 1,
        })),
      };
      const { order } = (await perform(createOrderDraft, { body })) as Answer<"createOrderDraft">;
      toast({ title: t("views.newDraft.submit.toast"), variant: "success" });
      const address = addresses.find(({ id }) => id === picked);
      if (address) {
        try {
          await perform(setOrderDraftAddress, {
            params: { id: order.id },
            body: {
              address: sentAddress(heldAddress(address), address),
            } satisfies Body<"setOrderDraftAddress">,
            ifMatch: order.version === undefined ? undefined : String(order.version),
          });
        } catch {
          // The draft is there and its pieces are held: that is not undone for an address.
          toast({ title: words("address-not-kept"), variant: "warning" });
        }
      }
      tools.go("draft", { id: order.id });
    } catch (error) {
      // Sent again as it is, it goes under the same key and the server answers
      // with what became of the first: a draft is opened once.
      setOpening(false);
      if (isUnanswered(error)) return setSilent(true);
      // The server says this one to the shopper; to an operator it means the shop takes no guests.
      if (isAppError(error) && error.key === "checkout.signin_required")
        return setFailure(words("guest-off"));
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!opening) void open();
      }}
    >
      {silent && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <Alert
            variant="warning"
            title={words("draft-unanswered-title")}
            message={words("draft-unanswered")}
          />
          <Button asChild size="sm" variant="outline">
            <Link href={`${viewHref("list")}?${new URLSearchParams({ "f.status": "draft" })}`}>
              {words("see-drafts")}
            </Link>
          </Button>
        </div>
      )}
      {failure !== null && (
        <div role="alert">
          <Alert variant="danger" title={words("not-opened")} message={failure} />
        </div>
      )}
      <Card>
        <CardHeader className="flex-wrap items-center justify-between">
          <CardTitle>{words("customer-section")}</CardTitle>
          {offered(createDeskCustomer) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                tools.open("newCustomer", {
                  onMade: (made: MadeCustomer) => choose(made),
                })
              }
            >
              {words("new-customer")}
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <LookupField lookup={CUSTOMERS} value={customer} onChoose={choose} />
          {!customer && (
            <FormField label={words("guest-email")} description={words("guest-help")}>
              <Input
                type="email"
                dir="ltr"
                maxLength={320}
                value={guest}
                onChange={(event) => setGuest(event.target.value)}
              />
            </FormField>
          )}
          {addresses.length > 0 && (
            <FormField label={words("book")}>
              <NativeSelect value={picked} onChange={(event) => setPicked(event.target.value)}>
                <option value="">{words("no-book")}</option>
                {addresses.map((address) => (
                  <option key={address.id} value={address.id}>
                    {[address.label, addressLine(address, reading)].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{words("pieces-section")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <LookupField
            lookup={PIECES}
            value={null}
            onChoose={(piece) => {
              if (!piece) return;
              setWanted((now) =>
                now.some((one) => one.piece.id === piece.id)
                  ? now
                  : [...now, { piece, quantity: 1 }],
              );
            }}
          />
          {wanted.length === 0 ? (
            <p className="text-theme-sm text-foreground-muted">{words("no-pieces")}</p>
          ) : (
            <ItemGroup separated>
              {wanted.map(({ piece, quantity }) => (
                <Item key={piece.id} className="flex-wrap">
                  <ItemContent className="min-w-40">
                    <ItemTitle>
                      <bdi>{piece.title}</bdi>
                    </ItemTitle>
                    <ItemDescription>
                      {[piece.reference, amount(piece.unitPriceCents, piece.currency, reading)]
                        .filter(Boolean)
                        .join(" · ")}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <div className="w-36">
                      <NumberInput
                        aria-label={words("quantity-of", { name: piece.title })}
                        min={1}
                        max={10_000}
                        value={quantity}
                        onChange={(next) => change(piece.id, next)}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={words("drop", { name: piece.title })}
                      onClick={() => setWanted((now) => now.filter((one) => one.piece !== piece))}
                    >
                      {words("remove")}
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
      <div>
        <Button type="submit" loading={opening}>
          {view.kind === "custom" && view.submit ? t(view.submit.label) : null}
        </Button>
      </div>
    </form>
  );
}
