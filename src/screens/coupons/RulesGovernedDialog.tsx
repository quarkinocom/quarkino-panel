"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { getCouponRulebook } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { AskedAgain, CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/** Somebody published the promotion while the code's rules were being written: the way is there. */
export function RulesGovernedDialog({ record, onClose }: CustomDialogProps) {
  const { reason, record: coupon } = record as AskedAgain<Answer<"getCoupon">["coupon"]>;
  const { config, offered, t, viewHref } = usePage();
  const tPages = useTranslations("pages");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={{ ...config.dialogs.rulesGoverned!, body: undefined }} />
      <ModalBody>
        <p className="text-theme-sm text-foreground leading-prose">
          {t("dialogs.rulesGoverned.body", { reason })}
        </p>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        {coupon.rulebookId && offered(getCouponRulebook) && (
          <Button asChild>
            <Link href={viewHref("rulebook", { id: coupon.rulebookId })}>
              {t("dialogs.rulesGoverned.confirm.label")}
            </Link>
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
