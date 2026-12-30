import { listOrderDeliveries, listShippingMethods } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import { formatDay, toLocaleDigits } from "@/lib/format";
import type { ActionBinding, ListBinding, Reading } from "@/lib/pages/binding";

import { DeliveryDays } from "./DeliveryDays";
import { mapOf, paymentChip, stateChip } from "./orders";

type Delivery = Row<"listOrderDeliveries", "deliveries">;
type Method = Row<"listShippingMethods", "methods">;

const cityOf = ({ cityName, city }: Delivery) => cityName ?? city;
const between = ({ locale }: Reading) => (locale === "fa" ? "، " : ", ");
/** The address as it is said to a courier: the town, then the street. */
const addressOf = (one: Delivery, reading: Reading) =>
  one.address ? [cityOf(one), one.address].filter(Boolean).join(between(reading)) : null;

/** The day's round: every order somebody is waiting for, by day and hour. */
export const deliveries: ListBinding<Delivery> = {
  kind: "list",
  operation: listOrderDeliveries,
  needsSearch: "deliveries-days",
  waitsForDays: true,
  Above: DeliveryDays,
  rowId: ({ order, slotId, date }) => `${order.id}/${date}/${slotId}`,
  rowName: ({ recipient, order }) => recipient ?? order.orderNumber,
  rowParams: ({ order }) => ({ id: order.id }),
  filters: {
    days: { key: "day", range: true },
    method: {
      key: "methodId",
      choices: {
        operation: listShippingMethods,
        choice: ({ id, title }: Method) => ({ value: id, label: title }),
      },
    },
  },
  columns: {
    when: {
      value: ({ date, startTime, endTime, slotLabel, methodTitle }, { locale }) => ({
        title: formatDay(date, { locale }),
        subtitle: [toLocaleDigits(`${startTime}–${endTime}`, locale), slotLabel, methodTitle]
          .filter(Boolean)
          .join(" · "),
      }),
    },
    who: { value: ({ recipient }, { words }) => ({ title: recipient ?? words("no-recipient") }) },
    where: {
      value: (one, { words }) =>
        one.address
          ? { title: one.address, subtitle: cityOf(one) }
          : { title: words("no-recipient-where") },
    },
    phone: { value: ({ phone }) => phone },
    no: { value: ({ order }) => order.orderNumber },
    state: { value: ({ order }, reading) => stateChip(order.status, reading) },
    pay: { value: ({ order }, reading) => paymentChip(order.paymentStatus, reading) },
  },
};

const dial = (phone: string | null) => (phone ? `tel:${phone.replace(/[^+\d]/g, "")}` : null);

export const deliveryActions: Record<string, ActionBinding<never>> = {
  call: { href: ({ phone }: Delivery) => dial(phone) },
  "call-the-second-phone": { href: ({ secondPhone }: Delivery) => dial(secondPhone) },
  "show-on-map": { href: (one: Delivery) => mapOf(one) },
  "copy-the-address": { copies: addressOf },
};
