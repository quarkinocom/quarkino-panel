import { test as base, expect, type Page } from "@playwright/test";

export { expect };

/** What the page said, printed where a run fails: nobody has to fetch a picture to see it. */
export const test = base.extend<{ told: void }>({
  told: [
    async ({ page }, use, info) => {
      const calls: string[] = [];
      page.on("response", (response) => {
        if (!response.url().includes("/api/")) return;
        const { pathname, search } = new URL(response.url());
        const at =
          calls.push(`${response.request().method()} ${pathname}${search} ${response.status()}`) -
          1;
        if (response.status() < 400) return;
        // Written at once and added to: a page that is left takes its bodies with it.
        void response.text().then(
          (body) => (calls[at] += ` ${body.slice(0, 400)}`),
          () => undefined,
        );
      });
      await use();
      if (info.status === info.expectedStatus) return;
      console.log(`--- ${info.title}: ${page.url()}`);
      console.log(calls.slice(-40).join("\n") || "no call was made");
      const open = page.getByRole("dialog").last();
      const shown = (await open.count()) > 0 ? open : page.locator("body");
      console.log((await shown.ariaSnapshot().catch(() => "")).slice(0, 7000));
    },
    { auto: true },
  ],
});

/** One read through the panel's own server, as the page makes it. */
export async function read<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api/backend${path}`);
  expect(response.ok(), `${path} answered ${response.status()}`).toBe(true);
  return (await response.json()) as T;
}

/** One write through the panel's own server, for what a journey needs and is not about. */
export async function write<T>(page: Page, path: string, body: unknown): Promise<T> {
  const { status, text } = await page.evaluate(
    async ([to, sent]) => {
      const response = await fetch(to, {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
        body: sent,
      });
      return { status: response.status, text: await response.text() };
    },
    [`/api/backend${path}`, JSON.stringify(body)] as const,
  );
  expect(status, `${path} answered ${text.slice(0, 400)}`).toBeLessThan(300);
  return JSON.parse(text) as T;
}

/** Presses the page's own action, behind `⋯` where it is folded. */
export async function act(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true }).first();
  const more = page
    .locator("header, main")
    .getByRole("button", { name: /^Actions for / })
    .first();
  await expect(button.or(more).first()).toBeVisible();
  // An action in sight may be drawn a moment after the menu: what decides it is read on its own.
  const seen = await button.waitFor({ timeout: 2_000 }).then(
    () => true,
    () => false,
  );
  if (seen) return button.click();
  await more.click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** Presses an entry of the `⋯` of the row that names this. */
export async function rowAct(page: Page, row: string, name: string) {
  const found = page.getByRole("row").filter({ hasText: row }).first();
  await found.getByRole("button", { name: /^Actions/ }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** Answers the dialog that is open by its last button, and waits for it to go. */
export async function confirm(page: Page, name?: string | RegExp) {
  const dialog = page.locator("[role=dialog], [role=alertdialog]").last();
  await expect(dialog).toBeVisible();
  const word = dialog.getByRole("textbox", { name: /^Type / });
  if (await word.count()) {
    const asked = /[“"']([^”"']+)[”"']/.exec((await dialog.textContent()) ?? "")?.[1];
    if (asked) await word.fill(asked);
  }
  await (name ? dialog.getByRole("button", { name }) : dialog.getByRole("button")).last().click();
  await expect(dialog).toHaveCount(0);
}
