"use client";
import * as React from "react";

import type { ApiClient } from "../transport";

/**
 * Which backend this panel is talking to, made available once.
 *
 * A component never constructs a client, because constructing one means naming
 * a base URL and an adapter — and naming an adapter is naming a backend, which
 * is the thing nothing above `src/lib/api/` is allowed to know.
 */
const ApiContext = React.createContext<ApiClient | null>(null);

export function ApiProvider({
  client,
  children,
}: {
  client: ApiClient;
  children: React.ReactNode;
}) {
  return <ApiContext.Provider value={client}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiClient {
  const client = React.useContext(ApiContext);
  if (!client) {
    throw new Error(
      "useApi() outside an <ApiProvider>. The panel has no default backend on purpose — " +
        "a fork chooses one, and a component that reaches for a fallback would be choosing " +
        "for it.",
    );
  }
  return client;
}
