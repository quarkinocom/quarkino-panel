/**
 * How many parts a text message is sent, and billed, as.
 *
 * The rule of the network rather than of any gateway — GSM 03.38 and 3GPP TS
 * 23.040, which every gateway's own calculator follows — and the same count
 * the backend makes for its delivery records, so the figure an operator sees
 * while writing is the figure the bill is made of:
 *
 * - A text whose every character is in the GSM-7 alphabet is sent in it, so
 *   many septets in one part and fewer in each part of several (some go to the
 *   header that joins them). A character of the alphabet's extension table,
 *   `€` or `{` or `|`, is an escape and the character, so it counts two.
 * - Any other character — a Persian letter, an emoji — sends the **whole**
 *   text as UCS-2, counted in UTF-16 units. An emoji beyond the basic plane is
 *   two units.
 *
 * **How much a part holds is the caller's**, from whoever sends the message:
 * the network's usual figures are 160 and 153 septets, 70 and 67 units, but the
 * figure that matters is the one the sender counts by, so it is handed in
 * rather than written here.
 * - Neither a two-septet character nor a surrogate pair is cut between two
 *   parts: one that does not fit begins the next part, as the network does.
 *
 * What it cannot know: a gateway that swaps characters before sending may
 * send fewer parts than this counts. The gateway's own report is the bill;
 * this is the figure before.
 *
 * Sources: 3GPP TS 23.038 §6.2.1 (the alphabet and its extension table) and
 * TS 23.040 §9.2.3.24.1 (the concatenation header).
 */

/** The GSM 03.38 default alphabet, in table order. `\x1b` is its escape and no character. */
const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
    "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);

/** The extension table: each is sent as the escape and itself, two septets. */
const GSM7_EXTENSION = new Set("\f^{}\\[~]|€");

export type SmsEncoding = "gsm7" | "ucs2";

/** One part, and each part of several, in the encoding's own units. */
export type SmsPartLimits = Readonly<
  Record<SmsEncoding, Readonly<{ single: number; each: number }>>
>;

const isPart = (raw: unknown): raw is { single: number; each: number } => {
  if (raw === null || typeof raw !== "object") return false;
  const { single, each } = raw as Record<string, unknown>;
  return (
    typeof single === "number" &&
    typeof each === "number" &&
    Number.isInteger(single) &&
    Number.isInteger(each) &&
    each > 0 &&
    single >= each
  );
};

/** Part sizes as some server sent them, or none where they do not hold together. */
export function smsPartLimitsOf(raw: unknown): SmsPartLimits | undefined {
  if (raw === null || typeof raw !== "object") return undefined;
  const { gsm7, ucs2 } = raw as Record<string, unknown>;
  return isPart(gsm7) && isPart(ucs2)
    ? {
        gsm7: { single: gsm7.single, each: gsm7.each },
        ucs2: { single: ucs2.single, each: ucs2.each },
      }
    : undefined;
}

export interface SmsParts {
  encoding: SmsEncoding;
  /** Septets for GSM-7, UTF-16 units for UCS-2. */
  units: number;
  /** At least one: an empty text is still a message. */
  parts: number;
}

/** The encoding a text is sent in: GSM-7 when every character is in its alphabet. */
export function smsEncodingOf(text: string): SmsEncoding {
  for (const char of text) {
    if (!GSM7_BASIC.has(char) && !GSM7_EXTENSION.has(char)) return "ucs2";
  }
  return "gsm7";
}

/** How a text is sent: its encoding, its length in that encoding, and its parts. */
export function smsPartsOf(text: string, limits: SmsPartLimits): SmsParts {
  const encoding = smsEncodingOf(text);
  const weights = [...text].map((char) =>
    encoding === "gsm7" ? (GSM7_EXTENSION.has(char) ? 2 : 1) : char.length,
  );
  const units = weights.reduce((sum, weight) => sum + weight, 0);
  const { single, each } = limits[encoding];
  if (units <= single) return { encoding, units, parts: 1 };

  let parts = 1;
  let filled = 0;
  for (const weight of weights) {
    if (filled + weight > each) {
      parts += 1;
      filled = 0;
    }
    filled += weight;
  }
  return { encoding, units, parts };
}
