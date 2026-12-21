import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type FiscalDocument = Row<"listFiscalDocuments", "documents">;
export type FiscalPage = Answer<"getFiscalDocument">["document"];
export type Render = FiscalPage["renders"][number];

export const documentChip = (kind: FiscalDocument["kind"], { words }: Reading): Chip => ({
  label: words(`document.${kind}`),
  tone: kind === "INVOICE" ? "info" : "warning",
});

const RENDERS = {
  PENDING: "neutral",
  RUNNING: "info",
  READY: "success",
  FAILED: "danger",
} as const satisfies Record<Render["status"], Chip["tone"]>;

export const renderChip = (status: Render["status"], { words }: Reading): Chip => ({
  label: words(`render.${status}`),
  tone: RENDERS[status],
});

/** The calendars an instance may be set to, as the server names them. */
const CALENDARS: Readonly<Record<string, string>> = {
  persian: "calendar.persian",
  gregory: "calendar.gregory",
};

/** A calendar the panel has no word for is called what the server calls it. */
export const calendarWord = (calendar: string, { words }: Reading) => {
  const known = CALENDARS[calendar];
  return known ? words(known) : calendar;
};
