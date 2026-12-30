"use client";
import * as React from "react";

const BackendAddress = React.createContext<string | null>(null);

/**
 * Where a browser reaches the backend, for the links that go straight to it: a
 * private file's. The root layout reads it from the server's environment. No
 * request of the panel's is made there; those go through its own data route.
 */
export function BackendAddressProvider({
  address,
  children,
}: {
  address: string | null;
  children: React.ReactNode;
}) {
  return <BackendAddress.Provider value={address}>{children}</BackendAddress.Provider>;
}

/** `null` where no backend is configured. */
export const useBackendAddress = (): string | null => React.useContext(BackendAddress);
