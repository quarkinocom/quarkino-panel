"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/components/ui/toast";
import { locales, localeDirection, localeNames } from "@/i18n/config";
import { isAppError } from "@/lib/api/app-error";
import type { Body } from "@/lib/api/shapes";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";
import { BlockCard } from "@/lib/pages/block-card";

import type { Account } from "./account";

/** The value of the choice that hands the language back to the browser. */
export const BROWSER = "browser";

/** The language the panel turns to once a choice is saved. */
export const localeAfter = (choice: string, browser: string) =>
  choice === BROWSER ? browser.slice(0, 2) : choice;

/**
 * The panel's language, as one card per language this panel speaks and one
 * that leaves it to the browser. Each language is named in itself, as the
 * header's switch names it. Saving it switches the panel to it.
 */
export function LanguageBlock({ record }: { record: Account }) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const saved = record.panelLocale ?? BROWSER;
  const [choice, setChoice] = React.useState(saved);
  const [saving, setSaving] = React.useState(false);
  const labelId = React.useId();
  const helpId = React.useId();

  const block = blocksOf(config.views.account!).find((one) => one.id === "panel-language");
  if (block?.type !== "form" || !block.submit?.operation) return null;
  const { submit } = block;
  const operation = submit.operation!;
  const field = block.fields[0];
  const browser = field?.options?.find((option) => option.id === "like-the-browser");
  const may = offered(operation);

  const choices = [
    ...locales.map((locale) => ({
      value: locale as string,
      label: localeNames[locale],
      description: words(`direction.${localeDirection[locale]}`),
      lang: locale as string,
    })),
    ...(browser
      ? [
          {
            value: BROWSER,
            label: t(browser.label),
            description: browser.description ? t(browser.description) : "",
            lang: undefined,
          },
        ]
      : []),
  ];

  const save = async () => {
    setSaving(true);
    try {
      await perform(operation, {
        body: {
          panelLocale: choice === BROWSER ? null : choice,
        } satisfies Body<"updateAdminAccount">,
      });
      toast({ title: t(submit.toast ?? submit.label), variant: "success" });
      tools.switchLocale(localeAfter(choice, navigator.language));
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {field && (
            <span id={labelId} className="text-theme-sm text-foreground font-medium">
              {t(field.label)}
            </span>
          )}
          {may && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              startIcon={<PageIcon name={submit.icon ?? "check"} />}
              loading={saving}
              disabled={choice === saved}
              onClick={() => void save()}
            >
              {t(submit.label)}
            </Button>
          )}
        </div>
        <RadioGroup
          value={choice}
          onValueChange={setChoice}
          disabled={!may || saving}
          aria-labelledby={field ? labelId : undefined}
          aria-describedby={field?.help ? helpId : undefined}
          orientation="horizontal"
          className="gap-3"
        >
          {choices.map((one) => (
            <RadioGroupItem key={one.value} value={one.value} appearance="card">
              <span className="flex flex-col gap-1">
                <span lang={one.lang} className="text-theme-sm text-foreground font-medium">
                  {one.label}
                </span>
                {one.description && (
                  <span className="text-theme-xs text-foreground-muted">{one.description}</span>
                )}
              </span>
            </RadioGroupItem>
          ))}
        </RadioGroup>
        {field?.help && (
          <p id={helpId} className="text-theme-xs text-foreground-muted">
            {t(field.help)}
          </p>
        )}
      </CardContent>
    </BlockCard>
  );
}
