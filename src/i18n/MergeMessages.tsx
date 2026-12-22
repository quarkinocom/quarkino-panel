"use client";

import { NextIntlClientProvider, useLocale, useMessages } from "next-intl";
import { useMemo } from "react";
import type React from "react";

import { mergeMessages, type Messages } from "./messages";

/**
 * Lays a route's own messages over the ones the root layout gave the client.
 *
 * A nested provider replaces its parent's messages rather than adding to them;
 * time zone and the rest it inherits, and the locale it has to be told. So the
 * parent's messages are read here and merged, and only the route's part
 * crosses from the server.
 */
export function MergeMessages({
  messages,
  children,
}: {
  messages: Messages;
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const inherited = useMessages() as Messages;
  const merged = useMemo(() => mergeMessages(inherited, messages), [inherited, messages]);
  return (
    <NextIntlClientProvider locale={locale} messages={merged}>
      {children}
    </NextIntlClientProvider>
  );
}
