"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Heading } from "@/components/ui/heading-level";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { listNotificationProviders } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { humanised } from "@/lib/pages/described-fields";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { useHasWords } from "./channel-form";

type Kind = Answer<"listNotificationProviders">["channels"][number];

const CATALOGUE = {
  operation: listNotificationProviders,
  pick: ({ channels }: Answer<"listNotificationProviders">) => channels,
};

/** Every kind of channel, who can carry it, and how much one message may hold. */
export function ProvidersDialog({ onClose }: CustomDialogProps) {
  const { config, reading } = usePage();
  const { locale, words } = reading;
  const has = useHasWords();
  const tPages = useTranslations("pages");
  const { record: kinds, error } = useRecord(CATALOGUE);

  const facts = ({ limits, providers }: Kind): [id: string, value: string][] => {
    const { bodyMaxChars, buttonDataMaxBytes, buttonsMax, smsParts } = limits;
    return [
      [
        "provider",
        formatList(
          providers.map(({ localizedLabel }) => localizedLabel),
          { locale },
        ),
      ],
      [
        "body",
        bodyMaxChars === null ? words("limit.none") : words("limit.chars", { count: bodyMaxChars }),
      ],
      ...(smsParts
        ? ([
            ["persian", words("limit.part", smsParts.ucs2)],
            ["latin", words("limit.part", smsParts.gsm7)],
          ] as [string, string][])
        : []),
      ...(buttonsMax === null
        ? []
        : ([["buttons", words("buttons-max", { max: buttonsMax })]] as [string, string][])),
      ...(buttonDataMaxBytes === null
        ? []
        : ([["button-data", words("limit.bytes", { count: buttonDataMaxBytes })]] as [
            string,
            string,
          ][])),
    ];
  };
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.providers!} />
      <ModalBody scroll className="flex flex-col gap-6">
        {error && !kinds ? (
          <p className="text-theme-sm text-foreground">{error.message}</p>
        ) : !kinds ? (
          <SkeletonText lines={8} />
        ) : (
          kinds.map((one) => (
            <section key={one.kind} className="flex flex-col gap-2">
              <Heading className="text-foreground font-semibold">
                {has(`kind.${one.kind}`) ? words(`kind.${one.kind}`) : humanised(one.kind)}
              </Heading>
              <FactList
                layout="aligned"
                items={facts(one).map(([id, value]) => ({
                  id,
                  label: words(`limit.${id}`),
                  value,
                  missingReason: tPages("not-set"),
                }))}
              />
            </section>
          ))
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
