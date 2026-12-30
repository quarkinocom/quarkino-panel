"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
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
import {
  getShippingMethodAvailability,
  listOrderDeliveries,
} from "@/lib/api/generated/quarkino-operations";
import { formatDay } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { Bookings, type Seat } from "./Bookings";
import { slotName, type Availability } from "./shipping";

type DaySlot = Availability["days"][number]["slots"][number];

/** Every slot of the days ahead, by the hour it starts. */
const slotsOf = ({ days }: Availability): DaySlot[] =>
  [...new Map(days.flatMap(({ slots }) => slots).map((slot) => [slot.slotId, slot])).values()]
    // Told apart by their first hour, which is text of one length.
    .toSorted((one, other) => one.startTime.localeCompare(other.startTime));

function Seats({
  slot,
  day,
  open,
  onOpen,
}: {
  slot: DaySlot | undefined;
  day: string;
  open: boolean;
  /** Left out where the bookings are not the operator's to see. */
  onOpen?: () => void;
}) {
  const { words } = usePage().reading;
  if (!slot) return null;
  const left = words("left-of", { left: slot.remaining, capacity: slot.capacity });
  return (
    <span className="flex flex-wrap items-center gap-2">
      {onOpen && slot.booked > 0 ? (
        <Button
          type="button"
          size="sm"
          variant={open ? "secondary" : "ghost"}
          aria-expanded={open}
          aria-label={`${left}. ${words("see-bookings", { day, slot: slotName(slot) })}`}
          onClick={onOpen}
        >
          <span className="tabular-nums">{left}</span>
        </Button>
      ) : (
        <span className="tabular-nums">{left}</span>
      )}
      {slot.remaining < 0 && <Chips chips={[{ label: words("over-by"), tone: "danger" }]} />}
      {slot.remaining === 0 && <Chips chips={[{ label: words("full"), tone: "warning" }]} />}
    </span>
  );
}

/** What is left of each slot on each bookable day, as the server counts it. */
export function SeatsLeft() {
  const { offered, params, reading, t } = usePage();
  const [seat, setSeat] = React.useState<Seat | null>(null);
  const { locale, words } = reading;
  const { record, error, refetch } = useRecord<Availability>({
    operation: getShippingMethodAvailability,
    params: ({ id }) => ({ methodId: id! }),
  });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={5} />
    );
  }
  const slots = slotsOf(record);
  const missing = !record.windowConfigured
    ? "no-calendar"
    : record.days.length === 0
      ? "no-days"
      : slots.length === 0
        ? "no-slots"
        : null;
  if (missing) return <p className="text-theme-sm text-foreground-muted">{words(missing)}</p>;
  const label = t("views.method.tabs.next-days.main.seats-left-per-slot.title");
  const mayOpen = offered(listOrderDeliveries);
  return (
    <div className="flex flex-col gap-6">
      <TableScroll label={label} pinFirstColumn>
        <Table>
          <TableCaption visuallyHidden>{label}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{words("day")}</TableHead>
              {slots.map((slot) => (
                <TableHead key={slot.slotId}>
                  <bdi>
                    {slot.enabled ? slotName(slot) : words("slot-is-off", { name: slotName(slot) })}
                  </bdi>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {record.days.map((day) => {
              const named = formatDay(day.date, { locale, weekday: "short" });
              return (
                <TableRow key={day.date}>
                  <TableHead scope="row">{named}</TableHead>
                  {slots.map((slot) => {
                    const { slotId } = slot;
                    const open = seat?.day === day.date && seat.slotId === slotId;
                    return (
                      <TableCell key={slotId}>
                        <Seats
                          slot={day.slots.find((one) => one.slotId === slotId)}
                          day={named}
                          open={open}
                          onOpen={
                            mayOpen
                              ? () =>
                                  setSeat(
                                    open
                                      ? null
                                      : {
                                          day: day.date,
                                          methodId: params.id!,
                                          slotId,
                                          slot: slotName(slot),
                                        },
                                  )
                              : undefined
                          }
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableScroll>
      {seat && <Bookings seat={seat} />}
    </div>
  );
}
