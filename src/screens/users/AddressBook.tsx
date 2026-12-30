"use client";
import { MapPin } from "lucide-react";
import { useLocale } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { deleteUserAddress } from "@/lib/api/generated/quarkino-operations";
import { metaLine } from "@/lib/format";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { mapOf } from "../orders/orders";
import type { Address, User } from "./users";

const lineOf = ({
  address1,
  address2,
  city,
  cityName,
  province,
  provinceName,
  zip,
  countryCode,
}: Address) => [
  address1,
  address2,
  // The division's own name, in the operator's language, where the address has one.
  cityName ?? city,
  provinceName ?? province,
  zip,
  countryCode,
];

export function AddressBook({ record: { addresses } }: { record: User }) {
  const { offered, reading, tools } = usePage();
  const locale = useLocale();
  const { words } = reading;
  if (addresses.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-addresses")}</p>;
  }
  return (
    <ItemGroup separated>
      {addresses.map((address) => {
        const name = address.label || words("unnamed-address");
        const map = mapOf(address);
        const phones = [
          address.phone && words("phone-of", { phone: address.phone }),
          address.secondPhone && words("second-phone", { phone: address.secondPhone }),
        ].filter(Boolean);
        return (
          <Item key={address.id} className="flex-wrap">
            <ItemMedia variant="icon">
              <MapPin aria-hidden />
            </ItemMedia>
            <ItemContent className="min-w-40">
              <ItemTitle>
                <bdi>{name}</bdi>
              </ItemTitle>
              <ItemDescription>{metaLine(lineOf(address), { locale })}</ItemDescription>
              {phones.length > 0 && (
                <ItemDescription>{metaLine(phones, { locale })}</ItemDescription>
              )}
            </ItemContent>
            <ItemActions>
              {address.isDefault && (
                <Chips chips={[{ label: words("default-address"), tone: "info" }]} />
              )}
              {map && (
                <Button asChild size="sm" variant="ghost">
                  <a
                    href={map}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={words("map-of", { name })}
                  >
                    {words("map")}
                  </a>
                </Button>
              )}
              {offered(deleteUserAddress) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={words("delete-address", { name })}
                  onClick={() => tools.open("delAddress", address, name)}
                >
                  {words("delete")}
                </Button>
              )}
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}
