import {
  Account,
  Client,
  TablesDB,
  Users,
  Query,
  AppwriteException,
} from "node-appwrite";
import { cookies } from "next/headers";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import {
  defaults,
  settings,
  type Profile,
  type Video,
  type Category,
  type Channel,
} from "./model";
import { sample } from "./sample";
const env = process.env;
export const preview =
  (!env.SITE_URL ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.SITE_URL)) &&
  !env.APPWRITE_PROJECT &&
  !env.APPWRITE_KEY &&
  !env.APPWRITE_ENDPOINT;
export const site = env.SITE_URL || "http://localhost:3000";
export const databaseId = env.APPWRITE_DATABASE || "worthscroll";
function client() {
  if (!env.APPWRITE_ENDPOINT || !env.APPWRITE_PROJECT || !env.APPWRITE_KEY)
    throw Error("Missing Appwrite configuration");
  return new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT);
}
export const admin = () => client().setKey(env.APPWRITE_KEY!);
export const users = () => new Users(admin());
export const account = async () =>
  new Account(client().setSession((await cookies()).get("ws")?.value || ""));
export const viewer = cache(async () => {
  if (preview || !(await cookies()).get("ws")) return null;
  try {
    const u = await (await account()).get();
    return {
      id: u.$id,
      name: u.name,
      email: u.email,
      verified: u.emailVerification,
      isAdmin: u.labels.includes("admin") && u.emailVerification,
    };
  } catch (e) {
    if (e instanceof AppwriteException && e.code === 401) return null;
    throw e;
  }
});
export const key = (id: string) =>
  createHash("sha256").update(id).digest("hex").slice(0, 36);
export const db = () => new TablesDB(admin());
export async function get<T>(tableId: string, rowId: string) {
  try {
    return (await db().getRow({ databaseId, tableId, rowId })) as unknown as T;
  } catch (e) {
    if (e instanceof AppwriteException && e.code === 404) return null;
    throw e;
  }
}
// Every list query has an explicit budget. Only counts opt in to totals.
export async function rows<T>(
  tableId: string,
  limit: number,
  queries: string[] = [],
) {
  const result = await db().listRows({
    databaseId,
    tableId,
    total: false,
    queries: [...queries, Query.limit(limit)],
  });
  return result.rows as unknown as T[];
}
export async function countRows(tableId: string, queries: string[]) {
  const result = await db().listRows({
    databaseId,
    tableId,
    total: true,
    queries: [...queries, Query.select(["$id"]), Query.limit(1)],
  });
  return result.total;
}
export async function put(
  tableId: string,
  rowId: string,
  data: object,
  create = false,
) {
  const args = {
    databaseId,
    tableId,
    rowId,
    data: { ...data },
    permissions: [],
  };
  return create ? db().createRow(args) : db().upsertRow(args);
}
export const patch = (tableId: string, rowId: string, data: object) =>
  db().updateRow({ databaseId, tableId, rowId, data: { ...data } });
export const remove = (tableId: string, rowId: string) =>
  db().deleteRow({ databaseId, tableId, rowId });
export const mine = (user: string) => [Query.equal("user", user)];
export async function readProfile(user: string) {
  const saved = await get<Profile & { $updatedAt: string }>(
    "user_profiles",
    user,
  );
  const data: Profile = {
    ...defaults,
    ...saved,
    theme: saved?.theme === "light" ? "light" : "dark",
  };
  return { exists: saved !== null, version: saved?.$updatedAt, data };
}
// Private data stays in process memory. Never cache authentication or roles.
export function readCache<T>(load: (user: string) => Promise<T>) {
  const entries = new Map<string, { until: number; value: Promise<T> }>();
  return {
    clear() {
      entries.clear();
    },
    read(user: string) {
      const hit = entries.get(user);
      if (hit && hit.until > Date.now()) return hit.value;
      entries.delete(user);
      if (entries.size >= 256) entries.delete(entries.keys().next().value!);
      const value = load(user);
      entries.set(user, { until: Date.now() + 60000, value });
      void value.catch(() => {
        if (entries.get(user)?.value === value) entries.delete(user);
      });
      return value;
    },
    change(user: string, update: (value: T) => T) {
      const hit = entries.get(user);
      if (!hit || hit.until <= Date.now()) return;
      const value = hit.value.then(update);
      entries.set(user, { until: hit.until, value });
      void value.catch(() => {
        if (entries.get(user)?.value === value) entries.delete(user);
      });
    },
    drop(user: string) {
      entries.delete(user);
    },
  };
}
const shared = globalThis as typeof globalThis & {
  wsProfileVersion?: ReturnType<
    typeof readCache<Awaited<ReturnType<typeof readProfile>>>
  >;
  wsHistory?: ReturnType<typeof readCache<string[]>>;
};
const profiles = (shared.wsProfileVersion ??= readCache(readProfile));
export const profile = async (user: string) => (await profiles.read(user)).data;
export function preferenceHash(p: Profile, name: string) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        name,
        p.theme,
        p.display,
        p.personal,
        [...p.interests].sort(),
        [...p.tags].sort(),
      ]),
    )
    .digest("hex");
}
const maxHistory = 50;
const histories = (shared.wsHistory ??= readCache(async (user) => {
  const result = await db().listRows({
    databaseId,
    tableId: "watch_history",
    total: false,
    queries: [
      ...mine(user),
      Query.orderDesc("watched"),
      Query.orderDesc("$id"),
      Query.select(["video"]),
      Query.limit(maxHistory),
    ],
  });
  return result.rows.map((row) => String(row.video));
}));
export const historyIds = histories.read;
export function forgetUser(user: string) {
  profiles.drop(user);
  histories.drop(user);
}
export const forgetProfile = profiles.drop;
export const forgetHistory = histories.drop;

export async function saveProfile(
  user: string,
  version: string | undefined,
  changes: Partial<Profile>,
) {
  try {
    if (!version) {
      await put("user_profiles", user, { user, ...defaults, ...changes }, true);
      return true;
    }
    const result = await db().updateRows({
      databaseId,
      tableId: "user_profiles",
      data: changes,
      queries: [Query.equal("$id", user), Query.equal("$updatedAt", version)],
    });
    return result.rows.length === 1;
  } finally {
    profiles.drop(user);
  }
}

// Upgrade an existing account on its next play, without a bulk migration.
let missingColumnUntil = 0;
export async function recordWatch(user: string, video: string) {
  if (Date.now() < missingColumnUntil) return recordLegacyWatch(user, video);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, version } = await profiles.read(user);
    const previous = data.history ?? (await historyIds(user));
    if (data.history?.[0] === video) return;
    const history = [video, ...previous.filter((id) => id !== video)].slice(
      0,
      maxHistory,
    );
    try {
      if (!(await saveProfile(user, version, { history }))) continue;
    } catch (error) {
      if (!(error instanceof AppwriteException)) throw error;
      if (error.code === 409) continue;
      // Existing installs can keep using per-video rows until the optional column is added.
      if (
        error.code !== 400 ||
        !/history/i.test(error.message) ||
        !/unknown|not found|does not exist/i.test(error.message)
      )
        throw error;
      missingColumnUntil = Date.now() + 60000;
      return recordLegacyWatch(user, video);
    }
    if (!data.history) {
      forgetHistory(user);
      if (previous.length)
        await db().deleteRows({
          databaseId,
          tableId: "watch_history",
          queries: [...mine(user), Query.equal("video", previous)],
        });
    }
    return;
  }
  throw Error("Concurrent playback updates");
}

async function recordLegacyWatch(user: string, video: string) {
  const tableId = "watch_history";
  await put(tableId, key(user + ":" + video), {
    user,
    video,
    watched: new Date().toISOString(),
  });
  histories.change(user, (ids) =>
    [video, ...ids.filter((id) => id !== video)].slice(0, maxHistory),
  );
  // Ask only for overflow. The timestamp guard protects a concurrent replay.
  for (;;) {
    const { rows: extra } = await db().listRows({
      databaseId,
      tableId,
      total: false,
      queries: [
        ...mine(user),
        Query.orderDesc("watched"),
        Query.orderDesc("$id"),
        Query.offset(maxHistory),
        Query.limit(100),
        Query.select(["$id", "watched"]),
      ],
    });
    if (!extra.length) return;
    const deleted = await db().deleteRows({
      databaseId,
      tableId,
      queries: [
        ...mine(user),
        Query.equal(
          "$id",
          extra.map((row) => row.$id),
        ),
        Query.lessThanEqual("watched", String(extra[0].watched)),
      ],
    });
    if (extra.length < 100 || !deleted.rows.length) return;
  }
}

export const publicDetails = cache(
  unstable_cache(
    async (table: "channels" | "videos", id: string) =>
      get<Channel | (Video & { reviewed: boolean })>(table, key(id)),
    ["public-details", databaseId, env.APPWRITE_PROJECT || "preview"],
    { revalidate: 1800, tags: ["catalog"] },
  ),
);
export async function config() {
  return {
    ...settings,
    ...JSON.parse(
      (await get<{ value: string }>("settings", "public"))?.value || "{}",
    ),
  } as typeof settings;
}
const approved = Query.equal("status", "approved");
export const visibleVideoQueries = [
  approved,
  Query.equal("available", true),
  Query.equal("embeddable", true),
  Query.equal("reviewed", true),
];
const readNavigation = unstable_cache(
  async () => {
    const [categories, options] = await Promise.all([
      rows<Category>("categories", 100, [
        Query.equal("active", true),
        Query.orderAsc("position"),
        Query.select(["$id", "name", "slug", "icon", "position", "active"]),
      ]),
      config(),
    ]);
    return { categories, config: options };
  },
  ["navigation", databaseId, env.APPWRITE_PROJECT || "preview"],
  { revalidate: 1800, tags: ["catalog"] },
);
// Route handlers and server components may run in different Next cache contexts.
const navProcess = globalThis as typeof globalThis & {
  wsNavigation?: ReturnType<
    typeof readCache<Awaited<ReturnType<typeof readNavigation>>>
  >;
};
const navCache = (navProcess.wsNavigation ??= readCache(async () =>
  readNavigation(),
));
export const clearNavigation = navCache.clear;
export const navigation = cache(() =>
  preview
    ? { categories: sample.categories, config: sample.config }
    : navCache.read(databaseId),
);
const tagOptions = unstable_cache(
  async () => {
    const tags = await rows<Tag>("tags", 300, [
      Query.equal("active", true),
      Query.orderAsc("slug"),
      Query.select(["slug", "category"]),
    ]);
    return tags;
  },
  ["tag-options", databaseId, env.APPWRITE_PROJECT || "preview"],
  { revalidate: 1800, tags: ["catalog"] },
);
export async function preferenceTags() {
  if (preview) return [...new Set(sample.videos.flatMap((v) => v.tags))].sort();
  const [tags, { categories }] = await Promise.all([
    tagOptions(),
    navigation(),
  ]);
  const active = new Set(categories.map((c) => c.slug));
  return tags.filter((t) => active.has(t.category)).map((t) => t.slug);
}
export type Ticket = {
  $id: string;
  url: string;
  video: string;
  category: string;
  reason: string;
  description: string;
  notes: string;
  status: string;
  $updatedAt: string;
};
export type History = { $id: string; video: string; watched: string };
export type Tag = {
  $id: string;
  name: string;
  slug: string;
  active: boolean;
  category: string;
};
