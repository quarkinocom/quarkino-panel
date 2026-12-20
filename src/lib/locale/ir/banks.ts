/**
 * Which bank an Iranian account or card belongs to, as a **label only**.
 *
 * The name is a hint under a field ("this looks like a Bank Melli account").
 * It is never a decision: nothing is accepted or refused because of it, and a
 * code missing from these tables simply names no bank. That is why the tables
 * hold only what two independent sources agree on. A missing label costs
 * nothing, while a wrong one tells an operator the money is going somewhere it
 * is not.
 *
 * **Sources, and why there are two.** The Central Bank documents the Sheba's
 * structure (ISO 13616: `IR`, two check digits, 24 digits, with the bank in
 * the first three of the 22 digits after the check digits) but publishes no
 * table of bank codes. The tables were compiled on 2026-09-26 from two public
 * lists, and a row is here only where both agree:
 *
 * | table | first source | second source |
 * |---|---|---|
 * | Sheba bank code | bankavl.com, «تشخیص نام بانک از روی شماره شبا», 1401-08-13 | calc.worldi.ir, «شماره شبا», 1405-07-04 |
 * | card prefix (BIN) | sakhtafzarmag.com, «کدام پیش شماره کارت برای کدام بانک است؟», updated 1404 | i01.ir, «پیش شماره همه کارت‌های بانکی», 1395-06-11 |
 *
 * Left out on purpose: the codes only one source lists (Sheba 010, 059, 061,
 * 062), the one they disagree about (051), and Bank Ansar's 627381, since Ansar
 * merged into Sepah in 1398. **Prefixes move after a merger**, and that is the
 * reason this table carries its date. A fork that needs a complete, current
 * list takes it from its payment provider rather than from here.
 *
 * The names are in `messages/*.json` under `ir-bank`, keyed as below, so this
 * file holds no word a person reads.
 */
export type IranBank =
  | "eghtesad-novin"
  | "parsian"
  | "pasargad"
  | "post-bank"
  | "tejarat"
  | "tosee-saderat"
  | "tosee-taavon"
  | "refah"
  | "saman"
  | "sepah"
  | "sarmayeh"
  | "saderat"
  | "sanat-madan"
  | "karafarin"
  | "keshavarzi"
  | "maskan"
  | "mellat"
  | "melli"
  | "sina"
  | "shahr"
  | "dey";

/** The three digits after the check digits of a Sheba. */
export const SHEBA_BANKS: Readonly<Record<string, IranBank>> = {
  "011": "sanat-madan",
  "012": "mellat",
  "013": "refah",
  "014": "maskan",
  "015": "sepah",
  "016": "keshavarzi",
  "017": "melli",
  "018": "tejarat",
  "019": "saderat",
  "020": "tosee-saderat",
  "021": "post-bank",
  "053": "karafarin",
  "054": "parsian",
  "055": "eghtesad-novin",
  "056": "saman",
  "057": "pasargad",
  "058": "sarmayeh",
};

/** The first six digits of a card. */
export const CARD_BANKS: Readonly<Record<string, IranBank>> = {
  "502806": "shahr",
  "502908": "tosee-taavon",
  "502938": "dey",
  "589210": "sepah",
  "589463": "refah",
  "603769": "saderat",
  "603770": "keshavarzi",
  "603799": "melli",
  "610433": "mellat",
  "621986": "saman",
  "622106": "parsian",
  "627353": "tejarat",
  "627412": "eghtesad-novin",
  "627488": "karafarin",
  "627648": "tosee-saderat",
  "627760": "post-bank",
  "627961": "sanat-madan",
  "628023": "maskan",
  "639346": "sina",
  "639347": "pasargad",
  "639607": "sarmayeh",
};
