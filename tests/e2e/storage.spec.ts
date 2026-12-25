// What the browser keeps of the visitor's books (PRD FR-05, FR-09, FR-20 to FR-23, FR-37), in a
// real database. Most of it needs no graphics and no movement. All of it runs on the laptop;
// its heart, tagged, also on the phone and in the other engines, which keeps CI short.
import { expect, test, type Page } from "@playwright/test";
import {
  backToShelf,
  blankSpine,
  emptyPage,
  openBook,
  openButton,
  skipToShelf,
  takeAndOpen,
  titleField,
  withoutGraphics,
  write,
} from "./helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ contextOptions: { reducedMotion: "reduce" } });

const engines = { tag: "@engines" };

const shelf = (page: Page) => page.locator('.opening[data-view="shelf"]');
const theirs = (page: Page, title: string) => page.getByRole("button", { name: `${title}, Linen` });
const row = (page: Page) => page.getByRole("list", { name: "Your books" }).getByRole("button");
const saved = (page: Page) => page.locator(".save-status");
const counter = (page: Page) => page.getByRole("status");
const notice = (page: Page, words: string) => page.getByRole("alert").filter({ hasText: words });
const removeButton = (page: Page) => page.getByRole("button", { name: "Remove this book" });
const held = (page: Page) => expect(page.locator(".opening")).toHaveAttribute("data-book", "held");

const FULL = "This browser has no room left. Your last change isn't saved.";
const REFUSED = "This browser won't keep your books. They're gone when this tab closes.";
const ELSEWHERE = "This book is open in another tab. Fill it there.";
const DAMAGED = "One book can't be read, so it isn't on the shelf. Nothing was deleted.";

test.beforeEach(async ({ page, browserName }, info) => {
  // The size between the other two adds nothing here.
  const elsewhere = info.project.name === "phone" || browserName !== "chromium";
  test.skip(info.project.name === "tablet" || (elsewhere && !info.tags.includes(engines.tag)));
  await page.addInitScript(withoutGraphics);
});

/** Puts the book in hand or the open one back, and waits until it stands. */
async function putBack(page: Page) {
  await backToShelf(page).click();
  await expect(page.locator(".opening")).toHaveAttribute("data-book", "shelf");
}

/** Writes on a page, then lets go of the box, so that the turn controls are back. */
async function writeAndLetGo(page: Page, text: string, number = 1, down = 0.2) {
  await write(page, text, number, down);
  await page.keyboard.press("Escape");
}

/** Comes to the page as a new visitor does: with movement reduced, the shelf is there at once. */
async function arrive(page: Page) {
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
}

/** Makes a book of the visitor's, writes what is given on its first page, and puts it back. */
async function make(page: Page, title: string, text = "") {
  await takeAndOpen(page, title);
  await expect(openBook(page)).toBeVisible();
  if (text) await write(page, text);
  await expect(saved(page)).toHaveText("Saved");
  await putBack(page);
  await expect(theirs(page, title)).toBeVisible();
}

async function takeAndRead(page: Page, title: string) {
  await theirs(page, title).click();
  await openButton(page).click();
  await expect(openBook(page)).toBeVisible();
}

/** What the database holds, read behind the app's back. */
const stored = (page: Page, store: "books" | "pages") =>
  page.evaluate(
    (store) =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open("foldlore");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction(store).objectStore(store).getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result);
          };
        };
      }),
    store,
  );

test("a reload keeps what was written, the name, and the page it lies open at", engines, async ({ page }) => {
  await arrive(page);
  await takeAndOpen(page, "Tides");
  await writeAndLetGo(page, "Low water at nine");
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByRole("button", { name: "Next page" }).click();
  const at = await counter(page).getAttribute("aria-label");
  await expect(saved(page)).toHaveText("Saved");
  await putBack(page);

  await page.reload();
  await expect(shelf(page)).toBeVisible();
  await takeAndRead(page, "Tides");
  await expect(counter(page)).toHaveAttribute("aria-label", at!);
  while (await page.getByRole("button", { name: "Previous page" }).isEnabled()) {
    const before = await counter(page).getAttribute("aria-label");
    await page.getByRole("button", { name: "Previous page" }).click();
    await expect(counter(page)).not.toHaveAttribute("aria-label", before!);
  }
  await expect(page.getByRole("group", { name: "Low water at nine" })).toBeVisible();
});

test("what is still being typed is written as soon as the page is hidden", engines, async ({ page }) => {
  await arrive(page);
  await takeAndOpen(page, "Tides");
  await expect(saved(page)).toHaveText("Saved");
  const box = (await emptyPage(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.keyboard.type("half a line");
  // Read in the same turn: sooner than the pause after which it is written anyway.
  const kept = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        window.dispatchEvent(new Event("pagehide"));
        const open = indexedDB.open("foldlore");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("pages").objectStore("pages").getAll();
          all.onsuccess = () => resolve((open.result.close(), JSON.stringify(all.result)));
        };
      }),
  );
  expect(kept).toContain("half a line");
});

test("what is still being typed is kept when the page is left", engines, async ({ page, browserName }) => {
  // WebKit drops what a page asks of its database while it is being left (the test above holds
  // the application to asking): there the last moment's typing can be lost with a reload.
  test.skip(browserName === "webkit");
  await arrive(page);
  await takeAndOpen(page, "Tides");
  const box = (await emptyPage(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.keyboard.type("half a line");
  // At once: sooner than the pause after which it is written anyway.
  await page.reload();
  await expect(shelf(page)).toBeVisible();
  await takeAndRead(page, "Tides");
  await expect(page.getByRole("group", { name: "half a line" })).toBeVisible();
});

test("the last opened stands first, from the shelf's own records", async ({ page }) => {
  await arrive(page);
  await make(page, "First");
  await make(page, "Second");
  await expect(row(page)).toHaveCount(2);
  await expect(row(page).first()).toHaveAttribute("aria-label", "Second, Linen");

  await page.reload();
  await expect(row(page).first()).toHaveAttribute("aria-label", "Second, Linen");
  await takeAndRead(page, "First");
  await putBack(page);
  await expect(row(page).first()).toHaveAttribute("aria-label", "First, Linen");
  // A name changed while the book is held is the book's from then on.
  await theirs(page, "Second").click();
  await titleField(page).fill("Third");
  await putBack(page);
  await page.reload();
  await expect(row(page)).toHaveCount(2);
  await expect(theirs(page, "Third")).toBeVisible();
});

test("a reload with a book open lands at the shelf, and Back still leads away", async ({ page }) => {
  await page.goto("about:blank");
  await arrive(page);
  await takeAndOpen(page, "Tides");
  await expect(saved(page)).toHaveText("Saved");
  await page.reload();
  await expect(shelf(page)).toBeVisible();
  await expect(page.locator(".opening")).toHaveAttribute("data-book", "shelf");
  await expect(theirs(page, "Tides")).toBeVisible();
  await page.waitForFunction(() => history.state?.foldlore !== "book");
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("a book open in one tab is not opened in another until it is closed there", engines, async ({ page, context }) => {
  await arrive(page);
  await make(page, "Tides");
  const other = await context.newPage();
  await other.addInitScript(withoutGraphics);
  await other.goto("/");
  await expect(shelf(other)).toBeVisible();

  await takeAndRead(page, "Tides");
  await theirs(other, "Tides").click();
  await openButton(other).click();
  await expect(notice(other, ELSEWHERE)).toBeVisible();
  await held(other);
  await expect(openBook(other)).toHaveCount(0);

  await write(page, "Only here");
  await expect(saved(page)).toHaveText("Saved");
  await putBack(page);
  await openButton(other).click();
  // Read again as it is taken: what the first tab wrote is there.
  await expect(other.getByRole("group", { name: "Only here" })).toBeVisible();
  await expect(notice(other, ELSEWHERE)).toHaveCount(0);
});

test("a tab with an old copy never writes over what another tab saved", async ({ page, context }) => {
  await arrive(page);
  await make(page, "Old name");
  const other = await context.newPage();
  await other.addInitScript(withoutGraphics);
  await other.goto("/");
  await expect(shelf(other)).toBeVisible();

  // Renamed and written in the second tab, while the first still shows what it read before.
  await theirs(other, "Old name").click();
  await titleField(other).fill("New name");
  await openButton(other).click();
  await write(other, "From the second tab");
  await expect(saved(other)).toHaveText("Saved");
  await putBack(other);

  await theirs(page, "Old name").click();
  await held(page);
  await expect(titleField(page)).toHaveValue("New name");
  await openButton(page).click();
  await expect(page.getByRole("group", { name: "From the second tab" })).toBeVisible();
  await putBack(page);
  await expect(theirs(page, "New name")).toBeVisible();
  expect(await stored(page, "books")).toMatchObject([{ title: "New name" }]);
});

test("removing a book asks first, takes its pages, and is for good", engines, async ({ page }) => {
  await arrive(page);
  await blankSpine(page).click();
  await held(page);
  await expect(removeButton(page)).toHaveCount(0);
  await putBack(page);
  await make(page, "Stays");
  await make(page, "Goes", "Soon gone");

  await theirs(page, "Goes").click();
  await removeButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Remove 'Goes' for good?" });
  await expect(dialog).toContainText("Its 12 pages go with it.");
  await expect(dialog.getByRole("button", { name: "Keep it" })).toBeFocused();
  // Escape closes the dialog, and only it.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await held(page);
  await removeButton(page).click();
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toHaveCount(0);

  await removeButton(page).click();
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".opening")).toHaveAttribute("data-book", "shelf");
  await expect(row(page)).toHaveCount(1);
  await expect(theirs(page, "Stays")).toBeFocused();
  expect(await stored(page, "books")).toHaveLength(1);
  expect(await stored(page, "pages")).toHaveLength(12);

  await theirs(page, "Stays").click();
  await removeButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Take one. They're blank.")).toBeVisible();
  await expect(blankSpine(page)).toBeFocused();
  // With no book left, the next visit starts at the folded sheet again.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("foldlore.hasBooks"))).toBeNull();
});

test("a book that cannot be removed stays, with the focus where it was", async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException("no", "UnknownError");
    };
  });
  await arrive(page);
  await make(page, "Stays put");
  await theirs(page, "Stays put").click();
  await removeButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(notice(page, REFUSED)).toBeVisible();
  await held(page);
  await expect(removeButton(page)).toBeFocused();
  expect(await stored(page, "books")).toHaveLength(1);
});

test("a full browser is said, keeps the change, and writes it once there is room", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["put"]>) {
      if ((window as { full?: boolean }).full) throw new DOMException("no room", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  const full = (value: boolean) => page.evaluate((value) => void ((window as { full?: boolean }).full = value), value);
  await arrive(page);
  await takeAndOpen(page, "Tides");
  await expect(saved(page)).toHaveText("Saved");

  await full(true);
  await writeAndLetGo(page, "Not yet kept");
  await expect(notice(page, FULL)).toBeVisible();
  await expect(saved(page)).toHaveText("Not saved");
  await expect(page.getByRole("group", { name: "Not yet kept" })).toBeVisible();
  // It stays until it is dismissed, and the visitor can go on.
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice(page, FULL)).toHaveCount(0);

  await full(false);
  await write(page, "Kept", 1, 0.5);
  await expect(saved(page)).toHaveText("Saved");
  await page.reload();
  await takeAndRead(page, "Tides");
  await expect(page.getByRole("group", { name: "Not yet kept" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Kept", exact: true })).toBeVisible();
});

test("a browser that keeps nothing is said, and the visitor can go on", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("not here", "SecurityError");
    };
    // Where site data is blocked, the locks are refused along with the database.
    LockManager.prototype.request = () => Promise.reject(new DOMException("not here", "SecurityError"));
  });
  await arrive(page);
  await expect(notice(page, REFUSED)).toBeVisible();
  await takeAndOpen(page, "For now");
  await write(page, "Gone with the tab");
  await expect(saved(page)).toHaveText("Not saved");
  await putBack(page);
  await expect(theirs(page, "For now")).toBeVisible();
  await takeAndRead(page, "For now");
  await expect(page.getByRole("group", { name: "Gone with the tab" })).toBeVisible();
  await putBack(page);
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice(page, REFUSED)).toHaveCount(0);
});

test("the database is given up to a newer release in another tab", async ({ page }) => {
  await arrive(page);
  await make(page, "Tides");
  const asked = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const newer = indexedDB.open("foldlore", 2);
        newer.onsuccess = () => resolve((newer.result.close(), "given"));
        newer.onblocked = () => resolve("held on to");
      }),
  );
  expect(asked).toBe("given");
});

test("a book that cannot be read is said, left off the shelf, and left as it is", async ({ page }) => {
  await arrive(page);
  await make(page, "Sound");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("foldlore");
        open.onsuccess = () => {
          const transaction = open.result.transaction("books", "readwrite");
          transaction.objectStore("books").put({ id: "broken", title: 7 });
          transaction.oncomplete = () => resolve(open.result.close());
        };
      }),
  );
  await page.reload();
  await expect(notice(page, DAMAGED)).toBeVisible();
  await expect(row(page)).toHaveCount(1);
  expect(await stored(page, "books")).toContainEqual({ id: "broken", title: 7 });
});

/** Says that there is a book, on a page of the same address that reads none of them. */
async function rememberWithoutBooks(page: Page) {
  await page.goto("/nowhere");
  await page.evaluate(() => localStorage.setItem("foldlore.hasBooks", "1"));
}

test.describe("arriving", () => {
  // The opening is what is passed by, and only a visitor who has not asked for stillness has it.
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("one who has a book arrives at the shelf, before any script of the page has run", async ({ page }) => {
    await page.goto("/");
    const sheet = page.locator(".opening-paper").first();
    await expect(sheet).toBeVisible();
    await skipToShelf(page);
    await make(page, "Tides");

    // As the first paint finds it: the page and its styles, and no script but the one in the head.
    await page.route("**/_next/**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator("html")).toHaveAttribute("data-arrival", "books");
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "Skip to the shelf" })).toBeHidden();
    await page.unroute("**/_next/**/*.js");

    await page.reload();
    await expect(shelf(page)).toBeVisible();
    await expect(theirs(page, "Tides")).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-arrival", /./);
  });

  test("a database that will not be read is not taken to hold no books", async ({ page }) => {
    await rememberWithoutBooks(page);
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("not now", "UnknownError");
      };
    });
    await page.goto("/");
    await expect(notice(page, REFUSED)).toBeVisible();
    await expect(shelf(page)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("foldlore.hasBooks"))).toBe("1");
  });

  test("the drawn room takes its place under the shelf of one who comes back, and can be replayed", async ({ page, context, browserName }, info) => {
    // Drawn in software the room takes its time: once is enough, and on a small window.
    test.skip(browserName !== "chromium" || info.project.name !== "laptop");
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 900, height: 600 });
    await page.goto("/");
    await skipToShelf(page);
    await make(page, "Tides");

    const drawn = await context.newPage();
    await drawn.setViewportSize({ width: 900, height: 600 });
    await drawn.addInitScript(() => {
      const page = window as { shifted?: number; flatAt?: number };
      page.shifted = 0;
      new MutationObserver(() => {
        if (document.querySelector(".flat-room")) page.flatAt ??= performance.now();
      }).observe(document, { childList: true, subtree: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!entry.hadRecentInput) page.shifted! += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await drawn.goto("/");
    await expect(shelf(drawn)).toBeVisible();
    await expect(theirs(drawn, "Tides")).toBeVisible();
    await expect(drawn.locator(".opening")).toHaveAttribute("data-graphics", /webgl2|webgpu/, { timeout: 150_000 });
    await expect(drawn.locator(".opening")).not.toHaveAttribute("data-stocking", /./, { timeout: 150_000 });
    await expect(theirs(drawn, "Tides")).toBeVisible();
    const { shifted, flatAt } = await drawn.evaluate(() => {
      const { shifted, flatAt } = window as { shifted?: number; flatAt?: number };
      return { shifted, flatAt };
    });
    info.annotations.push({ type: "layout shift", description: `${shifted}, flat shelf at ${flatAt ?? "never"}` });
    // A room that is soon drawn is waited for, so that no book moves; only a slow one is stood in for.
    expect(flatAt ?? Infinity).toBeGreaterThanOrEqual(1500);
    // The budget of the performance test.
    expect(shifted!).toBeLessThan(0.1);
    await drawn.getByRole("button", { name: "Replay the opening" }).click();
    await expect(drawn.locator('.opening[data-view="opening"]')).toBeVisible();
  });

  test("the database is the truth where it and what was remembered differ", async ({ page }) => {
    // Remembered, and nothing there: back to the folded sheet.
    await rememberWithoutBooks(page);
    await page.goto("/");
    await expect(page.locator('.opening[data-view="opening"]')).toBeVisible();
    await expect(page.locator(".opening-paper").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("foldlore.hasBooks"))).toBeNull();

    // Not remembered, and a book is there: on to the shelf.
    await skipToShelf(page);
    await make(page, "Tides");
    await page.evaluate(() => {
      localStorage.clear();
      history.replaceState(null, "");
      window.scrollTo(0, 0);
    });
    await page.goto("/?again");
    await expect(shelf(page)).toBeVisible();
    await expect(theirs(page, "Tides")).toBeVisible();
  });
});
