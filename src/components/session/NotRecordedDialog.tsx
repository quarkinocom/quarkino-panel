"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import type { AppError } from "@/lib/api/app-error";

interface Asked {
  id: number;
  message: string;
  answer: (again: boolean) => void;
}

/**
 * One question for everything that has to be recorded before it is opened: a
 * receipt, a document, an export with personal columns. The server's sentence
 * says what was not opened; here it is only asked whether to try again.
 *
 * `ask` is handed to the API client, so no screen has to know the refusal.
 * Two at once are asked about one after the other.
 */
export function useNotRecorded(): {
  ask: (error: AppError) => Promise<boolean>;
  dialog: React.ReactNode;
} {
  const t = useTranslations("session");
  const [asked, setAsked] = React.useState<readonly Asked[]>([]);
  const sequence = React.useRef(0);

  const ask = React.useCallback(
    (error: AppError) =>
      new Promise<boolean>((answer) => {
        sequence.current += 1;
        const one = { id: sequence.current, message: error.message, answer };
        setAsked((now) => [...now, one]);
      }),
    [],
  );
  const [first] = asked;
  const settle = (again: boolean) => {
    first?.answer(again);
    setAsked((now) => now.filter((one) => one !== first));
  };

  return {
    ask,
    dialog: first && (
      <ConfirmDialog
        key={first.id}
        open
        onOpenChange={(open) => !open && settle(false)}
        title={t("not-recorded-title")}
        description={first.message}
        confirmLabel={t("not-recorded-again")}
        cancelLabel={t("not-recorded-stop")}
        onConfirm={() => settle(true)}
      />
    ),
  };
}
