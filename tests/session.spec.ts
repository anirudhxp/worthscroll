import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
const origin = "http://localhost:3129";
test("Appwrite SDK session cookie, ownership, CSRF and admin checks using a local provider fixture", async ({
  request,
  page,
}) => {
  let labels: string[] = [],
    verified = true;
  let videoReads = 0;
  let profileReads = 0,
    historyReads = 0;
  const saved = Array.from(
    { length: 14 },
    (_, i) => "saved" + String(i).padStart(6, "0"),
  );
  let count = 0,
    measure = false;
  const fixtures = Array.from({ length: 250 }, (_, i) => ({
    id: "fixture" + String(i).padStart(4, "0"),
    title:
      "Example " +
      i +
      " with a very long title that wraps across multiple lines",
    channel: "fixture",
    category: "science",
    published: "2026-01-01",
    thumbnail: "/icon.svg",
    seconds: 19,
    featured: i % 2 === 0 && i < 28,
    tags: [],
    status: "approved",
    available: true,
    embeddable: true,
    reviewed: true,
  }));
  let compact: string[] | undefined;
  let legacy = fixtures.slice(90, 140).map((v) => v.id);
  let writesToHistory = 0,
    legacyOnly = false;
  let measuredVideos = 0;
  const requests: {
    table: string;
    limit: number;
    filters: { method: string; attribute: string; values: string[] }[];
  }[] = [];
  let course: { value: string } | undefined;
  let storedSettings: { value: string } | undefined;
  const writes: Record<string, string>[] = [];
  const server = createServer(async (req, res) => {
    const path = req.url!.split("?")[0];
    res.setHeader("Content-Type", "application/json");
    const send = (v: object) => res.end(JSON.stringify(v));
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (
      path.endsWith("/sessions/email") &&
      req.headers["x-appwrite-key"] === "test-key"
    )
      return send({
        userId: "alice",
        secret: "session-token",
        expire: new Date(Date.now() + 3600000).toISOString(),
      });
    if (
      path === "/v1/account" &&
      req.headers["x-appwrite-session"] === "session-token"
    )
      return send({
        $id: "alice",
        email: "alice@example.com",
        name: "Alice",
        emailVerification: verified,
        labels,
      });
    if (path.endsWith("/user_profiles/rows") && req.method === "PATCH") {
      const payload = JSON.parse(raw);
      if (payload.data.history) {
        if (legacyOnly) {
          res.statusCode = 400;
          return send({
            code: 400,
            type: "row_invalid_structure",
            message: "Unknown attribute: history",
          });
        }
        compact = payload.data.history;
        writesToHistory++;
        return send({ rows: [{ history: compact }], total: 1 });
      }
    }
    if (path.endsWith("/watch_history/rows") && req.method === "DELETE") {
      expect(raw).toContain("alice");
      legacy = [];
      return send({ rows: [], total: 0 });
    }
    if (
      req.method === "POST" ||
      req.method === "PUT" ||
      req.method === "PATCH"
    ) {
      if (path.includes("/settings/rows/pl-")) course = JSON.parse(raw).data;
      if (path.endsWith("/settings/rows/public"))
        storedSettings = JSON.parse(raw).data;
      writes.push(JSON.parse(raw).data);
      return send({});
    }
    if (
      measure &&
      path.includes("/tables/") &&
      !path.includes("user_profiles") &&
      !path.includes("watch_history")
    )
      count++;
    if (path.endsWith("/settings/rows/public") && storedSettings)
      return send(storedSettings);
    if (path.includes("/settings/rows/pl-") && course) return send(course);
    if (path.endsWith("/settings/rows") && course)
      return send({ rows: [{ ...course, $id: "pl-" + "a".repeat(32) }] });
    if (path.includes("/videos/rows/")) return send(fixtures[14]);
    if (path.includes("/channels/rows/"))
      return send({
        id: "fixture",
        name: "Fixture",
        status: "approved",
        avatar: "",
      });
    if (path.endsWith("/categories/rows/science"))
      return send({ slug: "science", active: true });
    if (path.endsWith("/videos/rows")) videoReads++;
    if (path.endsWith("/user_profiles/rows/alice")) {
      profileReads++;
      if (writes.length)
        return send({
          saved,
          history: compact,
          $updatedAt: "2026-12-17T15:00:00Z",
        });
    }
    if (path.endsWith("/videos/rows") || path.endsWith("/channels/rows")) {
      const filters = [...new URL(req.url!, origin).searchParams]
        .filter(([name]) => name.startsWith("queries"))
        .map(([, value]) => JSON.parse(value));
      const table = path.split("/").at(-2)!;
      requests.push({
        table,
        limit: filters.find((f) => f.method === "limit")?.values[0],
        filters,
      });
      const ids: string[] =
        filters.find((f) => f.method === "equal" && f.attribute === "id")
          ?.values || [];
      if (measure && table === "videos" && !ids.length) {
        const limit = filters.find((f) => f.method === "limit")?.values[0];
        const after = filters.find((f) => f.method === "cursorAfter");
        const featured = filters.find((f) => f.attribute === "featured");
        const matches = fixtures.filter((v) => !featured || v.featured);
        const batch = matches.slice(after ? 12 : 0).slice(0, limit);
        measuredVideos += batch.length;
        return send({ rows: batch });
      }
      if (
        table === "videos" &&
        !measure &&
        !ids.length &&
        filters.some(
          (f) => f.method === "orderDesc" && f.attribute === "$updatedAt",
        )
      ) {
        return send({
          rows: fixtures
            .slice(0, 3)
            .map((v) => ({ ...v, $updatedAt: "2026-12-17T15:00:00Z" })),
        });
      }
      if (table === "videos" && ids.length) {
        return send({
          rows: [...ids].reverse().map((id) => ({
            id,
            title: "Title " + id,
            channel: "fixture",
            category: "science",
            published: "2026-01-01",
            seconds: 19,
            thumbnail: "/icon.svg",
          })),
        });
      }
      if (table === "channels" && ids.includes("fixture"))
        return send({
          rows: [{ id: "fixture", name: "Fixture", avatar: "/icon.svg" }],
        });
    }
    if (path.endsWith("/watch_history/rows")) {
      historyReads++;
      return send({ rows: legacy.map((video) => ({ video })) });
    }
    if (path === "/v1/users") return send({ users: [], total: 1 });
    if (path.endsWith("/categories/rows"))
      return send({
        rows: ["Science", "Design", "Technology", "Culture"].map(
          (name, position) => ({
            name,
            slug: name.toLowerCase(),
            position,
            icon: "Atom",
            active: true,
            $updatedAt: "2026-12-17T15:00:00Z",
          }),
        ),
        total: 4,
      });
    if (path.endsWith("/rows")) return send({ rows: [], total: 0 });
    res.statusCode = 404;
    send({ message: "Missing", code: 404, type: "row_not_found" });
  });
  await new Promise<void>((resolve) =>
    server.listen(3130, "127.0.0.1", resolve),
  );
  try {
    const submit = (
      op: string,
      fields: Record<string, string> = {},
      source = origin,
    ) =>
      request.post(origin + "/api", {
        headers: { origin: source },
        multipart: { op, ...fields },
      });
    expect((await submit("settings")).status()).toBe(401);
    expect(
      (await submit("login", {}, "https://unrelated.example")).status(),
    ).toBe(403);
    const login = await submit("login", {
      email: "alice@example.com",
      password: "sample-password",
    });
    expect(login.ok(), await login.text()).toBe(true);
    expect(login.headers()["set-cookie"]).toMatch(/HttpOnly/i);
    expect((await submit("settings")).status()).toBe(403);
    expect((await submit("playlistImport")).status()).toBe(403);
    const change = await submit("theme", { theme: "dark", user: "bob" });
    expect(change.ok(), await change.text()).toBe(true);
    expect(writes[0]).toMatchObject({ user: "alice", theme: "dark" });
    const home = await request.get(origin + "/");
    expect(await home.text()).toContain("Alice");
    expect(home.headers()["cache-control"]).toContain("private");
    const reads = videoReads;
    await request.get(origin + "/");
    expect(videoReads).toBe(reads);
    const before = profileReads;
    for (let i = 0; i < 2; i++)
      expect((await request.get(origin + "/history")).ok()).toBe(true);
    expect(profileReads - before).toBe(0);
    expect(historyReads).toBe(1);
    const recentlyRead = requests.length;
    const html = await (await request.get(origin + "/account")).text();
    expect(requests.length).toBe(recentlyRead);
    const savedPage = await (
      await request.get(origin + "/saved?page=2")
    ).text();
    const savedQuery = requests
      .slice(recentlyRead)
      .find((r) => r.table === "videos");
    expect(savedQuery?.limit).toBe(2);
    expect(
      savedQuery?.filters.find((f) => f.attribute === "id")?.values,
    ).toEqual(saved.slice(12));
    expect(savedPage).toContain("Title " + saved[12]);
    expect(savedPage.indexOf("Title " + saved[12])).toBeLessThan(
      savedPage.indexOf("Title " + saved[13]),
    );
    const after = videoReads;
    await request.get(origin + "/saved?page=2");
    await request.get(origin + "/creators?q=fixture");
    expect(videoReads).toBe(after);
    const term = "fixture" + Date.now();
    const search = await request.get(origin + "/search?q=" + term + "&page=2");
    expect(search.ok()).toBeTruthy();
    const listing = requests.filter((r) => r.table === "videos").at(-1)!;
    expect(listing.limit).toBe(13);
    expect(listing.filters.find((f) => f.method === "offset")?.values).toEqual([
      12,
    ]);
    expect(JSON.stringify(listing.filters)).toContain(term);
    expect(JSON.stringify(listing.filters)).not.toContain("editorial");
    const revision = html.match(/name="revision" value="([a-f0-9]{64})"/)?.[1];
    expect(revision).toBeTruthy();
    const prefs = {
      name: "Alice",
      theme: "dark",
      display: "grid",
      personal: "on",
    };
    expect(
      (await submit("preferences", { ...prefs, revision: "old" })).status(),
    ).toBe(409);
    expect(
      (await submit("preferences", { ...prefs, revision: revision! })).ok(),
    ).toBe(true);
    expect(writes).toHaveLength(1);
    labels = ["admin"];
    verified = false;
    expect((await submit("settings")).status()).toBe(403);
    verified = true;
    const announcement = {
      bannerEnabled: "on",
      bannerMessage: "Help keep WorthScroll free.",
      bannerLabel: "Support WorthScroll",
      bannerHref: "https://example.org/support",
    };
    for (const bannerHref of [
      "javascript:alert(1)",
      "//example.org",
      "/\\example.org",
      "http://example.org",
    ]) {
      expect(
        (await submit("settings", { ...announcement, bannerHref })).status(),
      ).toBe(400);
    }
    const update = await submit("settings", {
      latest: "on",
      follow: "5",
      ...announcement,
    });
    expect(update.ok(), await update.text()).toBe(true);
    expect(JSON.parse(writes[1].value)).toMatchObject({
      latest: true,
      follow: 5,
    });
    await page.context().addCookies((await request.storageState()).cookies);
    const play = () => submit("history", { id: fixtures[14].id });
    const played = await play();
    expect(played.ok(), await played.text()).toBe(true);
    expect(compact).toEqual([
      fixtures[14].id,
      ...fixtures.slice(90, 139).map((v) => v.id),
    ]);
    expect(legacy).toHaveLength(0);
    const priorReads = historyReads;
    expect((await play()).ok()).toBe(true);
    expect(writesToHistory).toBe(1);
    expect(historyReads).toBe(priorReads);
    measure = true;
    await page.goto(origin + "/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("article")).toHaveCount(24);
    await expect(page.locator(".hero")).toHaveCount(0);
    await expect(page.locator(".cardInfo img.avatar").first()).toBeVisible();
    const avatarSizes = await page
      .locator(".cardInfo img.avatar:visible")
      .evaluateAll((images) =>
        images.map((el) => [el.clientWidth, el.clientHeight]),
      );
    expect(avatarSizes.length).toBeGreaterThan(2);
    for (const [width, height] of avatarSizes) expect(width).toBe(height);
    expect(measuredVideos).toBe(13);
    expect(
      requests.some(
        (r) =>
          r.table === "videos" &&
          r.filters.some((f) => f.attribute === "featured"),
      ),
    ).toBe(false);
    expect(count).toBeLessThanOrEqual(5);
    expect(historyReads).toBe(priorReads);
    const banner = page.getByRole("region", { name: "Announcement" });
    await expect(
      banner.getByRole("link", { name: announcement.bannerLabel }),
    ).toHaveAttribute("href", announcement.bannerHref);
    await banner.getByRole("button").click();
    await expect(banner).toBeHidden();
    const first = count;
    await page
      .getByRole("button", { name: "Load more" })
      .scrollIntoViewIfNeeded();
    await expect(page.locator("article")).toHaveCount(36);
    expect(measuredVideos).toBe(26);
    expect(count - first).toBe(2);
    const afterScroll = count;
    const watch = await request.get(
      origin + "/reader/watch/" + fixtures[14].id,
    );
    expect(await watch.text()).toContain(fixtures[14].title);
    expect(count - afterScroll).toBeLessThanOrEqual(1);
    expect(measuredVideos).toBe(26);
    await page.getByRole("link", { name: "Featured", exact: true }).click();
    await expect(page).toHaveURL(/\/featured$/);
    await expect(page.locator("article")).toHaveCount(12);
    await page
      .getByRole("button", { name: "Load more" })
      .scrollIntoViewIfNeeded();
    await expect(page.locator("article .title")).toHaveText(
      fixtures.filter((v) => v.featured).map((v) => v.title),
    );
    const windows = requests.filter((r) => r.table === "videos").slice(-2);
    for (const batch of windows) {
      expect(batch.limit).toBe(13);
      expect(
        batch.filters.find((f) => f.attribute === "featured")?.values,
      ).toEqual([true]);
    }
    measure = false;
    expect((await submit("clear")).ok()).toBe(true);
    expect(compact).toEqual([]);
    legacyOnly = true;
    compact = undefined;
    const fallback = await play();
    expect(fallback.ok(), await fallback.text()).toBe(true);
    expect(writes.at(-1)).toMatchObject({
      user: "alice",
      video: fixtures[14].id,
    });
    const badPath = await request.get(origin + "/watch/missing");
    expect(badPath.status()).toBe(404);
    const approve = (
      table: string,
      id: string,
      fields: Record<string, string> = {},
    ) => submit("moderate", { table, id, status: "approved", ...fields });
    const creator = await approve("channels", "fixture");
    expect(creator.ok(), await creator.text()).toBe(true);
    expect(writes.at(-1)).toEqual({ status: "approved", featured: false });
    expect(
      (await approve("videos", fixtures[14].id, { category: "science" })).ok(),
    ).toBe(false);
    const approvals: Record<string, string>[] = [
      { category: "science", reviewed: "on" },
      { bulk: "1" },
    ];
    for (const fields of approvals) {
      const result = await approve("videos", fixtures[14].id, fields);
      expect(result.ok(), await result.text()).toBe(true);
      expect(writes.at(-1)).toMatchObject({
        status: "approved",
        category: "science",
        reviewed: true,
      });
      expect(writes.at(-1)).not.toHaveProperty("editorial");
    }
    await page.goto(origin + "/admin");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.locator(".searchBox")).toHaveCount(0);
    expect(requests.every((r) => r.limit >= 1 && r.limit <= 24)).toBe(true);
    await page.screenshot({ path: "test-results/studio.jpg" });
    expect(
      (
        await submit("playlistPreview", {
          url: "https://youtube.com.example.org/playlist?list=PLfake123456",
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await submit("playlistImport", {
          lesson: fixtures[0].id,
          category: "science",
        })
      ).status(),
    ).toBe(400);
    const existing = await submit("playlistImport", {
      lesson: fixtures[0].id,
      category: "science",
      reviewed: "yes",
    });
    expect(await existing.json()).toMatchObject({ existing: 1, imported: 0 });
    await page.getByRole("link", { name: "Import a playlist" }).click();
    await page.getByText(/Bulk moderation ·/).click();
    await page.getByRole("button", { name: "Select all on page" }).click();
    await expect(page.locator("input[name=id]:checked")).toHaveCount(3);
    await page.getByRole("button", { name: "Clear selection" }).click();
    await expect(page.locator("input[name=id]:checked")).toHaveCount(0);
    await page.getByText(/Bulk moderation ·/).click();
    const steps: number[] = [];
    await page.route("**/api", async (route) => {
      const body = route.request().postData() || "";
      if (body.includes("playlistPreview")) {
        const last = body.includes("token-two");
        const items = (
          last ? fixtures.slice(49, 53) : fixtures.slice(0, 50)
        ).map(({ id, title }) => ({ id, title }));
        return route.fulfill({
          json: { items, next: last ? "" : "token-two" },
        });
      }
      if (body.includes("playlistImport")) {
        const n = body.split('name="lesson"').length - 1;
        steps.push(n);
        return route.fulfill({
          json: { imported: n, created: 0, skipped: [], existing: 0 },
        });
      }
      return route.continue();
    });
    await page
      .getByLabel("Playlist URL")
      .fill("https://www.youtube.com/playlist?list=PLfake123456");
    await page.getByRole("button", { name: "Preview playlist" }).click();
    await expect(page.locator("#playlist li")).toHaveCount(53);
    await page.getByLabel("Playlist category").selectOption("science");
    await expect(
      page.getByRole("button", { name: "Import 53 as drafts" }),
    ).toBeDisabled();
    await page.locator("#playlist li input").first().uncheck();
    await page.getByLabel(/I reviewed every selected/).check();
    await page.setViewportSize({ width: 375, height: 820 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    await page
      .locator("#playlist")
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: "test-results/playlist.jpg" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Import 52 as drafts" }).click();
    await page.getByLabel("Playlist title").fill("Learning maths");
    expect(steps).toEqual([25, 25, 2]);
    await page.getByRole("button", { name: "Save public playlist" }).click();
    const courseLink = page.getByRole("link", { name: /Open playlist/ });
    await expect(courseLink).toBeVisible();
    const path = await courseLink.getAttribute("href");
    expect(JSON.parse(course!.value).ids).toEqual(
      fixtures.slice(1, 53).map((v) => v.id),
    );
    const guestCourse = await request.get(origin + "/reader" + path);
    const markup = await guestCourse.text();
    expect(markup).toContain("Learning maths");
    expect(
      await (await request.get(origin + "/reader/playlists")).text(),
    ).toContain("Learning maths");
    expect(markup.indexOf("Title " + fixtures[1].id)).toBeGreaterThan(0);
    expect(markup.indexOf("Title " + fixtures[2].id)).toBeGreaterThan(
      markup.indexOf("Title " + fixtures[1].id),
    );
    await page.unroute("**/api");
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByLabel("Button text")).toHaveValue(
      announcement.bannerLabel,
    );
    await page.getByLabel("Show on homepage").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status")).toHaveText("Settings saved.");
    await page.getByLabel("Dismiss notification").click();
    expect(JSON.parse(storedSettings!.value).banner).toMatchObject({
      enabled: false,
      href: announcement.bannerHref,
    });
    const homeAfterDisable = await request.get(origin + "/");
    expect(await homeAfterDisable.text()).not.toContain("homeBanner");
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(origin + "/admin?tab=categories&edit=science");
    await expect(page.locator("#record input[name=name]")).toBeVisible();
    const record = page.locator("#record");
    const value = record.locator('input[name="icon"]');
    await expect(value).toHaveValue("Atom");
    await record.getByRole("button", { name: "Choose a random icon" }).click();
    await expect(value).not.toHaveValue("Atom");
    await record.getByRole("button", { name: /Choose category icon/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".iconTiles button")).toHaveCount(180);
    await page.screenshot({ path: "test-results/icons.jpg" });
    const iconSearch = dialog.getByRole("searchbox");
    await iconSearch.fill("chess");
    await expect(
      dialog.getByRole("button", { name: "Checkerboard" }),
    ).toBeVisible();
    await iconSearch.fill('<i class="ph ph-cooking-pot"></i>');
    await expect(dialog.locator(".iconTiles button")).toHaveText("Cooking Pot");
    await iconSearch.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(value).toHaveValue("CookingPot");
    await expect(page.locator('#new input[name="icon"]')).toHaveValue("Hash");
    await record.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status")).toHaveText("Catalog updated.");
    expect(writes.at(-1)).toMatchObject({
      icon: "CookingPot",
      slug: "science",
    });
    expect(
      (
        await submit("taxonomy", {
          table: "categories",
          id: "science",
          name: "Science",
          icon: "<script>",
        })
      ).ok(),
    ).toBe(false);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
