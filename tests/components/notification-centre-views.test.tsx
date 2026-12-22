import assert from "node:assert/strict";
import test from "node:test";

/**
 * NotificationCentre's unread view, its relative day headings, and a badge
 * that moves only when the server's count rises.
 */
import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";

import { renderPanel } from "../support/render.tsx";
import { ClockProvider } from "../../src/hooks/useNow.tsx";
import {
  NotificationCentre,
  type NotificationSource,
} from "../../src/components/ui/notification-centre.tsx";
import type { NotificationInbox } from "../../src/lib/notifications/types.ts";

const NOW = Date.parse("2026-09-26T09:00:00Z");
const inbox: NotificationInbox = {
  items: [
    { id: "a", title: "Export finished", at: "2026-09-26T08:00:00Z", read: false },
    { id: "b", title: "Key rotated", at: "2026-09-25T10:00:00Z", read: true },
    { id: "c", title: "Quota warning", at: "2026-09-22T10:00:00Z", read: false },
  ],
  unread: 2,
};
const source: NotificationSource = {
  list: async () => inbox,
  markRead: async () => {},
};

const settle = (ms = 30) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

async function mount(locale: "en" | "fa" = "en", caption?: string) {
  // `gcTime: Infinity` schedules no collection timer; the default five minutes
  // kept `node --test` from exiting.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } },
  });
  const view = renderPanel(
    <ClockProvider now={NOW}>
      <NotificationCentre source={source} caption={caption} />
    </ClockProvider>,
    { locale, queryClient },
  );
  await settle();
  return { ...view, queryClient };
}

const bell = (container: HTMLElement) => container.querySelector("button")!;
const badge = (container: HTMLElement) => bell(container).querySelector("span[aria-hidden]");

async function openBell(container: HTMLElement) {
  fireEvent.click(bell(container));
  // The list behind the bell is loaded when it first opens; its filter is
  // there once it has.
  await waitFor(() => assert.ok(document.querySelector('[role="dialog"] [role="radio"]')));
  await settle();
}

test("the two most recent days are named relatively, older ones keep the date", async () => {
  const { container, layerRoot } = await mount();
  await openBell(container);
  const headings = [...layerRoot.querySelectorAll("h3 time")].map((node) => node.textContent);
  assert.equal(headings[0], "Today");
  assert.equal(headings[1], "Yesterday");
  assert.doesNotMatch(headings[2] ?? "", /day/i);
  // The day is still on the element for anyone who needs it.
  assert.equal(layerRoot.querySelector("h3 time")?.getAttribute("datetime"), "2026-09-26");
});

test("a bell with a caption is named from inside, so no label has to repeat its digits", async () => {
  const { getByRole } = await mount("en", "Notifications");
  const trigger = getByRole("button", { name: "Notifications, 2 unread" });
  assert.equal(trigger.hasAttribute("aria-label"), false);
});

test("in Persian the words are the platform's own", async () => {
  const { container, layerRoot } = await mount("fa");
  await openBell(container);
  const headings = [...layerRoot.querySelectorAll("h3 time")].map((node) => node.textContent);
  assert.equal(headings[0], "امروز");
  assert.equal(headings[1], "دیروز");
});

test("the unread switch carries the count and shows only what is unread", async () => {
  const { container, layerRoot } = await mount();
  await openBell(container);
  const unread = [...layerRoot.querySelectorAll('[role="radio"]')].find((node) =>
    node.textContent?.startsWith("Unread"),
  )!;
  assert.equal(unread.textContent, "Unread (2)");
  fireEvent.click(unread);
  await settle();
  const titles = [...layerRoot.querySelectorAll("li")].map((li) => li.textContent);
  assert.equal(titles.length, 2);
  assert.ok(titles.every((title) => !title?.includes("Key rotated")));
});

test("the badge pops when the count rises, and not on the first answer", async () => {
  const { container, queryClient } = await mount();
  assert.ok(badge(container), "a badge for two unread");
  assert.ok(!badge(container)!.className.includes("animate-badge-pop"), "arriving is not rising");

  await act(async () => {
    queryClient.setQueryData(["notifications", "me"], { ...inbox, unread: 3 });
  });
  // TanStack notifies its observers on a later tick, not inside `act`.
  await settle();
  assert.equal(badge(container)!.textContent, "3");
  assert.ok(badge(container)!.className.includes("animate-badge-pop"), badge(container)!.className);
});

test("a falling count does not pop", async () => {
  const { container, queryClient } = await mount();
  await act(async () => {
    queryClient.setQueryData(["notifications", "me"], { ...inbox, unread: 1 });
  });
  await settle();
  assert.equal(badge(container)!.textContent, "1");
  assert.ok(!badge(container)!.className.includes("animate-badge-pop"));
});
