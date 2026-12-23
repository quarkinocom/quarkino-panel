"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/cn";
import { smsPartLimitsOf, smsPartsOf } from "@/lib/text/sms";

import type { TextMeasureKind } from "./options";

/**
 * How long a plain text is, said the way its destination counts it.
 *
 * - `length`: characters, for a destination that states no limit of its own.
 * - `sms`: characters **and the messages it is sent as**, GSM-7 or UCS-2 —
 *   which is the number on the bill, and the one a Persian text reaches at a
 *   seventy-character step rather than the hundred-and-sixty somebody
 *   expects. The line says which alphabet decided it.
 *
 * `parts` is what one text message holds, as whoever sends it says. Without
 * it an `sms` is counted in characters only: a count of messages from figures
 * the sender did not give would be a guess shown as a fact.
 *
 * `cutAt` is where the destination stops reading; past it the line says the
 * rest is cut off, before anybody finds out from the recipient.
 *
 * The visible line is the field's description. What is announced as it
 * changes is only the part that changes rarely — the number of messages, the
 * alphabet, the cut — because a count read out on every keystroke talks over
 * the typing it is counting.
 */
export default function TextMeasure({
  id,
  text,
  kind,
  cutAt,
  parts: sizes,
}: {
  id: string;
  text: string;
  kind: TextMeasureKind;
  cutAt?: number;
  /** `{ gsm7: { single, each }, ucs2: { single, each } }`, read defensively. */
  parts?: unknown;
}) {
  const t = useTranslations("forms.measure");
  const characters = [...text].length;
  const cut = cutAt !== undefined && characters > cutAt;
  const warning = cut ? t("cut", { max: cutAt }) : null;
  const limits = kind === "sms" ? smsPartLimitsOf(sizes) : undefined;

  if (kind === "length" || !limits) {
    return (
      <>
        <div id={id} className="mt-1.5 flex flex-col gap-0.5">
          <p
            className={cn(
              "text-theme-xs text-end tabular-nums",
              cut ? "text-danger-strong" : "text-foreground-subtle",
            )}
          >
            {t("length", { count: characters })}
          </p>
          {warning && <p className="text-theme-xs text-danger-strong">{warning}</p>}
        </div>
        <span aria-live="polite" className="sr-only">
          {warning}
        </span>
      </>
    );
  }

  const { encoding, parts } = smsPartsOf(text, limits);
  const { single, each } = limits[encoding];
  const alphabet =
    encoding === "gsm7" ? t("sms-gsm7", { single, each }) : t("sms-ucs2", { single, each });
  return (
    <>
      <div id={id} className="mt-1.5 flex flex-col gap-0.5">
        <p
          className={cn(
            "text-theme-xs text-end tabular-nums",
            cut
              ? "text-danger-strong"
              : parts > 1
                ? "text-warning-strong"
                : "text-foreground-subtle",
          )}
        >
          {t("sms", { count: characters, parts })}
        </p>
        <p className="text-theme-xs text-foreground-subtle">{alphabet}</p>
        {warning && <p className="text-theme-xs text-danger-strong">{warning}</p>}
      </div>
      <span aria-live="polite" className="sr-only">
        {[t("sms-parts", { parts }), alphabet, warning].filter(Boolean).join(" ")}
      </span>
    </>
  );
}
