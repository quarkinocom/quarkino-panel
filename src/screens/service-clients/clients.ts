import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";

export type Client = Row<"listServiceClients", "serviceClients">;
export type Detail = NonNullable<Answer<"getServiceClient">["serviceClient"]>;
export type Key = Detail["keys"][number];

/** At most this many keys of one client are live at once. */
export const LIVE_LIMIT = 2;

const SOON = 14 * 24 * 60 * 60_000;

/** A live key whose end is close: nothing warns before it comes. */
export const endsSoon = ({ state, expiresAt }: Key, now = Date.now()): boolean =>
  state === "LIVE" && expiresAt !== null && Date.parse(expiresAt) - now < SOON;

/** What a list of words holds, each once: the server refuses a repeated one. */
export const listed = (value: unknown): string[] => [
  ...new Set(Array.isArray(value) ? value.map((one) => String(one).trim()).filter(Boolean) : []),
];

/** An empty box is "no limit", which the contract says as `null`. */
export const rate = (value: unknown): number | null => (typeof value === "number" ? value : null);

export const changesOf = (values: FormValues): Body<"updateServiceClient"> => ({
  name: String(values.name).trim(),
  scopes: listed(values.scopes),
  allowedIps: listed(values.allowedIps),
  ratePerMinute: rate(values.ratePerMinute),
  ...(values.status ? { status: values.status as Body<"updateServiceClient">["status"] } : {}),
});
