"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/cn";
import { SMS_PART_LIMITS, smsPartsOf } from "@/lib/text/sms";

export type TextMeasureKind = "length" | "sms";

/**
 * How long a plain text is, said the way its destination counts it.
 *
 * - `length`: characters, for a destination that states no limit of its own.
 * - `sms`: characters **and the messages it is sent as**, GSM-7 or UCS-2 —
 *   which is the number on the bill, and the one a Persian text reaches at a
 *   seventy-character step rather than the hundred-and-sixty somebody
 *   expects. The line says which alphabet decided it.
 *
 * `cutAt` is where the destination stops reading; past it the line says the
 * rest is cut off, before anybody finds out from the recipient.
 *
 * The visible line is the field's description. What is announced as it
 * changes is only the part that changes rarely — the number of messages, the
 * alphabet, the cut — because a count read out on every keystroke talks over
 * the typing it is counting.
 */
export function TextMeasure({
  id,
  text,
  kind,
  cutAt,
}: {
  id: string;
  text: string;
  kind: TextMeasureKind;
  cutAt?: number;
}) {
  const t = useTranslations("forms.measure");
  const characters = [...text].length;
  const cut = cutAt !== undefined && characters > cutAt;

  if (kind === "length") {
    return (
      <p id={id} className="text-theme-xs text-foreground-subtle mt-1.5 text-end tabular-nums">
        {t("length", { count: characters })}
      </p>
    );
  }

  const { encoding, parts } = smsPartsOf(text);
  const { single, each } = SMS_PART_LIMITS[encoding];
  const alphabet =
    encoding === "gsm7" ? t("sms-gsm7", { single, each }) : t("sms-ucs2", { single, each });
  const warning = cut ? t("cut", { max: cutAt }) : null;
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

/** `config.measure`, read defensively. */
export function measureOf(raw: unknown): TextMeasureKind | undefined {
  return raw === "sms" || raw === "length" ? raw : undefined;
}
