"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getSetting } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import { AddressRules } from "./AddressRules";
import { DivisionTree } from "./DivisionTree";
import { Packs } from "./Packs";

const PLACES = "places";
const PACKS = "packs";

/** The tree, and the ready lists that fill it. */
export function DivisionsPage() {
  const { offered, reading } = usePage();
  const { words } = reading;
  const router = useRouter();
  const pathname = usePathname();
  const tab = useSearchParams().get("tab") === PACKS ? PACKS : PLACES;
  return (
    <Tabs
      value={tab}
      onValueChange={(next) =>
        router.replace(next === PLACES ? pathname : `${pathname}?tab=${next}`, { scroll: false })
      }
    >
      <TabsList>
        <TabsTrigger value={PLACES}>{words("tab-places")}</TabsTrigger>
        <TabsTrigger value={PACKS}>{words("tab-packs")}</TabsTrigger>
      </TabsList>
      <TabsContent value={PLACES} className="flex flex-col gap-6">
        {offered(getSetting) && <AddressRules />}
        <DivisionTree />
      </TabsContent>
      <TabsContent value={PACKS}>
        <Packs />
      </TabsContent>
    </Tabs>
  );
}
