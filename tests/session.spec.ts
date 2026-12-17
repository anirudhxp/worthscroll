import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
const origin = "http://localhost:3129";
test("Appwrite SDK session cookie, ownership, CSRF and admin checks using a local provider fixture", async ({
  request,
  page,
}) => {
  let labels: string[] = [],
    verified = true;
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
    if (req.method === "POST" || req.method === "PUT") {
      writes.push(JSON.parse(raw).data);
      return send({});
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
    const change = await submit("theme", { theme: "dark", user: "bob" });
    expect(change.ok(), await change.text()).toBe(true);
    expect(writes[0]).toMatchObject({ user: "alice", theme: "dark" });
    labels = ["admin"];
    verified = false;
    expect((await submit("settings")).status()).toBe(403);
    verified = true;
    const update = await submit("settings", { latest: "on", follow: "5" });
    expect(update.ok(), await update.text()).toBe(true);
    expect(JSON.parse(writes[1].value)).toMatchObject({
      latest: true,
      follow: 5,
    });
    await page.context().addCookies((await request.storageState()).cookies);
    await page.goto(origin + "/admin");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.locator(".searchBox")).toHaveCount(0);
    await page.screenshot({ path: "test-results/studio.jpg" });
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status")).toHaveText("Settings saved.");
    await page.getByLabel("Dismiss notification").click();
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(origin + "/admin?tab=categories&edit=science");
    await expect(page.locator("#record input[name=name]")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
