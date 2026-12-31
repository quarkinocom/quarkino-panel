/**
 * What the library sends that a mistake in would cost somebody: a file as a
 * form, only the texts that were changed, a point between nought and one, and
 * a deletion that is forced only when it is asked to be.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { privateLinkHref, sizeOf } from "../../src/screens/media/media.ts";
import { MediaScreen } from "../../src/screens/media/MediaScreen.tsx";
import { refusal, renderScreen, steppingUp } from "../support/screen.tsx";

const all = { permissions: ["media.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const file = (id: string) => <MediaScreen view="detail" params={{ id }} />;
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

test("a picture without an alt text says so, and a document does not", async () => {
  renderScreen(<MediaScreen view="list" />, all);
  assert.ok((await screen.findAllByText("product-01.png")).length > 0);
  const table = within(screen.getByRole("table"));
  const row = (name: string) => within(table.getByText(name).closest("tr")!);
  assert.ok(row("product-01.png").getByText("Missing"));
  assert.ok(row("price-list.pdf").queryByText("Missing") === null);
  assert.ok(row("banner-home.jpg").getByText("en · fa"));
});

test("a folder leads to what is in it", async () => {
  renderScreen(<MediaScreen view="list" />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Folders" }));
  const dialog = within(await screen.findByRole("dialog"));
  const link = await dialog.findByRole("link", { name: "Banners" });
  assert.match(link.getAttribute("href")!, /^\/content\/media\?.*Banners$/);
});

test("files are sent one at a time, each as a form, and a refused one says why", async () => {
  let refused = 0;
  const { sent } = renderScreen(<MediaScreen view="list" />, {
    ...all,
    answer: ({ method, body }) => {
      if (method !== "POST" || !(body instanceof FormData)) return null;
      if ((body.get("file") as File).name !== "fake.png") return null;
      refused += 1;
      return refusal(422, "VALIDATION_ERROR", "This is not a PNG.");
    },
  });
  fireEvent.click((await screen.findAllByRole("button", { name: "Upload" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  const input = dialog.querySelector("input[type=file]")!;
  fireEvent.change(input, {
    target: {
      files: [
        new File(["x"], "fake.png", { type: "image/png" }),
        new File(["y"], "team.jpg", { type: "image/jpeg" }),
      ],
    },
  });
  assert.ok(await within(dialog).findByText("1 file is in the library"));
  assert.ok(within(dialog).getByText("This is not a PNG."));
  assert.equal(refused, 1);
  const names = writes(sent).map(({ body }) => ((body as FormData).get("file") as File).name);
  assert.deepEqual(names, ["fake.png", "team.jpg"]);
});

test("only the text that was changed is sent, whole", async () => {
  const { sent } = renderScreen(<MediaScreen view="describe" params={{ id: "med_1" }} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Describe banner-home.jpg" }));
  type(await screen.findByDisplayValue("A shop window in autumn"), "A shop window");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    folder: "Banners",
    altText: { en: "A shop window", fa: "ویترین فروشگاه در پاییز" },
  });
});

test("a focal point is typed or cleared, and only a picture has one", async () => {
  const { sent } = renderScreen(file("med_1"), all);
  fireEvent.click(await screen.findByRole("button", { name: "Focal point" }));
  const dialog = within(await screen.findByRole("dialog"));
  type(dialog.getByLabelText(/^x/), "0.25");
  fireEvent.click(dialog.getByRole("button", { name: "Save and cut again" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { focalPoint: { x: 0.25, y: 0.35 } });
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));

  fireEvent.click(screen.getByRole("button", { name: "Focal point" }));
  fireEvent.click(await screen.findByRole("button", { name: "Clear the focus" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.deepEqual(writes(sent)[1]!.body, { focalPoint: null });
});

test("a video takes its poster from the pictures of the library", async () => {
  const { sent } = renderScreen(file("med_2"), all);
  assert.ok(await screen.findByText(/^This video has no poster/));
  assert.ok(screen.queryByRole("button", { name: "Focal point" }) === null);
  fireEvent.click(screen.getByRole("button", { name: "Choose poster" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(await dialog.findByRole("radio", { name: "banner-home.jpg" }));
  fireEvent.click(dialog.getByRole("button", { name: "Set poster" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { posterAssetId: "med_1" });
});

test("a file in use is not deleted until it is asked for anyway", async () => {
  const { sent, pushed } = renderScreen(file("med_1"), all);
  await screen.findByRole("heading", { level: 1, name: "banner-home.jpg" });
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(await dialog.findByText("This file is used in 2 places"));
  const forever = dialog.getByRole("button", { name: "Delete forever" }) as HTMLButtonElement;
  assert.ok(forever.disabled);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "DELETE" } });
  fireEvent.click(forever);
  assert.ok(await dialog.findByText("This file is in use, so it was not deleted."));
  fireEvent.click(dialog.getByRole("switch", { name: "Delete anyway" }));
  fireEvent.click(dialog.getByRole("button", { name: "Delete forever" }));
  await waitFor(() => assert.deepEqual(pushed, ["/content/media"]));
  assert.deepEqual(
    writes(sent).map(({ query }) => query?.force),
    [undefined, "true"],
  );
});

test("the unused files say how many they are, and that the search was cut short", async () => {
  renderScreen(<MediaScreen view="orphans" />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Files not used" }));
  assert.ok(await screen.findByText("The text search was not complete"));
  assert.ok(screen.getByText("7 days"));
  assert.ok((await screen.findAllByText("product-01.png")).length > 0);
  assert.ok(screen.queryByRole("tab") === null);
});

/** A tab as `window.open` hands one back, which a test can look into. */
function fakeTab() {
  const tab = {
    opener: {} as unknown,
    closed: false,
    href: "",
    location: {
      replace(url: string) {
        tab.href = url;
      },
    },
    close() {
      tab.closed = true;
    },
  };
  return tab;
}

const linking = { permissions: ["media.*", "private_links.create"] };

/** Stands in for `window.open` while `run` runs, saying how many writes were out at each call. */
async function withOpen(
  sent: readonly RequestSpec[],
  tab: ReturnType<typeof fakeTab>,
  run: (calls: { writes: number; url?: string; target?: string }[]) => Promise<void>,
) {
  const calls: { writes: number; url?: string; target?: string }[] = [];
  const original = window.open;
  window.open = ((url?: string, target?: string) => {
    calls.push({ writes: writes(sent).length, url, target });
    return tab as unknown as Window;
  }) as typeof window.open;
  try {
    await run(calls);
  } finally {
    window.open = original;
  }
}

/** The dialog that makes the link, opened from the file's own page. */
async function linkDialog() {
  fireEvent.click(await screen.findByRole("button", { name: "Open by a private link" }));
  return within(await screen.findByRole("dialog"));
}

test("a private file opens in a tab made in the click, pointed at its link, which goes with the dialog", async () => {
  const { sent, queryClient } = renderScreen(file("med_5"), linking);
  const tab = fakeTab();
  const dialog = await linkDialog();
  await withOpen(sent, tab, async (calls) => {
    fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
    // Inside the click, before anything is asked, or a browser blocks it as a pop-up.
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.writes, 0);
    assert.equal(calls[0]!.target, "_blank");
    assert.ok(tab.opener === null);
    await waitFor(() => assert.match(tab.href, /\/media\/private\/fixture\.med_5\.original$/));
    assert.equal(tab.closed, false);
    // To hand to somebody, with the time it has left; a second press asks for no other.
    assert.ok(await dialog.findByText(/fixture\.med_5\.original$/));
    assert.ok(dialog.getByText(/^(2:00|1:5\d)$/));
    fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
    assert.match(calls[1]!.url!, /fixture\.med_5\.original$/);
  });
  assert.equal(writes(sent).length, 1);
  fireEvent.click(dialog.getAllByRole("button", { name: "Close" }).at(-1)!);
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  const [mint] = writes(sent);
  assert.equal(mint!.method, "POST");
  assert.equal(mint!.path, "/admin/media/med_5/private-link");
  // Not cached, not written on the page.
  const kept = JSON.stringify([
    queryClient
      .getQueryCache()
      .getAll()
      .map(({ state }) => state.data),
    queryClient
      .getMutationCache()
      .getAll()
      .map(({ state }) => state.data),
  ]);
  assert.ok(!kept.includes("fixture.med_5"));
  assert.ok(!document.body.textContent!.includes("fixture.med_5"));
});

test("the empty tab goes before a fresh factor is asked for, and another opens once it is given", async () => {
  const tabs = [fakeTab(), fakeTab()];
  let closedFirst = false;
  const { ui, answer } = steppingUp(file("med_5"), () => (closedFirst = tabs[0]!.closed));
  const { sent } = renderScreen(ui, { ...linking, answer });
  const dialog = await linkDialog();
  const original = window.open;
  let opened = 0;
  window.open = (() => tabs[opened++] as unknown as Window) as typeof window.open;
  try {
    fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
    await waitFor(() => assert.match(tabs[1]!.href, /fixture\.med_5\.original$/));
  } finally {
    window.open = original;
  }
  assert.equal(closedFirst, true);
  assert.equal(tabs[1]!.closed, false);
  assert.equal(opened, 2);
  assert.equal(writes(sent).length, 2);
});

test("a public file has its own address, and is offered no link of that kind", async () => {
  renderScreen(file("med_1"), linking);
  assert.ok(await screen.findByRole("button", { name: "Copy address" }));
  assert.ok(screen.queryByRole("button", { name: "Open by a private link" }) === null);
});

test("a file opened from its own record says so, as the server words it", async () => {
  const { sent } = renderScreen(file("med_5"), {
    ...linking,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "media.private_link_opened_elsewhere",
                message: "This file is opened from the record it belongs to.",
              },
            },
          }
        : null,
  });
  const tab = fakeTab();
  await withOpen(sent, tab, async () => {
    const dialog = await linkDialog();
    fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
    assert.ok(await dialog.findByText("This file is opened from the record it belongs to."));
    // Asking again would be refused the same way.
    assert.ok(dialog.queryByRole("button", { name: "Open in a new tab" }) === null);
  });
  assert.equal(tab.closed, true);
});

test("without the right to make a link, a file offers none", async () => {
  renderScreen(file("med_5"), all);
  assert.ok(await screen.findByText("This file is private, so it has no preview."));
  assert.ok(screen.queryByRole("button", { name: "Copy address" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Open by a private link" }) === null);
});

test("a link is put after the API's own address, and nothing but a path is taken", () => {
  const api = "https://api.example.test/v1/";
  const origin = "https://panel.example.test";
  assert.equal(
    privateLinkHref("/media/private/abc.def", api, origin),
    "https://api.example.test/v1/media/private/abc.def",
  );
  // With no address of a backend's, the panel's own.
  assert.equal(
    privateLinkHref("/media/private/t", null, origin),
    "https://panel.example.test/media/private/t",
  );
  for (const wrong of [
    "//evil.example/x",
    "javascript:alert(1)",
    "https://evil.example/x",
    "\\evil",
  ]) {
    assert.ok(privateLinkHref(wrong, api, origin) === null, wrong);
  }
});

test("a picture the server will not give is a file sign, not a broken image", async () => {
  renderScreen(<MediaScreen view="list" />, all);
  assert.ok((await screen.findAllByText("product-01.png")).length > 0);
  const table = within(screen.getByRole("table"));
  const picture = table.getByText("product-01.png").closest("tr")!.querySelector("img");
  assert.ok(picture, "the row draws its picture");
  fireEvent.error(picture);
  await waitFor(() =>
    assert.ok(table.getByText("product-01.png").closest("tr")!.querySelector("img") === null),
  );
});

test("a picture's size is said in the reader's own digits, with no grouping", () => {
  assert.equal(sizeOf({ width: 1200, height: 1500 }, { locale: "fa" }), "۱۲۰۰×۱۵۰۰");
  assert.equal(sizeOf({ width: 1200, height: 1500 }, { locale: "en" }), "1200×1500");
  assert.ok(sizeOf({ width: null, height: 10 }, { locale: "en" }) === null);
});

test("a picture that cannot be drawn says so, and leaves the numbers as the way to point", async () => {
  renderScreen(file("med_1"), all);
  fireEvent.click(await screen.findByRole("button", { name: "Focal point" }));
  const dialog = await screen.findByRole("dialog");
  const picture = dialog.querySelector("img")!;
  fireEvent.error(picture);
  assert.ok(
    await within(dialog).findByText(
      "The picture of this file could not be loaded. The file itself is still there.",
    ),
  );
  assert.ok(picture.closest("div")!.classList.contains("hidden"));
  assert.equal(within(dialog).getAllByRole("textbox").length, 2);
});

test("the library's tabs are its kinds and the unfiled files, each counted by the server", async () => {
  const { sent } = renderScreen(<MediaScreen view="list" />, all);
  const tabs = await screen.findByRole("group", { name: "Saved views" });
  await within(tabs).findByRole("button", { name: /^Unfiled \d+$/ });
  const drawn = [...tabs.querySelectorAll("button[aria-pressed]")].map((one) => one.textContent);
  assert.match(drawn[0]!, /^All/);
  assert.deepEqual(
    drawn.slice(1).map((one) => one!.replace(/\s*[\d,]+$/, "")),
    ["Images", "Videos", "SVG", "Files", "Unfiled", "No alt text"],
  );
  // Nowhere keeps a view of files, so none is offered to be saved.
  assert.equal(within(tabs).queryByRole("button", { name: "Save this view" }), null);
  fireEvent.click(within(tabs).getByRole("button", { name: /^Unfiled/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) =>
          /^\/admin\/media\/?$/.test(path) && query?.unfiled === "true" && query?.pageSize !== "1",
      ),
    ),
  );
});

test("choosing a folder clears the unfiled files: the server takes one or the other", async () => {
  const { sent } = renderScreen(<MediaScreen view="list" />, { ...all, search: "?f.unfiled=true" });
  await waitFor(() =>
    assert.ok(
      sent.some(({ path, query }) => /^\/admin\/media\/?$/.test(path) && query?.unfiled === "true"),
    ),
  );
  const folder = (await screen.findByLabelText("Folder")) as HTMLSelectElement;
  await waitFor(() => assert.ok([...folder.options].some(({ value }) => value === "Banners")));
  fireEvent.change(folder, { target: { value: "Banners" } });
  await waitFor(() =>
    assert.ok(
      sent.some(
        ({ path, query }) =>
          /^\/admin\/media\/?$/.test(path) &&
          query?.folder === "Banners" &&
          query?.pageSize !== "1",
      ),
    ),
  );
  const asked = sent.filter(
    ({ path, query }) => /^\/admin\/media\/?$/.test(path) && query?.folder === "Banners",
  );
  assert.ok(asked.every(({ query }) => query?.unfiled === undefined));
});

/** The menu of a row in the library, open. */
async function rowMenu(name: string) {
  assert.ok((await screen.findAllByText(name)).length > 0);
  const table = within(screen.getByRole("table"));
  const row = within(table.getByText(name).closest("tr")!);
  fireEvent.keyDown(row.getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  return within(await screen.findByRole("menu"));
}

test("the library says what it weighs, what the scanner said, and which files are private", async () => {
  const { sent } = renderScreen(<MediaScreen view="list" />, all);
  assert.ok(await screen.findByText(/^9 files • .*MB$/));
  assert.ok(sent.some(({ query }) => query?.withSize === "true"));
  const table = within(await screen.findByRole("table"));
  const row = (name: string) => within(table.getByText(name).closest("tr")!);
  assert.ok(row("old-price-list.xlsx").getByText("Check failed"));
  assert.ok(row("old-price-list.xlsx").getByText("File · private"));
  assert.ok(row("banner-home.jpg").getByText("Clean"));
  // It has an address, and the address answers nobody.
  assert.ok(table.getByText("factory-visit.jpg").closest("tr")!.querySelector("img") === null);
});

test("an address is copied only where it opens for a visitor", async () => {
  renderScreen(<MediaScreen view="list" />, linking);
  const menu = await rowMenu("factory-visit.jpg");
  assert.ok(menu.getByRole("menuitem", { name: "Delete" }));
  assert.ok(menu.queryByRole("menuitem", { name: "Copy address" }) === null);
  assert.ok(menu.queryByRole("menuitem", { name: "Private link" }) === null);
  assert.ok(menu.queryByRole("menuitem", { name: "Check again" }) === null);
});

test("a file never checked says it is served until now, before it is checked", async () => {
  const { sent } = renderScreen(<MediaScreen view="list" />, all);
  const menu = await rowMenu("autumn-sale.webp");
  fireEvent.click(menu.getByRole("menuitem", { name: "Check again" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText(/^This file was never checked and is open now/));
  assert.ok(dialog.getByText(/^If the scanner does not answer/));
  fireEvent.click(dialog.getByRole("button", { name: "Check again" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/media/med_7/rescan");
  assert.ok(await screen.findByText("The file is being checked"));
});

test("nothing is checked again on an instance that checks nothing", async () => {
  renderScreen(file("med_6"), {
    ...all,
    answer: ({ method, path }) =>
      method === "GET" && /^\/admin\/media\/?$/.test(path)
        ? {
            ok: true,
            status: 200,
            body: { assets: [], total: 0, page: 1, pageSize: 1, scanningEnabled: false },
          }
        : null,
  });
  assert.ok(await screen.findByText("This file could not be checked"));
  await waitFor(() => assert.ok(screen.queryByRole("button", { name: "Check again" }) === null));
});

for (const [key, title, way] of [
  ["media.scanning_off", "The file was not checked", "Go to Settings"],
  ["media.rescan_not_needed", "This file was not checked again", "Reload the page"],
] as const) {
  test(`a check that is refused says why and where to go: ${key}`, async () => {
    renderScreen(file("med_6"), {
      ...all,
      capabilities: ["settings:manage"],
      permissions: ["media.*", "settings.*"],
      answer: ({ method }) =>
        method === "POST"
          ? {
              ok: false,
              status: 409,
              body: {
                error: {
                  code: "CONFLICT",
                  key,
                  message: "The server's own sentence.",
                  details: { status: "PENDING" },
                },
              },
            }
          : null,
    });
    fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
    const asked = within(await screen.findByRole("alertdialog"));
    fireEvent.click(asked.getByRole("button", { name: "Check again" }));
    const dialog = within(await screen.findByRole("dialog"));
    assert.ok(dialog.getByRole("heading", { name: title }));
    assert.ok(dialog.getByText("The server's own sentence."));
    assert.ok(dialog.getByText("Being checked"));
    assert.ok(dialog.getByText(way));
  });
}

test("a file held back gets no link, no tab, and the ways out of it", async () => {
  const { sent } = renderScreen(file("med_6"), linking);
  const tab = fakeTab();
  await withOpen(sent, tab, async (calls) => {
    const dialog = await linkDialog();
    fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
    assert.ok(await dialog.findByText(/^This file did not pass its check/));
    assert.equal(calls.length, 0);
    assert.ok(dialog.getByText("Check failed"));
    assert.ok(dialog.getByRole("button", { name: "Upload the file again" }));
    fireEvent.click(await dialog.findByRole("button", { name: "Check again" }));
  });
  assert.ok(await screen.findByRole("alertdialog", { name: /^Check “old-price-list.xlsx” again/ }));
});

test("a file still being checked can be asked for again", async () => {
  const { sent } = renderScreen(file("med_9"), linking);
  const dialog = await linkDialog();
  fireEvent.click(dialog.getByRole("button", { name: "Open in a new tab" }));
  assert.ok(await dialog.findByText("This file is still being checked. Try again in a moment."));
  assert.ok(dialog.getByText("Being checked"));
  fireEvent.click(dialog.getByRole("button", { name: "Try again" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
});

test("ticked files are rehearsed, and deleted only after the word is typed", async () => {
  const { sent } = renderScreen(<MediaScreen view="list" />, all);
  await screen.findAllByText("product-01.png");
  const table = within(screen.getByRole("table"));
  const row = within(table.getByText("product-01.png").closest("tr")!);
  fireEvent.click(row.getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Delete selected" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText(/^Bulk delete never forces/));
  const run = dialog.getByRole("button", { name: "Delete selected" }) as HTMLButtonElement;
  assert.ok(run.disabled);
  fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
  await waitFor(() => assert.ok(screen.queryByRole("alertdialog") === null));
  fireEvent.click(screen.getByRole("button", { name: /^Preview/ }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { action: "delete", ids: ["med_3"], dryRun: true });
  // Nothing was written, so the file is still ticked.
  assert.ok(await screen.findByText("1 file selected"));
});

test("a text in a language that was switched off is there to be emptied", async () => {
  const { sent } = renderScreen(<MediaScreen view="describe" params={{ id: "med_3" }} />, {
    ...all,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/media/med_3"
        ? {
            ok: true,
            status: 200,
            body: {
              asset: {
                id: "med_3",
                kind: "IMAGE",
                mimeType: "image/png",
                sizeBytes: 10,
                originalName: "product-01.png",
                altText: { en: "A mug", fr: "Une tasse" },
                title: {},
                caption: {},
                folder: null,
                focalPoint: null,
                isPrivate: false,
                url: "/x.png",
                variants: {},
                poster: null,
                createdAt: "2026-06-10T09:00:00.000Z",
              },
            },
          }
        : null,
  });
  type(await screen.findByDisplayValue("Une tasse"), "");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { folder: null, altText: { en: "A mug" } });
});
