import { getMessages } from "next-intl/server";
import type React from "react";

import { MergeMessages } from "./MergeMessages";
import { pickMessages, type Messages } from "./messages";

/**
 * The messages only this route reads, handed to the client components under it.
 *
 * The root layout gives the browser every namespace but the route-scoped ones
 * (`routeScopedNamespaces`), which would otherwise ride in every response. A
 * page names the parts it needs — `namespaces={["screens.<id>"]}` — and
 * `scripts/check-route-messages.mjs` fails a page whose screen reads one it
 * did not name.
 */
export async function RouteMessages({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: React.ReactNode;
}) {
  const all = (await getMessages()) as Messages;
  return <MergeMessages messages={pickMessages(all, namespaces)}>{children}</MergeMessages>;
}
