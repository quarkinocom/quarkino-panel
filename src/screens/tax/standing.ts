import { formatDate } from "@/lib/format";
import type { Chip, Reading } from "@/lib/pages/binding";

import type { Rate } from "./rates";

const day = (value: string, { locale }: Reading) => formatDate(value, { locale });

export const period = (rate: Rate, reading: Reading) => {
  const from = day(rate.validFrom, reading);
  return rate.validTo
    ? reading.words("period-between", { from, until: day(rate.validTo, reading) })
    : reading.words("period-from", { from });
};

export const standing = (rate: Rate, { words }: Reading): Chip => {
  const now = Date.now();
  if (rate.isActive === false) return { label: words("rate-off"), tone: "neutral" };
  if (Date.parse(rate.validFrom) > now) return { label: words("scheduled"), tone: "info" };
  if (rate.validTo && Date.parse(rate.validTo) <= now)
    return { label: words("lapsed"), tone: "neutral" };
  return { label: words("in-force"), tone: "success" };
};
