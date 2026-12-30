"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle } from "@/components/ui/modal";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { listOrganizationMembers } from "@/lib/api/generated/quarkino-operations";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

interface Organisation {
  id: string;
  key: string;
  name: string;
}

/** The write would leave an organisation with nobody to run it. */
export const leavesNoAdministrator = (error: unknown): error is AppError =>
  isAppError(error) && error.key === "organization.would_leave_no_administrator";

const isOrganisation = (one: unknown): one is Organisation => {
  const { id, name } = (one ?? {}) as Partial<Organisation>;
  return typeof id === "string" && typeof name === "string";
};

/**
 * Why somebody cannot be taken away: the organisations the refusal names, each
 * leading to its members, and the two ways on. Its page needs the `refused-…`
 * words, `members`, `members-of` and `close`.
 */
export function NoAdministrator({ error, onClose }: { error: AppError; onClose: () => void }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const { organizations, total } = error.details ?? {};
  const named = Array.isArray(organizations) ? organizations.filter(isOrganisation) : [];
  const more = typeof total === "number" ? total - named.length : 0;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader>
        <ModalTitle>{words("refused-title")}</ModalTitle>
      </ModalHeader>
      <ModalBody scroll className="flex flex-col gap-5">
        <p className="text-theme-sm text-foreground">{error.message}</p>
        {named.length > 0 && (
          <ItemGroup separated aria-label={words("refused-list")}>
            {named.map(({ id, key, name }) => (
              <Item key={id}>
                <ItemContent>
                  <ItemTitle>
                    <bdi>{name}</bdi>
                  </ItemTitle>
                  <ItemDescription>
                    <bdi>{key}</bdi>
                  </ItemDescription>
                </ItemContent>
                {offered(listOrganizationMembers) && (
                  <ItemActions>
                    <Button asChild size="sm" variant="outline">
                      <Link
                        href={`/people/organizations/${id}`}
                        aria-label={words("members-of", { name })}
                      >
                        {words("members")}
                      </Link>
                    </Button>
                  </ItemActions>
                )}
              </Item>
            ))}
          </ItemGroup>
        )}
        {more > 0 && (
          <p className="text-theme-sm text-foreground-muted">
            {words("refused-more", { count: more })}
          </p>
        )}
        <Note tone="info">
          <strong className="block font-medium">{words("refused-ways")}</strong>
          {words("refused-ways-body")}
        </Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
