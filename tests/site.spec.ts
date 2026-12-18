import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Loading from "../src/app/loading-view";
import { Description } from "../src/app/description";
import { test, expect } from "@playwright/test";
import { recommend, defaults, settings } from "../src/lib/model";
import { sample } from "../src/lib/sample";
import { parseURL } from "../src/lib/youtube";
test("description links keep their visible text and open web URLs only", async ({
  page,
}) => {
  const text =
    "See (https://example.org/wiki/Film_(2024)).\nwww.example.org/watch?a=1&b=2, youtu.be/abc!\nHTTP://example.com/test user@example.org javascript:alert(1) <script>bad()</script>";
  await page.setContent(
    renderToStaticMarkup(createElement(Description, { text })),
  );
  expect(await page.locator("p").textContent()).toBe(text);
  expect(
    await page
      .locator("a")
      .evaluateAll((links) =>
        links.map((link) => (link as HTMLAnchorElement).href),
      ),
  ).toEqual([
    "https://example.org/wiki/Film_(2024)",
    "https://www.example.org/watch?a=1&b=2",
    "https://youtu.be/abc",
    "http://example.com/test",
  ]);
  await expect(page.locator('a[target="_blank"][rel~="noopener"]')).toHaveCount(
    4,
  );
  await expect(page.locator("script")).toHaveCount(0);
});
test("reject invalid sources and normalize video links", () => {
  for (const s of [
    "https://www.youtube.com/shorts/GfO-3Oir-qM",
    "javascript:alert(1)",
    "https://youtube.com.example.org/watch?v=GfO-3Oir-qM",
  ])
    expect(() => parseURL(s)).toThrow();
  expect(parseURL("https://youtu.be/GfO-3Oir-qM?t=2").id).toBe("GfO-3Oir-qM");
});
test("recommendations explain follows and exclude watched or dismissed videos", () => {
  const [a, b, c] = sample.videos,
    r = recommend(
      sample.videos,
      { ...defaults, dismissed: [a.id], follows: [c.channel] },
      [b.id],
      settings,
    );
  expect(r[0].v).toBe(c);
  expect(r[0].reason).toContain("follow");
  expect(r.every((x) => x.v !== a && x.v !== b)).toBeTruthy();
});
test("browse, search, view and restrict access", async ({ page, request }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Recently added" }),
  ).toBeVisible();
  await expect(page.locator(".hero, .pickTrack")).toHaveCount(0);
  await expect(page.locator("article .title").first()).toHaveText(
    sample.videos[0].title,
  );
  const scripts = page.locator("script[src]");
  await expect(scripts).toHaveCount(1);
  await expect(scripts).toHaveAttribute("src", /^\/reader\.js\?v=/);
  const warm = await request.get("/");
  expect(warm.headers()["x-nextjs-cache"]).toBe("HIT");
  expect(warm.headers()["cache-control"]).toContain("s-maxage");
  await expect(page.locator("article")).toHaveCount(12);
  const batch = page.waitForResponse((r) =>
    r.url().includes("/api/feed?cursor="),
  );
  await page
    .getByRole("button", { name: "Load more" })
    .scrollIntoViewIfNeeded();
  const result = await (await batch).json();
  expect(result.items).toHaveLength(2);
  expect(result.next).toBe("");
  expect(result.items[0]).not.toHaveProperty("description");
  expect((await request.get("/api/feed?cursor=invalid")).status()).toBe(400);
  await expect(page.locator("article")).toHaveCount(14);
  await expect(page.locator("article .title")).toHaveText(
    sample.videos.map((v) => v.title),
  );
  await page.locator("#q").fill("black holes");
  await page.locator("#q").press("Enter");
  await expect(page.locator("article")).toHaveCount(1);
  await page.locator("article .title").click();
  await expect(page.locator("script[src]")).toHaveCount(1);
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    /youtube.com\/embed\/zUyH3XhpLTo/,
  );
  await page.goto("/admin");
  await expect(page.getByText("Administration")).toHaveCount(0);
  expect(
    (await request.post("/api", { multipart: { op: "settings" } })).status(),
  ).toBe(503);
});
for (const width of [1440, 820, 375])
  test("responsive " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const visible = page.locator(".gridVideos article:visible");
    await page
      .locator(".gridVideos article:nth-child(-n+3) .thumb img")
      .evaluateAll((images) =>
        Promise.all(
          images.map((image) =>
            (image as HTMLImageElement).decode().catch(() => null),
          ),
        ),
      );
    await expect(visible).toHaveCount(12);
    const sizes = await visible
      .locator(".thumb")
      .evaluateAll((items) =>
        items.map((el) => el.clientWidth / el.clientHeight),
      );
    for (const ratio of sizes) expect(ratio).toBeCloseTo(16 / 9, 1);
    await page.screenshot({ path: "test-results/" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const toggle = page.getByRole("button", {
      name: "Toggle light and dark mode",
    });
    await toggle.click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (width <= 950) {
      await page.getByLabel("Toggle sidebar").click();
      await expect(page.locator("aside")).toBeVisible();
      await page
        .getByRole("link", { name: "Explore", exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(/\/explore$/);
    }
  });
test("paged search and creator filtering", async ({ page }) => {
  await page.goto("/search", { waitUntil: "domcontentloaded" });
  await expect(page.locator("article")).toHaveCount(12);
  const titles = await page.locator("article .title").allTextContents();
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(2);
  for (const title of await page.locator("article .title").allTextContents())
    expect(titles).not.toContain(title);
  await page.goto("/creators?q=netflix", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".person")).toHaveCount(1);
  await page.locator(".person").click();
  await page.getByRole("link", { name: "Filter videos" }).click();
  await expect(page.locator('select[name="creator"]')).toHaveValue("Netflix");
});

test("loading placeholders match the responsive video grid", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const markup = renderToStaticMarkup(createElement(Loading));
  await page.evaluate((html) => {
    document.body.innerHTML = html;
    document.body.className = "closed";
  }, markup);
  for (const [width, count] of [
    [375, 1],
    [820, 2],
    [1440, 3],
    [1720, 4],
  ]) {
    await page.setViewportSize({ width, height: 920 });
    await expect(page.locator(".skeletonCard:visible")).toHaveCount(count);
    await expect(
      page.locator(".skeletonCard:visible .skeletonLine:visible"),
    ).toHaveCount(count * 3);
    await expect(page.locator(".skeletonHero")).toHaveCount(0);
    await expect(page.locator(".skeletonLine").first()).toHaveCSS(
      "animation-name",
      "none",
    );
    for (const theme of ["dark", "light"]) {
      await page.evaluate(
        (value) => (document.documentElement.dataset.theme = value),
        theme,
      );
      const color = await page
        .locator(".thumb")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      await expect(
        page.locator(".skeletonCard .skeletonLine").first(),
      ).toHaveCSS("background-color", color);
    }
  }
});

test("guest refresh rotates watch recommendations without changing the recent feed", async ({
  page,
}) => {
  let loads = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/feed")) loads++;
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const recent = await page.locator("article .title").allTextContents();
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await page.locator("article .title").allTextContents()).toEqual(
    recent,
  );
  await page.locator("article .thumb").first().click();
  const titles = page.locator("[data-recommendations] article .title");
  await expect(titles.first()).toBeVisible();
  const before = await titles.allTextContents();
  await page.reload({ waitUntil: "domcontentloaded" });
  const after = await titles.allTextContents();
  expect(after[0]).not.toBe(before[0]);
  expect(after.sort()).toEqual(before.sort());
  expect(loads).toBe(0);
});

test("missing pages share the themed 404 and offer a route home", async ({
  page,
  request,
}) => {
  for (const path of [
    "/watch/not-a-video",
    "/creator/missing",
    "/category/nothing",
    "/explore/extra",
    "/nothing-here",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text()).toContain("Page not found");
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/watch/not-a-video", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: /Page not found/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Back home" })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(
    page.getByRole("link", { name: "Explore videos" }),
  ).toHaveAttribute("href", "/explore");
  await expect(page.locator("script[src]")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.screenshot({ path: "test-results/missing.jpg" });
});

test("a guest can hide the homepage announcement until local midnight", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 17, 23, 59));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const banner = page.getByRole("region", { name: "Announcement" });
  await expect(
    banner.getByRole("link", { name: "Submit a video" }),
  ).toHaveAttribute("href", "/submit");
  await banner
    .getByRole("button", { name: "Dismiss announcement for today" })
    .click();
  await expect(banner).toBeHidden();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(banner).toBeHidden();
  await page.clock.setFixedTime(new Date(2026, 11, 18, 0, 1));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(banner).toBeVisible();
  await banner.getByRole("link").click();
  await expect(page).toHaveURL(/\/submit$/);
  await expect(banner).toHaveCount(0);
});

test("Featured opens a dedicated guest feed of only featured videos", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const link = page.getByRole("link", { name: "Featured", exact: true });
  await link.click();
  await expect(page).toHaveURL(/\/featured$/);
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Featured" })).toBeVisible();
  await expect(page.locator("article .title")).toHaveText(
    sample.videos.filter((v) => v.featured).map((v) => v.title),
  );
  await expect(page.locator("script[src]")).toHaveCount(1);
  await expect(page.locator(".more")).toHaveCount(0);
  await page
    .locator("article .thumb img")
    .evaluateAll((images) =>
      Promise.all(
        images.map((img) =>
          (img as HTMLImageElement).decode().catch(() => null),
        ),
      ),
    );
  await page.screenshot({ path: "test-results/featured.jpg" });
});

test("sidebar dice opens another active category without loading the icon picker", async ({
  page,
}) => {
  await page.goto("/category/science", { waitUntil: "domcontentloaded" });
  const choices = await page
    .locator('aside a[href^="/category/"]:not([aria-current="page"])')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(choices).not.toContain("/category/science");
  await expect(page.locator('symbol[id^="category-"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Random category" }).click();
  await page.waitForURL((url) => choices.includes(url.pathname));
  await expect(page.locator('aside a[aria-current="page"]')).toHaveAttribute(
    "href",
    new URL(page.url()).pathname,
  );
});

test("video filters apply and clear without losing the search", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.goto("/search?q=wildlife", { waitUntil: "domcontentloaded" });
  const panel = page.locator(".videoFilters");
  const toggle = panel.locator("summary");
  await toggle.click();
  await expect(page.locator("input[name=q]")).toHaveCount(1);
  await panel.getByLabel("Category").selectOption("nature");
  await panel.getByLabel("Creator", { exact: true }).selectOption("Netflix");
  await panel.getByLabel("Published since").fill("2019-01-01");
  await panel.getByLabel("Sort by").selectOption("new");
  await panel.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.locator(".appliedFilters a:not(.clearFilters)"),
  ).toHaveCount(4);
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("#q")).toHaveValue("wildlife");
  await toggle.click();
  await expect(panel.getByLabel("Sort by")).toHaveValue("new");
  await page
    .locator(".videoTools")
    .screenshot({ path: "test-results/filters.jpg" });
  await page.getByRole("link", { name: /Remove creator filter/ }).click();
  await expect(page.locator("article")).toHaveCount(2);
  expect(new URL(page.url()).searchParams.has("creator")).toBe(false);
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/search\?q=wildlife$/);
  await expect(page.locator(".appliedFilters")).toHaveCount(0);
  await page.goto("/category/nature", { waitUntil: "domcontentloaded" });
  await toggle.click();
  await expect(panel.getByLabel("Category")).toHaveValue("nature");
  await expect(page).toHaveURL(/\/category\/nature$/);
  for (const width of [1100, 375]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page
      .locator(".videoTools")
      .screenshot({ path: "test-results/filters-" + width + ".jpg" });
  }
  await panel.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/\/search\?.*category=nature/);
  await page.locator("#q").fill("planet");
  await page.locator("#q").press("Enter");
  await expect(page).toHaveURL(/q=planet.*category=nature/);
});

test("information pages share the new tagline and explain selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  for (const pageName of [
    "about",
    "privacy",
    "terms",
    "support",
    "selection",
  ]) {
    await page.goto("/" + pageName, { waitUntil: "domcontentloaded" });
    await expect(page.locator("footer")).toContainText(
      "Handpicked by humans. Worth your time.",
    );
    await expect(page.locator(".infoPage h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  }
  await expect(page.locator(".infoPage section")).toHaveCount(7);
  await page.screenshot({ path: "test-results/selection.jpg" });
});
