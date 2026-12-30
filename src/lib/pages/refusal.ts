"use client";
import * as React from "react";

import type { AppError } from "@/lib/api/app-error";

/**
 * What the server last refused of the form a control is in. A control that holds
 * many things, a list of rules say, is told which one by the refusal's `details`.
 */
const RefusalContext = React.createContext<AppError | null>(null);

export const RefusalProvider = RefusalContext.Provider;
export const useRefusal = () => React.useContext(RefusalContext);
