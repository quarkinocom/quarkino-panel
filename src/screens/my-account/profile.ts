import { getMyProfile } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";

export type Profile = NonNullable<Answer<"getMyProfile">["profile"]>;

/** The person's own record, which has the mobile the account's answer leaves out. */
export const profile: RecordSource<Profile> = {
  operation: getMyProfile,
  pick: (answer: Answer<"getMyProfile">) => answer.profile,
};

/** The present number is being proved, which the server keeps as a change to itself. */
export const provesPresent = ({ pendingPhone, phone }: Profile) =>
  Boolean(phone) && pendingPhone === phone;

export const unverified = ({ phone, phoneVerified }: Profile) =>
  Boolean(phone) && phoneVerified === false;

/** Where the link in the address-change email says it ended, out of the page's address. */
export const emailStatus = (): string | null =>
  typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get("emailStatus");
