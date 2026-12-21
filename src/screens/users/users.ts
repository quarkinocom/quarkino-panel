import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

import { readUserAgent } from "../my-account/user-agent";

export type User = Answer<"getUser">["user"];
export type Address = User["addresses"][number];
export type Identity = NonNullable<User["identities"]>[number];
export type HeldRoles = Answer<"listUserRoles">;
export type HeldRole = HeldRoles["roles"][number];
export type PrivacyRequest = Answer<"listPrivacyRequests">["requests"][number];

type Named = Partial<Pick<User, "firstName" | "lastName" | "email" | "phone">>;

/** What to call somebody who may have given no name. Empty where there is nothing at all. */
export const nameOf = ({ firstName, lastName, email, phone }: Named): string =>
  [firstName, lastName].filter(Boolean).join(" ") || email || phone || "";

/** The device a session or an event came from, as far as its `User-Agent` says. */
export function deviceName(agent: string | null | undefined, { words }: Reading): string {
  const { browser, system } = readUserAgent(agent);
  if (browser && system) return words("device", { browser, system });
  return browser ?? system ?? words("unknown-device");
}
