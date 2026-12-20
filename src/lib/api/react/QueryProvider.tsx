"use client";
import * as React from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import { createQueryClient } from "../query-client";

/**
 * The cache, mounted once.
 *
 * `useState` with an initialiser rather than a module-level client: on the
 * server a module-level one is shared by every request, which means one
 * operator's data can be served to the next. That is the mistake this wrapper
 * exists to make impossible, and it is a data leak rather than a bug.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(createQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
