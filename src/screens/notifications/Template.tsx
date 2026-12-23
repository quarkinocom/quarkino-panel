"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { SchemaForm } from "@/components/ui/schema-form";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { localeNames, locales } from "@/i18n/config";
import { isAppError } from "@/lib/api/app-error";
import {
  getNotificationTemplate,
  listNotificationProviders,
  previewNotificationTemplate,
  resetNotificationTemplate,
  saveNotificationTemplate,
  testSendNotificationTemplate,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { RecordSource } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { registerPageFields } from "@/lib/pages/fields";
import { PageIcon } from "@/lib/pages/icons";
import { placeRefusal } from "@/lib/pages/PageForm";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  audienceChip,
  kindChip,
  textsOf,
  thisEvent,
  type Audience,
  type OpenText,
  type TextOf,
} from "./notifications";
import {
  buttonsOf,
  limitsOf,
  stateChip,
  templateFields,
  type ChannelLimits,
} from "./template-form";
import { VariableList } from "./Variables";

registerPageFields();

type Saved = Answer<"getNotificationTemplate">;

/** An email is read as it will look, through the sanitiser, which needs the browser. */
const RichTextView = dynamic(() => import("@/components/fields/RichTextView"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-20 w-full" />,
});

const text = (value: unknown) => (typeof value === "string" ? value : "");
const languageOf = (locale: string) =>
  locale in localeNames ? localeNames[locale as keyof typeof localeNames] : locale;

const AUDIENCES: readonly Audience[] = ["USER", "ADMIN", "BOTH"];

/** One text of an event. Which one, the address says: its kind, audience and language. */
export function Template() {
  const { params, reading } = usePage();
  const audience = AUDIENCES.find((one) => one === params.audience) ?? "USER";
  const locale = params.locale ?? reading.locale;
  const source: RecordSource<Saved> = {
    operation: getNotificationTemplate,
    query: () => ({ audience, locale }),
  };
  const read = useRecord(source);
  const event = useRecord(thisEvent);

  if (!read.record) {
    return read.error ? (
      <ReadFailure error={read.error} onRetry={() => void read.refetch()} />
    ) : (
      <SkeletonText lines={6} />
    );
  }
  const saved = read.record;
  const { words } = reading;
  const name = [
    event.record?.label ?? saved.eventKey,
    words(`kind.${saved.channelKind}`),
    languageOf(locale),
    words(`audience.${audience}`),
  ].join(" · ");
  const open: OpenText = {
    eventKey: saved.eventKey,
    kind: saved.channelKind,
    audience,
    locale,
    name,
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Heading className="text-foreground font-semibold">
          <bdi>{name}</bdi>
        </Heading>
        <Chips
          chips={[
            kindChip(saved.channelKind, reading),
            audienceChip(audience, reading),
            ...stateChip(saved, reading),
          ]}
        />
      </div>
      <PageColumns
        main={
          <TemplateForm
            // Another text, or the same one put back, starts the form again.
            key={JSON.stringify([open, saved.subject, saved.body, saved.buttons])}
            saved={saved}
            open={open}
          />
        }
        side={
          <>
            <Card>
              <CardHeader>
                <CardTitle>{words("allowed-variables")}</CardTitle>
              </CardHeader>
              <CardContent>
                <VariableList names={saved.variables} />
              </CardContent>
            </Card>
            {event.record && <OtherTexts texts={textsOf(event.record, locales)} open={open} />}
          </>
        }
      />
    </div>
  );
}

function OtherTexts({ texts, open }: { texts: readonly TextOf[]; open: OpenText }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{words("texts-here")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {texts.map(({ kind, audience, locale }) => {
            const here = kind === open.kind && audience === open.audience && locale === open.locale;
            return (
              <li key={`${kind}:${audience}:${locale}`}>
                <Link
                  href={`${viewHref("template", { channelKind: kind })}?${new URLSearchParams({ audience, locale })}`}
                  aria-current={here ? "page" : undefined}
                  className="text-theme-sm focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 aria-[current=page]:font-semibold"
                >
                  {words("text-of", {
                    kind: words(`kind.${kind}`),
                    language: languageOf(locale),
                    audience: words(`audience.${audience}`),
                  })}
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

/**
 * What the channel holds a text to. Read beside the text and never waited for:
 * the form opens without it, says nothing it would have decided until it is
 * here, and stays that way for somebody who may not read the catalogue or when
 * it cannot be read.
 */
const catalogueLimits: RecordSource<ChannelLimits> = {
  operation: listNotificationProviders,
  pick: (answer: Answer<"listNotificationProviders">, { channelKind }) =>
    channelKind ? limitsOf(answer, channelKind) : undefined,
};

function TemplateForm({ saved, open }: { saved: Saved; open: OpenText }) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const limits = useRecord(offered(listNotificationProviders) ? catalogueLimits : undefined).record;
  const toast = useToast();
  const [previewing, setPreviewing] = React.useState(false);
  const written = React.useRef<FormValues>({ subject: saved.subject, body: saved.body });
  const view = config.views.template!;
  if (view.kind !== "custom" || !view.submit) return null;
  // Reading a text is one right and changing it another.
  if (!offered(saveNotificationTemplate)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <bdi>{saved.subject}</bdi>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {saved.channelKind === "email" ? (
            <RichTextView html={saved.body} />
          ) : (
            <p
              dir="auto"
              className="text-theme-sm text-foreground wrap-anywhere whitespace-pre-wrap"
            >
              {saved.body}
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  const { audience, locale } = open;
  const send = async (values: FormValues) => {
    const buttons = saved.supportsButtons ? buttonsOf(values.buttons) : saved.buttons;
    try {
      await perform(saveNotificationTemplate, {
        body: {
          audience,
          locale,
          subject: text(values.subject),
          body: text(values.body),
          ...(buttons ? { buttons } : {}),
          // The form does not show these two, and the text is saved whole.
          ...(saved.patternArgs ? { patternArgs: saved.patternArgs } : {}),
          ...(saved.patternRef === undefined ? {} : { patternRef: saved.patternRef }),
        } satisfies Body<"saveNotificationTemplate">,
      });
    } catch (error) {
      throw isAppError(error)
        ? placeRefusal(
            error,
            new Map(["subject", "body", "buttons"].map((name) => [name, name])),
            [],
          )
        : error;
    }
  };

  /** What is written now, saved or not. Nothing is sent to anybody. */
  const preview = async () => {
    setPreviewing(true);
    try {
      const made = await perform(previewNotificationTemplate, {
        body: {
          audience,
          locale,
          subject: text(written.current.subject),
          body: text(written.current.body),
        } satisfies Body<"previewNotificationTemplate">,
      });
      tools.open("preview", made, open.name);
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {offered(previewNotificationTemplate) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            startIcon={<PageIcon name="eye" />}
            loading={previewing}
            onClick={() => void preview()}
          >
            {words("preview")}
          </Button>
        )}
        {offered(testSendNotificationTemplate) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            startIcon={<PageIcon name="send" />}
            onClick={() => tools.open("testSend", open, open.name)}
          >
            {words("send-text")}
          </Button>
        )}
        {offered(resetNotificationTemplate) && saved.isCustomized && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            startIcon={<PageIcon name="undo" />}
            onClick={() => tools.open("reset", open, open.name)}
          >
            {words("reset-text")}
          </Button>
        )}
      </div>
      <SchemaForm
        fields={templateFields(saved, reading, limits)}
        defaultValues={{ subject: saved.subject, body: saved.body, buttons: saved.buttons ?? [] }}
        submitLabel={t(view.submit.label)}
        successMessage={t(view.submit.toast ?? view.submit.label)}
        saveBar={{ onCancel: () => tools.go("event") }}
        onChange={(values) => {
          written.current = values;
        }}
        onSubmit={send}
      />
    </div>
  );
}
