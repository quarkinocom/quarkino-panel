import { getPublicConfig } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { keep, readKept } from "@/lib/pages/kept";
import { unsubscribeFromPush } from "@/lib/push";

export type Device = Row<"listMyPushDevices", "devices">;

/** What a browser subscribes with, or `null` while the instance sends no push to browsers. */
export const pushKey: RecordSource<{ key: string | null }> = {
  operation: getPublicConfig,
  pick: ({ push }: Answer<"getPublicConfig">) => ({ key: push.vapidPublicKey }),
};

/**
 * Which device this browser is. The list never says, so the id its
 * registration answered is kept here, and forgotten when the operator leaves:
 * signing out takes the registration too.
 */
const HERE = "push-device";
export const isHere = ({ id }: Device) => readKept(HERE) === id;
export const rememberHere = (id: string) => keep(HERE, id);

/** The browser's own half of a device that was removed, if it was this one. */
export function forgetDevice(device: Device): void {
  if (!isHere(device)) return;
  keep(HERE, "");
  void unsubscribeFromPush().catch(() => {
    // The server sends to it no more, which is what was asked.
  });
}
