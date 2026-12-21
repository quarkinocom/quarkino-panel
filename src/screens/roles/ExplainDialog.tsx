"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Heading, HeadingLevelProvider } from "@/components/ui/heading-level";
import { Modal, ModalBody } from "@/components/ui/modal";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import {
  explainPermission,
  listOrganizations,
  listUsers,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Row } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldBindings, Reading } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/PageForm";
import { usePage } from "@/lib/pages/PageProvider";

type Explanation = Answer<"explainPermission">;
type Person = Row<"listUsers", "users">;
type Organization = Row<"listOrganizations", "organizations">;

const BINDINGS: FieldBindings = {
  who: {
    name: "userId",
    choices: {
      operation: listUsers,
      search: { first: { operation: listUsers } },
      choice: ({ id, email, firstName, lastName }: Person, _page, _about, { words }: Reading) => {
        const name = [firstName, lastName].filter(Boolean).join(" ");
        const label = name && email ? words("person-choice", { name, email }) : name || email || id;
        return { value: id, label };
      },
    },
  },
  perm: { name: "permission", rules: { minLength: 3, maxLength: 120 } },
  org: {
    name: "organization",
    choices: {
      operation: listOrganizations,
      choice: ({ key, name }: Organization) => ({ value: key, label: `${name} (${key})` }),
    },
  },
};

/** Which list a field needs. Whoever may not read it asks about themselves, here. */
const NEEDS = { who: listUsers, org: listOrganizations } as const;

function Answered({ answer }: { answer: Explanation }) {
  const { reading } = usePage();
  const { words } = reading;
  const missing = answer.missingCapabilities.join(", ");
  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      <Heading className="text-foreground text-base font-semibold">{words("answer")}</Heading>
      <FactList
        items={[
          {
            id: "result",
            label: words("result"),
            value: (
              <Cell
                kind="chip"
                value={
                  answer.allowed
                    ? { label: words("allowed"), tone: "success" }
                    : { label: words("refused"), tone: "danger" }
                }
              />
            ),
            missingReason: words("refused"),
          },
          {
            id: "reason",
            label: words("reason"),
            value: answer.reasonLabel,
            missingReason: words("refused"),
          },
          {
            id: "who",
            label: words("who"),
            value: <bdi>{answer.subject.displayName}</bdi>,
            missingReason: words("refused"),
          },
          {
            id: "organisation",
            label: words("in-organisation"),
            value: <bdi>{answer.organization.name}</bdi>,
            missingReason: words("refused"),
          },
          answer.allowed
            ? {
                id: "covered-by",
                label: words("covered-by"),
                value: answer.coveredBy ? <Cell kind="code" value={answer.coveredBy} /> : undefined,
                missingReason: words("not-covered"),
              }
            : {
                id: "missing",
                label: words("missing"),
                value: missing ? <Cell kind="code" value={missing} /> : undefined,
                missingReason: words("none-missing"),
              },
        ]}
      />
      {answer.roles.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("none-weighed")}</p>
      ) : (
        <TableScroll label={words("weighed")}>
          <Table>
            <TableCaption>{words("weighed")}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{words("weighed-role")}</TableHead>
                <TableHead numeric>{words("weighed-level")}</TableHead>
                <TableHead>{words("weighed-via")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {answer.roles.map((role) => (
                <TableRow key={role.key}>
                  <TableHead scope="row">
                    <Cell kind="title" value={{ title: role.name }} />
                  </TableHead>
                  <TableCell numeric>
                    <Cell kind="num" value={role.level} />
                  </TableCell>
                  <TableCell>
                    <Cell kind="code" value={role.coversVia ?? words("not-covered")} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <p className="text-theme-sm text-foreground-muted">{words("momentary")}</p>
    </div>
  );
}

/** Asks the server why somebody may or may not do one thing, and shows its answer. */
export function ExplainDialog({ onClose }: CustomDialogProps) {
  const { config, offered, t } = usePage();
  const tPages = useTranslations("pages");
  const api = useApi();
  const [answer, setAnswer] = React.useState<Explanation | null>(null);
  const dialog = config.dialogs.explain!;
  const fields = (dialog.fields ?? []).filter(
    ({ id }) => !(id in NEEDS) || offered(NEEDS[id as keyof typeof NEEDS]),
  );

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <PageForm
          groups={[{ id: "dialog", fields }]}
          bindings={BINDINGS}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast!)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          onSubmit={async (values) => {
            setAnswer(null);
            const asked = Object.entries(values).flatMap(([name, value]) =>
              typeof value === "string" && value.trim() ? [[name, value.trim()]] : [],
            );
            setAnswer(
              await api.request<Explanation>({
                method: explainPermission.method,
                path: explainPermission.path,
                query: Object.fromEntries(asked) as Record<string, string>,
              }),
            );
          }}
        />
        {answer && (
          <HeadingLevelProvider level="nested">
            <Answered answer={answer} />
          </HeadingLevelProvider>
        )}
      </ModalBody>
    </Modal>
  );
}
