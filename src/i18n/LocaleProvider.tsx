"use client";

import { DirectionProvider } from "@radix-ui/react-direction";
import { NextIntlClientProvider } from "next-intl";

import { TooltipProvider } from "@/components/ui/tooltip";
import type React from "react";

import { defaultTimeZone, localeDirection, type Locale } from "./config";

type Messages = Record<string, unknown>;

/**
 * Makes messages available to client components, and tells Radix which way the
 * layout runs so every popper, menu and drawer mirrors without each call site
 * flipping `side` and `align` by hand.
 */
export function LocaleProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  /**
   * Passed explicitly rather than inherited. This component is a client
   * boundary, and messages cannot cross one implicitly — without this, every
   * `t()` renders its own key instead of the translation.
   */
  messages: Messages;
  children: React.ReactNode;
}) {
  return (
    // `timeZone` is passed for the same reason `locale` and `messages` are:
    // this is a client boundary and nothing crosses it implicitly.
    // `getRequestConfig` sets it for server components, so the warning only
    // appears once a *client* component formats something — which is why it
    // surfaced on the sign-in form rather than anywhere earlier. Without it the
    // server formats in UTC and the browser formats in whatever zone the
    // operator is in, and the two hydrate into a mismatch.
    <NextIntlClientProvider locale={locale} messages={messages} timeZone={defaultTimeZone}>
      <DirectionProvider dir={localeDirection[locale]}>
        {/* One provider so the open delay is shared: the first tooltip waits,
            neighbours are instant. Per-tooltip providers lose that. */}
        <TooltipProvider delayDuration={300} skipDelayDuration={200}>
          {children}
        </TooltipProvider>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}
