"use client";

import { RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/useOnline";
import { cn } from "@/lib/cn";

export interface ConnectionBannerProps {
  /**
   * Asks again for what is on screen. The shell passes the cache's
   * `invalidateQueries`; a catalogue cell passes nothing and the button is
   * absent.
   */
  onRefresh?: () => void;
  /**
   * The connection as the caller knows it. Omit it and the browser's own hint
   * is read — which is what the shell does. Passing it is for a surface that
   * has to show a state it is not in, such as the catalogue.
   */
  online?: boolean;
  className?: string;
}

type Phase = "idle" | "offline" | "back";

/**
 * A sentence while the connection is gone, and a way to catch up when it
 * returns.
 *
 * Without it an operator on a train got a spinner or an error per request and
 * never the one fact that explained all of them.
 *
 * - **"May be", not "is".** `navigator.onLine` is only a hint (see
 *   `useOnline`). The banner says what the browser believes; every request
 *   still goes out and finds out for itself.
 * - **Back online offers a refresh, and does not do one.** The cache's
 *   `refetchOnReconnect` is off on purpose in `data-layer` — a reconnect on a
 *   flaky link refetching every query at once is a stampede, and a screen
 *   rewriting itself under an operator mid-edit is worse. So the banner says
 *   the connection is back and puts the refresh in their hands.
 * - **Dismissible, and dismissal lasts until the next change.** Going offline
 *   again after dismissing it shows it again, because that is new news.
 * - **Said once.** One polite live region carries the change; the drawn strip
 *   is not live, or a screen reader would hear every sentence twice.
 */
export function ConnectionBanner({ onRefresh, online, className }: ConnectionBannerProps) {
  const t = useTranslations("connection");
  const browserOnline = useOnline();
  const connected = online ?? browserOnline;

  // The phase follows the connection, and only a change moves it — derived
  // during render, the guarded form, so the banner is right on the render that
  // saw the change rather than one commit later.
  const [state, setState] = React.useState<{
    connected: boolean;
    phase: Phase;
    dismissed: boolean;
  }>({ connected, phase: connected ? "idle" : "offline", dismissed: false });
  if (state.connected !== connected) {
    setState({
      connected,
      phase: connected ? (state.phase === "offline" ? "back" : "idle") : "offline",
      dismissed: false,
    });
  }

  const shown = state.phase !== "idle" && !state.dismissed;
  const back = state.phase === "back";
  const sentence = state.phase === "offline" ? t("offline") : back ? t("back") : "";

  return (
    <>
      {shown && (
        <div
          className={cn(
            "rounded-panel flex flex-wrap items-center gap-3 border px-4 py-2.5",
            back ? "border-success/30 bg-success-subtle" : "border-warning/30 bg-warning-subtle",
            className,
          )}
        >
          {back ? (
            <Wifi aria-hidden="true" className="text-success-strong size-4 shrink-0" />
          ) : (
            <WifiOff aria-hidden="true" className="text-warning-strong size-4 shrink-0" />
          )}
          <p className="text-foreground min-w-0 flex-1 text-sm">{sentence}</p>
          <div className="flex items-center gap-1">
            {back && onRefresh && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onRefresh();
                  setState((current) => ({ ...current, dismissed: true }));
                }}
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                {t("refresh")}
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              aria-label={t("dismiss")}
              onClick={() => setState((current) => ({ ...current, dismissed: true }))}
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {sentence}
      </p>
    </>
  );
}
