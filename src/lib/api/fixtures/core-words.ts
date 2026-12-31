/**
 * The backend words its own names (features, capabilities, reports, reasons) in
 * the reader's language. The samples are written once, in English, and said in
 * Persian from here, so a page seen without a backend reads as it would with one.
 */
import type { RawResponse } from "../transport.ts";
import persian from "./core-words.fa.json" with { type: "json" };

const WORDS: Readonly<Record<string, string>> = persian;
const WORDED = new Set([
  "label",
  "description",
  "meaning",
  "hint",
  "reason",
  "deltaLabel",
  "displayName",
  "localizedLabel",
  "localizedDescription",
]);

function said(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(said);
  if (typeof value !== "object" || value === null || value instanceof Blob) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, one]) => [
      key,
      WORDED.has(key) && typeof one === "string" && Object.hasOwn(WORDS, one)
        ? WORDS[one]
        : said(one),
    ]),
  );
}

export const inLanguage = (answer: RawResponse, locale: string): RawResponse =>
  locale === "fa" && answer.ok ? { ...answer, body: said(answer.body) } : answer;
