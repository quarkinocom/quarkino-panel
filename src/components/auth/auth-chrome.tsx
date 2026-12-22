"use client";

import Link from "next/link";
import * as React from "react";

import Button from "@/components/ui/button";
import { useHydrated } from "@/hooks/useHydrated";
import { ChevronLeft } from "lucide-react";

/**
 * The parts every auth screen draws, written once: the way back, the heading
 * pair, and the failure above the form.
 *
 * There are no provider buttons. Quarkino's administrators sign in with a
 * password and a second factor, and a control the backend cannot answer is
 * absent rather than inert.
 */

/** Back out of the auth screens. Its chevron flips; a `<` means *back*, not *left*. */
export function AuthBackLink({ label, href = "/" }: { label: string; href?: string }) {
  return (
    <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
      <Button asChild variant="ghost" size="sm">
        <Link href={href}>
          <ChevronLeft className="rtl:rotate-180" />
          {label}
        </Link>
      </Button>
    </div>
  );
}

/**
 * The page's own heading and its one line of context.
 *
 * `<h1>`, because this is the whole page — the auth routes have no shell above
 * them to own the level.
 */
export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5 sm:mb-8">
      <h1 className="text-title-sm sm:text-title-md text-foreground mb-2 font-semibold">{title}</h1>
      <p className="text-foreground-muted text-sm">{description}</p>
    </div>
  );
}

/** An auth screen under its back link: one narrow column, centred. */
export function AuthScreen({
  backLabel,
  backHref,
  children,
}: {
  backLabel: string;
  backHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex w-full flex-1 flex-col">
      <AuthBackLink label={backLabel} href={backHref} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">{children}</div>
    </div>
  );
}

/** Why the last attempt failed, above the form and announced. */
export function AuthFailure({ message, requestId }: { message: string; requestId?: string }) {
  return (
    <div
      role="alert"
      className="border-danger bg-danger-subtle text-theme-sm text-foreground rounded-panel border px-4 py-3"
    >
      <p>{message}</p>
      {/* The spec: "Correlates this response with the server log line. Quote
          it to support." */}
      {requestId && (
        <p className="text-theme-xs text-foreground-muted mt-1 font-mono" dir="ltr">
          {requestId}
        </p>
      )}
    </div>
  );
}

/**
 * Where a form that takes a secret goes if the browser ever sends it itself.
 *
 * It should never happen: `AuthForm` cannot be used before its script runs.
 * This is the second line. A form with no method is sent as a GET, and a GET
 * puts every field in the address, where history, logs and the next page's
 * `Referer` keep it. So the method is POST, to a route that reads nothing and
 * sends the browser back to the page it came from.
 */
export const NO_SCRIPT_ACTION = "/api/auth/no-script";

/**
 * A form that takes a password or a code.
 *
 * Everything in it sits in a fieldset that is disabled until the page is live,
 * so nothing can be typed into it and lost, or sent by the browser, before the
 * script that handles it is running. Its children are stacked as the auth
 * screens stack them.
 */
export function AuthForm({
  onSubmit,
  children,
}: {
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  return (
    <form method="post" action={NO_SCRIPT_ACTION} onSubmit={onSubmit} noValidate>
      <fieldset disabled={!hydrated} className="min-w-0 space-y-6">
        {children}
      </fieldset>
    </form>
  );
}
