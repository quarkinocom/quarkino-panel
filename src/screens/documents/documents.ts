import type { Answer, Row } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Listed = Row<"listTermsDocuments", "documents">;
export type Document = Answer<"getTermsDocument">;
export type Version = Document["versions"][number];

export const inForce = (document: Document): Version | undefined =>
  document.versions.find((version) => version.isCurrent);

/** The one whose turn comes next, of those published ahead of their date. */
export const upcoming = (document: Document): Version | undefined =>
  document.versions
    .filter(({ state }) => state === "scheduled")
    .toSorted((a, b) => (a.effectiveAt ?? "").localeCompare(b.effectiveAt ?? ""))[0];

/** The contract calls every version whose date has passed effective, the replaced ones too. */
export function stateOf({ state, isCurrent }: Version, { words }: Reading): Chip {
  if (state === "draft") return { label: words("state.draft"), tone: "neutral" };
  if (state === "scheduled") return { label: words("state.scheduled"), tone: "warning" };
  return isCurrent
    ? { label: words("state.current"), tone: "success" }
    : { label: words("state.replaced"), tone: "neutral" };
}

export const languagesOf = ({ bodies }: Version) => Object.keys(bodies ?? {}).join(", ");

export const moment = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDateTime(value, { locale }) : "";
