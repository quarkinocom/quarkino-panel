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
import { refusal, renderScreen } from "../support/screen.tsx";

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

test("a private file opens in a tab made in the click, pointed at its link, which is kept nowhere", async () => {
  const { sent, queryClient } = renderScreen(file("med_5"), linking);
  const tab = fakeTab();
  await withOpen(sent, tab, async (calls) => {
    fireEvent.click(await screen.findByRole("button", { name: "Open private file" }));
    // Inside the click, before anything is asked, or a browser blocks it as a pop-up.
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.writes, 0);
    assert.equal(calls[0]!.target, "_blank");
    assert.ok(tab.opener === null);
    await waitFor(() => assert.match(tab.href, /\/media\/private\/fixture\.med_5\.original$/));
    assert.equal(tab.closed, false);
  });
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

test("a public file is refused a link: the tab is closed and the server's words are shown", async () => {
  const { sent } = renderScreen(file("med_1"), linking);
  const tab = fakeTab();
  await withOpen(sent, tab, async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Open private file" }));
    assert.ok(await screen.findByText("This file is public: use its ordinary address."));
  });
  assert.equal(tab.closed, true);
  assert.equal(tab.href, "");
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
    fireEvent.click(await screen.findByRole("button", { name: "Open private file" }));
    assert.ok(await screen.findByText("This file is opened from the record it belongs to."));
  });
  assert.equal(tab.closed, true);
});

test("without the right to make a link, a file offers none", async () => {
  renderScreen(file("med_5"), all);
  assert.ok(await screen.findByRole("button", { name: "Copy address" }));
  assert.ok(screen.queryByRole("button", { name: "Open private file" }) === null);
});

test("a link is put after the API's own address, and nothing but a path is taken", () => {
  const asset = { id: "med_5", url: "https://api.example.test/v1/media/med_5" };
  const origin = "https://panel.example.test";
  assert.equal(
    privateLinkHref("/media/private/abc.def", asset, origin),
    "https://api.example.test/v1/media/private/abc.def",
  );
  // A file the server answers by a path alone is opened beside the panel.
  assert.equal(
    privateLinkHref("/media/private/t", { id: "med_5", url: "/media/med_5" }, origin),
    "https://panel.example.test/media/private/t",
  );
  for (const wrong of [
    "//evil.example/x",
    "javascript:alert(1)",
    "https://evil.example/x",
    "\\evil",
  ]) {
    assert.ok(privateLinkHref(wrong, asset, origin) === null, wrong);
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
    ["Images", "Videos", "SVG", "Files", "Unfiled"],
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
