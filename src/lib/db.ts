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
  type Catalog,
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
const databaseId = env.APPWRITE_DATABASE || "worthscroll";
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
const db = () => new TablesDB(admin());
export async function get<T>(tableId: string, rowId: string) {
  try {
    return (await db().getRow({ databaseId, tableId, rowId })) as unknown as T;
  } catch (e) {
    if (e instanceof AppwriteException && e.code === 404) return null;
    throw e;
  }
}
export async function rows<T>(tableId: string, queries: string[] = []) {
  const result: T[] = [];
  let cursor = "";
  for (;;) {
    const { rows: page } = await db().listRows({
      databaseId,
      tableId,
      queries: [
        ...queries,
        Query.limit(100),
        ...(cursor ? [Query.cursorAfter(cursor)] : []),
      ],
    });
    result.push(...(page as unknown as T[]));
    if (page.length < 100) return result;
    cursor = page.at(-1)!.$id;
  }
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
export const profile = async (user: string): Promise<Profile> => {
  const saved = await get<Profile>("user_profiles", user);
  return { ...defaults, ...saved, theme: saved?.theme === "light" ? "light" : "dark" };
};
export async function config() {
  return {
    ...settings,
    ...JSON.parse(
      (await get<{ value: string }>("settings", "public"))?.value || "{}",
    ),
  } as typeof settings;
}
const approved = Query.equal("status", "approved");
const readCatalog = unstable_cache(
  async (): Promise<Catalog> => {
    const [categories, channels, all, options] = await Promise.all([
      rows<Category>("categories", [
        Query.equal("active", true),
        Query.orderAsc("position"),
      ]),
      rows<Channel>("channels", [
        approved,
        Query.select([
          "$id",
          "id",
          "name",
          "url",
          "avatar",
          "featured",
          "editorial",
        ]),
      ]),
      rows<Video>("videos", [
        approved,
        Query.equal("available", true),
        Query.equal("embeddable", true),
        Query.equal("reviewed", true),
        Query.select([
          "$id",
          "id",
          "title",
          "category",
          "channel",
          "thumbnail",
          "tags",
          "seconds",
          "published",
          "added",
          "editorial",
          "featured",
        ]),
      ]),
      config(),
    ]);
    const videos = all
      .filter(
        (v) =>
          channels.some((c) => c.id === v.channel) &&
          categories.some((c) => c.slug === v.category),
      )
      .sort((a, b) => Date.parse(b.added) - Date.parse(a.added));
    return {
      categories,
      channels: channels.filter((c) => videos.some((v) => v.channel === c.id)),
      videos,
      config: options,
    };
  },
  ["public-catalog", databaseId, env.APPWRITE_PROJECT || "preview"],
  { revalidate: 120, tags: ["catalog"] },
);
export const catalog = () => (preview ? sample : readCatalog());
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
