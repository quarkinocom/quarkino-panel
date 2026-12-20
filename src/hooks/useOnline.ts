"use client";

import { useSyncExternalStore } from "react";

const subscribe = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

/**
 * Whether the browser believes it has a connection.
 *
 * **A hint, never the truth.** `navigator.onLine` is `true` behind a captive
 * portal, on a network with no route out, and on a server that is simply down;
 * it is `false` only when the machine has no network at all. So what reads
 * this may say *may be offline*, and may never decide whether a request is
 * sent — the request is what finds out.
 *
 * `true` on the server, which has no navigator: the HTML must not render a
 * banner the client then takes away.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}
