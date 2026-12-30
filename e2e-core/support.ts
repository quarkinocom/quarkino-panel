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

/** Presses the page's own action, behind `⋯` where it is folded. */
export async function act(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  if (
    await button
      .first()
      .isVisible()
      .catch(() => false)
  )
    return button.first().click();
  await page
    .locator("header, main")
    .getByRole("button", { name: /^Actions for / })
    .first()
    .click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
