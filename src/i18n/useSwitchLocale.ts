"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { reportClientError } from "@/lib/errors/client";

import { setLocale } from "./actions";
import type { Locale } from "./config";

/**
 * Switch the language without leaving the screen, and survive the switch
 * failing.
 *
 * `setLocale` is a server action. It cannot fail on its own terms (it sets a
 * cookie), only in transport: offline, mid-deploy, a server error. Nothing
 * caught that, and the two callers failed in two different wrong ways, measured
 * offline on the production build:
 *
 * | | |
 * |---|---|
 * | the header's switcher | the rejection escaped an async transition, which React 19 hands to the nearest boundary, so a failed language switch **replaced the screen with `RouteError`** |
 * | the palette | `void setLocale(…).then(…)`: an unhandled rejection, and nothing on screen at all |
 *
 * One hook for both, so the two cannot drift again. A failure is the rule
 * `loading-and-feedback` already has for a failed action: the page stays as it
 * was, in the language it was in, and a toast says the switch did not happen.
 * `pending` is the transition's, so it clears on failure as it does on success.
 *
 * **Reported unless the browser is offline.** The operator's own network is
 * nothing a fork's tracker can act on, and every dropped connection would be a
 * report. A server that did not answer is. A server error arrives with Next's
 * digest and `reportClientError` leaves it to the server's own report.
 */
export function useSwitchLocale(): { switchLocale: (locale: Locale) => void; pending: boolean } {
  const router = useRouter();
  const toast = useToast();
  const t = useTranslations("common.locale");
  const [pending, startTransition] = React.useTransition();

  const switchLocale = React.useCallback(
    (locale: Locale) =>
      startTransition(async () => {
        try {
          await setLocale(locale);
        } catch (error) {
          if (navigator.onLine) reportClientError("action", error);
          toast({
            variant: "error",
            title: t("switch-failed"),
            description: t("switch-failed-detail"),
          });
          return;
        }
        router.refresh();
      }),
    [router, toast, t],
  );

  return { switchLocale, pending };
}
