"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { getSetting } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { SectionCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { config as settings } from "../settings/config";
import { isLevel, levelName } from "./places";

type Setting = Answer<"getSetting">["setting"];

const settingAt = (key: string): RecordSource<Setting> => ({
  operation: getSetting,
  params: () => ({ key }),
  pick: (answer: Answer<"getSetting">) => answer.setting,
});
const depthSetting = settingAt("address_division_depth");
const requiredSetting = settingAt("address_division_required");

/** How far down the tree a customer's address is asked, which two settings say. */
export function AddressRules() {
  const { reading } = usePage();
  const { words } = reading;
  const missingReason = useTranslations("pages")("not-set");
  const depth = useRecord(depthSetting);
  const required = useRecord(requiredSetting);
  const error = depth.error ?? required.error;
  const level = String(depth.record?.value ?? "");
  const body = () => {
    if (error)
      return (
        <ReadFailure
          error={error}
          onRetry={() => {
            void depth.refetch();
            void required.refetch();
          }}
        />
      );
    if (!depth.record || !required.record) return <SkeletonText lines={2} />;
    const on = required.record.value === true;
    return (
      <FactList
        layout="aligned"
        items={[
          {
            id: "depth",
            label: words("address-depth"),
            value: isLevel(level) ? levelName(level, reading) : level,
            missingReason,
          },
          {
            id: "required",
            label: words("address-required"),
            value: (
              <Chips
                chips={[{ label: words(on ? "on" : "off"), tone: on ? "success" : "neutral" }]}
              />
            ),
            missingReason,
          },
        ]}
      />
    );
  };
  return (
    <SectionCard
      title={words("address-title")}
      note={words("address-note")}
      actions={
        <Button asChild size="sm" variant="outline">
          <Link
            href={`${settings.views.keys!.path}?${new URLSearchParams({ q: "address_division" })}`}
          >
            {words("address-change")}
          </Link>
        </Button>
      }
    >
      {body()}
    </SectionCard>
  );
}
