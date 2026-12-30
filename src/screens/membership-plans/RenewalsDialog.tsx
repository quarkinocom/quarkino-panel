"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Chip, CustomDialogProps } from "@/lib/pages/binding";
import { Cell, Chips } from "@/lib/pages/cells";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Membership, Renewal } from "./memberships";

const CYCLE: Record<Renewal["status"], Chip["tone"]> = {
  OPEN: "info",
  PAID: "success",
  FAILED: "danger",
};
const ATTEMPT: Record<Renewal["attempts"][number]["outcome"], Chip["tone"]> = {
  PENDING: "info",
  SUCCEEDED: "success",
  SOFT_DECLINE: "warning",
  HARD_DECLINE: "danger",
  AUTHENTICATION_REQUIRED: "warning",
  ERROR: "warning",
};

/**
 * Each cycle a membership was renewed for, and every try at its payment. Why one
 * failed is the outcome in the panel's words: the bank's own are not in the answer.
 */
export function RenewalsDialog({ record, onClose }: CustomDialogProps) {
  const {
    planKey,
    planName,
    renewals = [],
  } = record as Pick<Membership, "planKey" | "planName" | "renewals">;
  const { config, reading } = usePage();
  const { locale, money, words } = reading;
  const tPages = useTranslations("pages");
  const cycles = renewals.toSorted((one, other) => other.cycleNumber - one.cycleNumber);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.renewals!} values={{ name: planName || planKey }} />
      <ModalBody scroll className="flex flex-col gap-6">
        {cycles.length === 0 && (
          <p className="text-theme-sm text-foreground-muted">{words("renewals-none")}</p>
        )}
        {cycles.length > 0 && (
          <ItemGroup separated>
            {cycles.map((cycle) => (
              <Item key={cycle.cycleNumber} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>{words("renewal-cycle", { number: cycle.cycleNumber })}</ItemTitle>
                  <ItemDescription>
                    {[
                      words("renewal-period", {
                        from: formatDate(cycle.periodStart, { locale }),
                        to: formatDate(cycle.periodEnd, { locale }),
                      }),
                      cycle.documentNumber
                        ? words("renewal-invoice", { number: cycle.documentNumber })
                        : words("renewal-no-invoice"),
                    ].join(" · ")}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Cell kind="money" value={money(cycle.amountMinor, cycle.currencyCode)} />
                  <Chips
                    chips={[{ label: words(`renewal.${cycle.status}`), tone: CYCLE[cycle.status] }]}
                  />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
        {cycles
          .filter(({ attempts }) => attempts.length > 0)
          .map(({ attempts, cycleNumber }) => (
            <section key={cycleNumber} className="flex flex-col gap-2">
              <Heading className="text-foreground font-semibold">
                {words("renewal-attempts", { number: cycleNumber })}
              </Heading>
              <ItemGroup separated>
                {attempts
                  .toSorted((one, other) => other.attemptNumber - one.attemptNumber)
                  .map(({ attemptNumber, attemptedAt, outcome }) => (
                    <Item key={attemptNumber}>
                      <ItemContent>
                        <ItemDescription>
                          <time dateTime={attemptedAt}>
                            {formatDateTime(attemptedAt, { locale })}
                          </time>
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Chips
                          chips={[{ label: words(`attempt.${outcome}`), tone: ATTEMPT[outcome] }]}
                        />
                      </ItemActions>
                    </Item>
                  ))}
              </ItemGroup>
            </section>
          ))}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
