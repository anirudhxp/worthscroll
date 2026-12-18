import { isCategoryIcon } from "@/lib/category-icons";
import { clearLibraryCards } from "@/lib/listings";
import { rotatePublicCache } from "@/lib/public-cache";
import { Account, AppwriteException, ID, Query } from "node-appwrite";
import { cookies } from "next/headers";
import { clearHome, feedWindow, publicVideo } from "@/lib/feed";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  account,
  admin,
  viewer,
  site,
  preview,
  mine,
  get,
  put,
  key,
  rows,
  patch,
  remove,
  readProfile,
  saveProfile,
  preferenceHash,
  recordWatch,
  forgetUser,
  forgetProfile,
  forgetHistory,
  preferenceTags,
  navigation,
  clearNavigation,
  users,
  config,
  type Tag,
} from "@/lib/db";
import {
  defaults,
  settings,
  validBannerLink,
  type Video,
  type Category,
  type Channel,
} from "@/lib/model";
import {
  parseURL,
  check,
  InputError,
  refresh,
  importURL,
  previewLessons,
  importLessons,
  playlistId,
} from "@/lib/youtube";

const limits = new Map<string, number[]>();
function limit(k: string, n: number) {
  const now = Date.now(),
    recent = (limits.get(k) || []).filter((t) => now - t < 60000);
  check(recent.length < n, "Too many requests. Try again in a minute.");
  if (limits.size > 5000) limits.clear();
  limits.set(k, [...recent, now]);
}
const ok = (to = "", message = "") => Response.json({ to, message });
const conflict = () =>
  Response.json(
    { error: "Settings changed. Reload before saving again." },
    { status: 409 },
  );
const invalidate = async () => {
  clearLibraryCards();
  clearHome();
  clearNavigation();
  await rotatePublicCache();
  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/landing/home");
};
async function erase(user: string, table: string) {
  // Destructive account cleanup is scoped to this user and drains one page at a time.
  for (;;) {
    const batch = await rows<{ $id: string }>(table, 50, [
      ...mine(user),
      Query.select(["$id"]),
    ]);
    for (const row of batch) await remove(table, row.$id);
    if (batch.length < 50) return;
  }
}
function number(s: string, max = 100) {
  const n = Number(s);
  check(Number.isInteger(n) && n >= 0 && n <= max);
  return n;
}
export async function POST(req: Request) {
  try {
    if (preview)
      return Response.json(
        { error: "Connect Appwrite to use accounts and community features." },
        { status: 503 },
      );
    if (
      process.env.SYNC_SECRET &&
      req.headers.get("authorization") === "Bearer " + process.env.SYNC_SECRET
    ) {
      if ((await config()).sync) {
        await refresh();
        await invalidate();
      }
      return ok();
    }
    if (req.headers.get("origin") !== new URL(site).origin)
      return new Response(null, { status: 403 });
    check(
      req.headers.has("content-length") &&
        Number(req.headers.get("content-length")) < 64000 &&
        req.headers.get("content-type")?.startsWith("multipart/form-data"),
    );
    const form = await req.formData();
    function field(name: string, max = 512) {
      const s = String(form.get(name) ?? "").trim();
      check(s.length <= max);
      return s;
    }
    const all = (name: string) =>
      Array.from(new Set(form.getAll(name).map(String)));
    const op = field("op"),
      id = field("id"),
      email = field("email", 254),
      password = String(form.get("password") ?? ""),
      name = field("name", 120),
      category = field("category"),
      status = field("status"),
      reason = field("reason", 2000);
    const ip =
      req.headers.get("x-real-ip") ||
      req.headers.get("x-forwarded-for")?.split(",").at(-1) ||
      "local";
    limit(ip, 80);
    const jar = await cookies();
    if (["register", "login", "forgot", "reset", "verify"].includes(op)) {
      limit(ip + "auth", 12);
      const auth = new Account(admin()),
        token = { userId: field("userId"), secret: field("secret", 2048) };
      if (op === "forgot") {
        await auth
          .createRecovery({ email, url: site + "/reset" })
          .catch((e) => {
            if (e.code !== 404) throw e;
          });
        return ok("", "If registered, check your email.");
      }
      if (op === "reset") {
        await auth.updateRecovery({ ...token, password });
        return ok("/login");
      }
      if (op === "verify") {
        await auth.updateEmailVerification(token);
        return ok("/account");
      }
      if (op === "register") {
        check(name);
        await auth.create({ userId: ID.unique(), email, password, name });
      }
      const s = await auth.createEmailPasswordSession({ email, password });
      check(s.secret, "Check Appwrite session permissions.");
      jar.set("ws", s.secret, {
        httpOnly: true,
        secure: site.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        expires: new Date(s.expire),
      });
      if (op === "register")
        await (
          await account()
        ).createEmailVerification({ url: site + "/verify" });
      return ok("/account");
    }
    const u = await viewer(),
      user = u?.id || "";
    if (op === "logout") {
      if (u) await (await account()).deleteSession({ sessionId: "current" });
      forgetUser(user);
      jar.delete("ws");
      return ok("/");
    }
    if (op === "submit" || op === "report") {
      limit(ip + "community", 4);
      check(!field("website") && reason.length >= 5, "Give a short reason.");
      if (op === "submit") {
        const data = await navigation();
        const parsed = parseURL(field("url"));
        check(data.categories.some((c) => c.slug === category));
        check(
          !(await get(
            parsed.kind === "video" ? "videos" : "channels",
            key(parsed.id),
          )),
          "Already in the catalog or review queue.",
        );
        await put(
          "submissions",
          key(parsed.url),
          {
            user,
            url: parsed.url,
            kind: parsed.kind,
            category,
            reason,
            status: "pending",
          },
          true,
        );
      } else {
        check(reason.length <= 128 && (await publicVideo(id)));
        await put(
          "reports",
          key(id + ":" + (user || key(ip))),
          {
            user,
            video: id,
            reason,
            description: field("description", 2000),
            status: "pending",
          },
          true,
        );
      }
      return ok("", "Thank you. Sent for human review.");
    }
    if (!u) return Response.json({ error: "Sign in first." }, { status: 401 });
    if (op === "resend") {
      limit(ip + "mail", 2);
      await (
        await account()
      ).createEmailVerification({ url: site + "/verify" });
      return ok("", "Check your email.");
    }
    if (op === "theme") {
      const theme = field("theme");
      check(["light", "dark"].includes(theme));
      const current = await readProfile(user);
      forgetProfile(user);
      if (current.exists && current.data.theme === theme) return ok();
      return (await saveProfile(user, current.version, { theme }))
        ? ok()
        : conflict();
    }
    if (op === "delete") {
      limit(ip + "delete", 4);
      check(field("confirm") === "DELETE");

      const auth = new Account(admin());
      const test = await auth.createEmailPasswordSession({
        email: u.email,
        password,
      });
      check(test.userId === user);
      for (const table of [
        "watch_history",
        "reports",
        "submissions",
        "user_profiles",
      ])
        await erase(user, table);
      await users().delete({ userId: user });
      forgetUser(user);
      jar.delete("ws");
      return ok("/");
    }
    if (
      [
        "likes",
        "saved",
        "follows",
        "dismissed",
        "history",
        "preferences",
        "clear",
        "resetProfile",
      ].includes(op)
    ) {
      if (op === "history") {
        check(await publicVideo(id));
        await recordWatch(user, id);
        return ok();
      }
      const { data: p, version } = await readProfile(user);
      forgetProfile(user);
      if (op === "clear") {
        await erase(user, "watch_history");
        forgetHistory(user);
        if (
          p.history?.length &&
          !(await saveProfile(user, version, { history: [] }))
        )
          return conflict();
        return ok("", "Watch history cleared.");
      }
      if (op === "resetProfile") {
        await erase(user, "watch_history");
        forgetHistory(user);
        await put("user_profiles", user, {
          user,
          ...defaults,
          theme: p.theme,
          display: p.display,
          saved: p.saved,
          ...(p.history ? { history: [] } : {}),
        });
        return ok();
      }
      if (op === "preferences") {
        const [data, options] = await Promise.all([
          navigation(),
          preferenceTags(),
        ]);
        const interests = all("interests"),
          tags = all("tags"),
          theme = field("theme"),
          display = field("display");
        check(
          name &&
            ["light", "dark"].includes(theme) &&
            ["grid", "compact"].includes(display) &&
            interests.length <= 300 &&
            tags.length <= 300 &&
            interests.every((t) => data.categories.some((c) => c.slug === t)) &&
            tags.every((t) => options.includes(t) || p.tags.includes(t)),
        );
        const revision = preferenceHash(p, u.name);
        if (field("revision") !== revision) return conflict();
        const changes = {
          theme,
          display,
          interests,
          tags,
          personal: form.has("personal"),
        };
        if (preferenceHash({ ...p, ...changes }, u.name) !== revision) {
          if (!(await saveProfile(user, version, changes))) return conflict();
        }
        if (name !== u.name) await (await account()).updateName({ name });
        return ok("", "Preferences saved.");
      }
      const k = op as "likes" | "saved" | "follows" | "dismissed",
        values = p[k] || [];
      check(
        values.includes(id) ||
          (op === "follows"
            ? id.length > 0 &&
              id.length <= 96 &&
              (await feedWindow({ channel: id })).videos.length > 0
            : await publicVideo(id)),
      );
      const desired = field("desired");
      check(desired === "0" || desired === "1");
      if (values.includes(id) === (desired === "1")) return ok();
      const next = values.includes(id)
        ? values.filter((x) => x !== id)
        : [id, ...values];
      check(next.length <= 300, "Collection full. Remove an item first.");
      return (await saveProfile(user, version, { [k]: next }))
        ? ok()
        : conflict();
    }
    if (!u.isAdmin) return new Response(null, { status: 403 });
    const table = field("table"),
      featured = form.has("featured");
    switch (op) {
      case "playlistSave": {
        const ids = [...new Set(field("lessons", 36000).split(","))];
        check(
          name &&
            name.length <= 100 &&
            ids.length > 0 &&
            ids.length <= 3000 &&
            ids.every((x) => /^[\w-]{11}$/.test(x)),
        );
        const slug = key(playlistId(field("url", 2048))).slice(0, 32);
        await put("settings", "pl-" + slug, {
          value: JSON.stringify({ name, ids }),
        });
        revalidateTag("playlists", { expire: 0 });
        return Response.json({ path: "/playlist/" + slug });
      }
      case "playlistRemove":
        check(/^[a-f0-9]{32}$/.test(id));
        await remove("settings", "pl-" + id);
        revalidateTag("playlists", { expire: 0 });
        return ok("/admin?tab=videos#playlist");
      case "playlistPreview":
        return Response.json(
          await previewLessons(field("url", 2048), field("token", 2048)),
        );
      case "playlistImport":
        check(form.get("reviewed") === "yes", "Confirm your review first.");
        check(
          (await get<Category>("categories", category))?.active,
          "Choose an active category.",
        );
        return Response.json(await importLessons(all("lesson"), category));
      case "import":
        await importURL(field("url"));
        break;
      case "refresh":
        await refresh();
        break;
      case "moderate": {
        check(
          ["videos", "channels"].includes(table) &&
            ["pending", "approved", "rejected", "archived", "remove"].includes(
              status,
            ),
        );
        const ids = all("id");
        check(ids.length && ids.length <= 50);
        for (const target of ids) {
          const rowId = key(target);
          if (status === "remove") {
            check(
              field("confirm") === "REMOVE" && table === "videos",
              "Type REMOVE to confirm removal.",
            );
            await remove(table, rowId);
            continue;
          }
          const bulk = form.has("bulk");
          if (table === "channels") {
            check(!bulk, "Review one creator at a time.");
            await patch(table, rowId, { featured, status });
            continue;
          }
          const old = await get<Video & { reviewed: boolean }>(table, rowId);
          check(old);
          const edit = bulk ? {} : { featured };
          const tags = bulk ? old.tags : all("tags"),
            cat = bulk ? old.category : category,
            reviewed = bulk ? old.reviewed : form.has("reviewed");
          check(
            tags.length <= 100 &&
              tags.every((t) => /^[a-z0-9-]{1,36}$/.test(t)),
          );
          if (status === "approved") {
            check(
              reviewed && old.available && old.embeddable,
              "Confirm availability and review that the video is human-made and not a Short.",
            );
            check(
              (await get<Channel>("channels", key(old.channel)))?.status ===
                "approved",
              "Approve the creator first.",
            );
            check(
              (await get<Category>("categories", cat))?.active,
              "Select an active category.",
            );
            for (const tag of tags) {
              const t = await get<Tag>("tags", tag);
              check(
                t?.active && t.category === cat,
                "Choose active tags from this category.",
              );
            }
          }
          await patch(table, rowId, {
            ...edit,
            category: cat,
            tags,
            reviewed,
            status,
          });
        }
        break;
      }
      case "taxonomy": {
        check(["categories", "tags"].includes(table) && name);
        const icon = field("icon", 40) || "Hash";
        if (table === "categories")
          check(isCategoryIcon(icon), "Choose an icon from the list.");
        const slug =
          id ||
          name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        check(
          /^[a-z0-9][a-z0-9-]{0,35}$/.test(slug),
          "Use a short, unique name.",
        );
        const normalized = (s: string) =>
          s.toLowerCase().replace(/[^a-z0-9]/g, "");
        check(
          !(
            await rows<Tag>(table, 2, [
              Query.equal("name", name),
              Query.select(["slug", "name"]),
            ])
          ).some(
            (t) => t.slug !== slug && normalized(t.name) === normalized(name),
          ),
          "Name already exists.",
        );
        if (table === "tags") check(await get("categories", category));
        await put(
          table,
          slug,
          {
            name,
            slug,
            active: form.has("active"),
            ...(table === "tags"
              ? { category }
              : {
                  position: number(field("position"), 9999),
                  description: field("description", 1000),
                  icon,
                }),
          },
          !id,
        );
        break;
      }
      case "resolve":
        check(
          ["reports", "submissions"].includes(table) &&
            ["pending", "accepted", "rejected", "resolved"].includes(status),
        );
        await patch(table, id, { status, notes: field("notes", 2000) });
        break;
      case "settings": {
        const banner = {
          enabled: form.has("bannerEnabled"),
          message: field("bannerMessage", 160),
          label: field("bannerLabel", 32),
          href: field("bannerHref"),
        };
        if (banner.enabled) {
          check(
            banner.message && banner.label,
            "Add a message and button label.",
          );
          check(
            validBannerLink(banner.href),
            "Use a site path like /submit or an HTTPS link.",
          );
        }
        await put("settings", "public", {
          value: JSON.stringify(
            Object.fromEntries(
              Object.entries(settings).map(([k, v]) => [
                k,
                k === "banner"
                  ? banner
                  : typeof v === "boolean"
                    ? form.has(k)
                    : number(field(k)),
              ]),
            ),
          ),
        });
        break;
      }
      default:
        throw new InputError("Unknown action.");
    }
    if (op !== "resolve" && op !== "import") await invalidate();
    return ok("", "Updated.");
  } catch (e) {
    const code = e instanceof AppwriteException ? e.code : 0;
    return Response.json(
      {
        error:
          e instanceof InputError
            ? e.message
            : code === 409
              ? "Already exists or was submitted."
              : code === 401
                ? "Check your credentials or sign in again."
                : code === 429
                  ? "Try again later."
                  : "Request failed. Check the fields and service configuration.",
      },
      { status: 400 },
    );
  }
}
