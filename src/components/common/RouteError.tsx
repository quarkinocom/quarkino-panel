"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { ErrorState } from "@/components/ui/error-state";
import { useErrorReference } from "@/lib/errors/client";

/**
 * What a route renders when something under it threw.
 *
 * Non-negotiable 5 is *all five states, always*, and until recently the base held
 * it in every component and broke it at the one level a component cannot
 * reach. There was no `error.tsx` anywhere in `src/app`, so a server component
 * that threw — an adapter handed a shape neither spec declares, a
 * `loadBranding` that failed, a fixture that is not there — gave a fork's
 * operator **Next's built-in error page**: English, left-to-right, unbranded,
 * no theme, no navigation, and in production a bare *"Application error: a
 * server-side exception has occurred"*.
 *
 * The panel already owns the right answer everywhere else. `ErrorState` speaks
 * `AppError`, makes retry a *type error* on 403 and 404, and is what every
 * list, shell and section draws when it fails. This is that component, at the
 * route boundary, and the two `error.tsx` files that mount it are one line
 * each — because where a boundary sits is the only thing that differs between
 * them, and a recent case is a fresh reminder of what two copies of one page cost.
 *
 * **Nothing from the error reaches the screen but the digest.** `AppError` is
 * built from an allowlist precisely so a backend's stack trace cannot surface,
 * and what arrives here is a *raw* `Error` that has been through none of that.
 * Next already replaces a server component's message with a generic one in
 * production — but a **client** component's error keeps its original message,
 * and that is the half a rule "it is safe in production" would miss.
 * `ErrorState`'s own `message` prop says it takes a normalised
 * `AppError.message` and never an exception; it is not passed one. The digest
 * goes in `requestId`, which is what an operator quotes to support and what
 * matches the line in the server's log.
 *
 * **A client error has no digest**, so until recently its reference was empty: the
 * operator had nothing to quote, and nothing had been sent that a reference
 * could find. It gets one made in the browser now, and the same reference goes
 * to the reporter in `src/config/error-reporting.ts`. The boundary reports what
 * it catches itself, once per error, whichever boundary it is.
 */
export function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("feedback");
  const reference = useErrorReference("route", error);

  return (
    <div className="flex min-h-96 items-center justify-center p-6">
      <ErrorState
        kind="error"
        // The error is the page: whatever drew the route's `h1` is what threw,
        // so this title is the only one there is.
        level={1}
        title={t("route-error-title")}
        requestId={reference}
        onRetry={retry}
      />
    </div>
  );
}
