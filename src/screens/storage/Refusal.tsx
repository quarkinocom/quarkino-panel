"use client";
import * as React from "react";

import { ErrorState } from "@/components/ui/error-state";
import type { AppError } from "@/lib/api/app-error";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";

import { instanceOnly } from "./storage";

/**
 * A read that did not come back. Storage belongs to the whole instance, so an
 * operator acting for one organisation is refused by the server whatever they
 * hold (`storage.instance_only`): that is said as what it is, a door that is
 * not theirs from here, with the way to the one that is.
 */
export function Refusal({ error, onRetry }: { error: AppError; onRetry: () => void }) {
  const { words } = usePage().reading;
  if (instanceOnly(error)) {
    return (
      <ErrorState
        kind="forbidden"
        title={words("instance-only-title")}
        message={words("instance-only-body")}
      />
    );
  }
  return <ReadFailure error={error} onRetry={onRetry} />;
}
