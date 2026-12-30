import { listTaxRates } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { Reading, RecordSource } from "@/lib/pages/binding";
import { shippedName } from "@/lib/pages/shipped";

import { SHIPPED_CLASSES, SHIPPED_ZONES } from "./shipped";

export type Rate = Row<"listTaxRates", "rates">;

/**
 * A class or a zone, in the panel's word while it keeps its shipped name. A rate
 * carries only their keys, so there a shipped key is named and another is shown as it is.
 */
export const className = (key: string, name: string | undefined, { words }: Reading) =>
  shippedName(words, "class-name", SHIPPED_CLASSES, key, name);
export const zoneName = (key: string, name: string | undefined, { words }: Reading) =>
  shippedName(words, "zone-name", SHIPPED_ZONES, key, name);

/** As many rates as one answer takes. */
const MOST = "100";

/** Every rate, or nothing where there are more than one answer takes: a gap worked out of a part of them may be none. */
const whole = ({ rates, total }: Answer<"listTaxRates">) => (total > rates.length ? [] : rates);

export const allRates: RecordSource<readonly Rate[]> = {
  operation: listTaxRates,
  query: () => ({ pageSize: MOST }),
  pick: whole,
};

/** The rates of one class in one zone, the newest first. */
export const ratesBeside = ({ taxClassKey, taxZoneKey }: Rate): RecordSource<readonly Rate[]> => ({
  operation: listTaxRates,
  query: () => ({
    pageSize: MOST,
    classKey: taxClassKey,
    zoneKey: taxZoneKey,
    sort: "-validFrom",
  }),
  pick: whole,
});

const starts = ({ validFrom }: Rate) => Date.parse(validFrom);
const ends = ({ validTo }: Rate) => (validTo ? Date.parse(validTo) : Infinity);

/** The rates still to end that no other rate of their class and zone takes over from. */
export const unfollowed = (rates: readonly Rate[], now: number): Rate[] =>
  rates.filter(
    (rate) =>
      rate.isActive !== false &&
      ends(rate) > now &&
      ends(rate) < Infinity &&
      !rates.some(
        (other) =>
          other.id !== rate.id &&
          other.isActive !== false &&
          other.taxClassKey === rate.taxClassKey &&
          other.taxZoneKey === rate.taxZoneKey &&
          starts(other) <= ends(rate) &&
          ends(other) > ends(rate),
      ),
  );
