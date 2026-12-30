"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { PageIcon } from "@/lib/pages/icons";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { declared, iconOf, unlockName, type Entitlement } from "./entitlements";

/** Each by its name, with its key under it and the part of the shop it opens. */
function UnlockList({
  keys,
  known,
}: {
  keys: readonly string[];
  known: readonly Entitlement[] | undefined;
}) {
  const { reading } = usePage();
  return (
    <ItemGroup separated>
      {keys.map((key) => {
        const surface = known?.find((one) => one.key === key)?.surface;
        return (
          <Item key={key}>
            <ItemMedia variant="icon">
              <PageIcon name={iconOf(key)} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{unlockName(key, reading)}</ItemTitle>
              <ItemDescription>
                <bdi dir="ltr">{key}</bdi>
              </ItemDescription>
            </ItemContent>
            {surface && (
              <ItemActions>
                <Chips chips={[{ label: reading.words(`surface.${surface}`), tone: "neutral" }]} />
              </ItemActions>
            )}
          </Item>
        );
      })}
    </ItemGroup>
  );
}

/** What one plan unlocks. The surfaces come beside it, and the list does not wait for them. */
export function PlanUnlocks({ record }: { record: Answer<"getMembershipPlan">["plan"] }) {
  const { offered, reading } = usePage();
  const { record: known } = useRecord(offered(declared.operation) ? declared : undefined);
  const keys = record.entitlements ?? [];
  return keys.length > 0 ? (
    <UnlockList keys={keys} known={known} />
  ) : (
    <p className="text-theme-sm text-foreground-muted">{reading.words("no-unlocks")}</p>
  );
}

export function EntitlementsDialog({ onClose }: CustomDialogProps) {
  const { config } = usePage();
  const tPages = useTranslations("pages");
  const { record: known, error, refetch } = useRecord(declared);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.entitlements!} />
      <ModalBody scroll>
        {known ? (
          <UnlockList keys={known.map(({ key }) => key)} known={known} />
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={5} />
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
