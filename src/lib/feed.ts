import { createHmac, timingSafeEqual } from "node:crypto";
import { Query } from "node-appwrite";
import { publicCache } from "./public-cache";
import {
  databaseId,
  db,
  key,
  navigation,
  preview,
  publicDetails,
  visibleVideoQueries,
} from "./db";
import type { Video, Channel, Catalog } from "./model";
import { sample } from "./sample";

import {
  directory,
  libraryPage,
  pageNumber,
  pageSize,
  search,
} from "./listings";
type Scope = {
  category?: string;
  channel?: string;
  exclude?: string;
  featured?: boolean;
  pool?: boolean;
};
type Cursor = { scope: Scope; after: string };

// Only issue continuations for a feed the server has already rendered.
function sign(body: string) {
  return createHmac(
    "sha256",
    preview ? "local-sample" : process.env.APPWRITE_KEY!,
  )
    .update("worthscroll-feed-v1:" + body)
    .digest("base64url");
}
function encode(cursor: Cursor) {
  const body = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return body + "." + sign(body);
}
export function decode(token: string): Cursor | null {
  if (token.length > 768 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [body, signature] = token.split(".");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(body))))
    return null;
  return JSON.parse(Buffer.from(body, "base64url").toString());
}

// Read a bounded window, plus one lookahead. Keep descriptions and editorial
// text out of feeds. Apply approval to both sides of the video/creator join.
async function windowRows(scope: Scope, after: string, limit: number) {
  if (preview) {
    const start = after
      ? sample.videos.findIndex((v) => v.id === after) + 1
      : 0;
    const videos = sample.videos
      .slice(start)
      .filter(
        (v) =>
          (!scope.category || v.category === scope.category) &&
          (!scope.channel || v.channel === scope.channel) &&
          (!scope.featured || v.featured) &&
          v.id !== scope.exclude,
      )
      .slice(0, limit);
    return {
      videos,
      channels: sample.channels.filter((c) =>
        videos.some((v) => v.channel === c.id),
      ),
    };
  }
  const store = db();
  const result = await store.listRows({
    databaseId,
    tableId: "videos",
    total: false,
    queries: [
      ...visibleVideoQueries,
      ...(scope.category ? [Query.equal("category", scope.category)] : []),
      ...(scope.channel ? [Query.equal("channel", scope.channel)] : []),
      ...(scope.featured ? [Query.equal("featured", true)] : []),
      ...(scope.exclude ? [Query.notEqual("id", scope.exclude)] : []),
      Query.orderDesc("added"),
      Query.orderDesc("$id"),
      ...(after ? [Query.cursorAfter(key(after))] : []),
      Query.limit(limit),
      Query.select([
        "id",
        "title",
        "category",
        "channel",
        "thumbnail",
        "seconds",
        "published",
        "featured",
        ...(scope.pool ? ["tags"] : []),
      ]),
    ],
  });
  const videos = result.rows as unknown as Video[];
  const ids = [...new Set(videos.map((v) => v.channel))];
  if (!ids.length) return { videos, channels: [] };
  const creators = await store.listRows({
    databaseId,
    tableId: "channels",
    total: false,
    queries: [
      Query.equal("status", "approved"),
      Query.equal("id", ids),
      Query.limit(ids.length),
      Query.select(["id", "name", "avatar"]),
    ],
  });
  return { videos, channels: creators.rows as unknown as Channel[] };
}
async function loadWindow(scope: Scope, after: string, slugs: string[]) {
  const active = new Set(slugs);
  const size = scope.pool ? 96 : scope.featured ? 5 : pageSize;
  const videos: Video[] = [],
    creators = new Map<string, Channel>();
  let next = "";
  // Archived creators can leave holes. Stop scanning after three windows.
  for (let i = 0; i < 3; i++) {
    const limit = scope.pool ? size : size + 1 - videos.length;
    const batch = await windowRows(scope, after, limit);
    for (const c of batch.channels) creators.set(c.id, c);
    for (const v of batch.videos) {
      if (active.has(v.category) && creators.has(v.channel)) videos.push(v);
    }
    if (scope.pool)
      return {
        videos: videos.slice(0, size),
        channels: [...creators.values()],
        next: "",
      };
    if (videos.length > size) {
      videos.pop();
      next = encode({ scope, after: videos.at(-1)!.id });
      break;
    }
    if (batch.videos.length < limit) break;
    after = batch.videos.at(-1)!.id;
    if (i === 2) next = encode({ scope, after });
  }
  return {
    videos,
    channels: [...creators.values()].filter((c) =>
      videos.some((v) => v.channel === c.id),
    ),
    next,
  };
}
const cachedWindow = publicCache("feed-v2", loadWindow);
export async function feedWindow(scope: Scope = {}, after = "") {
  const { categories } = await navigation();
  return (preview ? loadWindow : cachedWindow)(
    scope,
    after,
    categories.map((c) => c.slug),
  );
}

export function cards({
  videos,
  channels,
  categories,
}: Pick<Catalog, "videos" | "channels" | "categories">) {
  return videos.map((v) => {
    const c = channels.find((c) => c.id === v.channel)!;
    return {
      id: v.id,
      title: v.title,
      thumbnail: v.thumbnail,
      seconds: v.seconds,
      published: v.published,
      category: categories.find((c) => c.slug === v.category)?.name,
      creator: { id: c.id, name: c.name, avatar: c.avatar },
    };
  });
}
export type FeedCard = ReturnType<typeof cards>[number];

export async function publicVideo(id: string) {
  if (preview) return sample.videos.find((v) => v.id === id);
  if (!/^[\w-]{11}$/.test(id)) return;
  const v = await publicDetails("videos", id);
  if (
    !v ||
    !("reviewed" in v) ||
    v.status !== "approved" ||
    !v.reviewed ||
    !v.available ||
    !v.embeddable
  )
    return;
  const [c, nav] = await Promise.all([
    publicDetails("channels", v.channel),
    navigation(),
  ]);
  if (
    c?.status === "approved" &&
    nav.categories.some((x) => x.slug === v.category)
  )
    return v;
}

type BrowseData = Catalog & {
  feed?: { videos: Video[]; next: string };
  picks?: Video[];
  more?: boolean;
};
export async function browseData(
  page: string,
  id: string,
  personal: boolean,
  query: Record<string, string>,
  libraryIds?: string[],
): Promise<BrowseData> {
  const nav = await navigation();
  const empty = { ...nav, videos: [], channels: [] };
  if (nav.config.maintenance) return empty;
  const current = pageNumber(query.page);
  const active = nav.categories.map((c) => c.slug);
  const filtered = !!(
    query.q ||
    query.creator ||
    query.since ||
    query.sort ||
    query.category
  );
  if (libraryIds)
    return {
      ...nav,
      ...(await libraryPage(libraryIds, page === "following", current, active)),
    };
  if (page === "creators")
    return {
      ...empty,
      ...(await directory(
        (query.q || "").trim().toLowerCase().slice(0, 96),
        current,
      )),
    };
  if (!page) {
    const picks = nav.config.hero
      ? await feedWindow({ featured: true })
      : empty;
    const [feed, pool] = await Promise.all([
      feedWindow(picks.videos.length ? { exclude: picks.videos[0].id } : {}),
      personal ? feedWindow({ pool: true }) : null,
    ]);
    const creators = new Map(
      [...feed.channels, ...picks.channels, ...(pool?.channels || [])].map(
        (c) => [c.id, c],
      ),
    );
    return {
      ...nav,
      channels: [...creators.values()],
      videos: pool?.videos ?? feed.videos,
      picks: picks.videos,
      feed,
    };
  }
  if (
    page === "creator" ||
    (!filtered && (page === "category" || page === "explore"))
  ) {
    if (page === "category" && !nav.categories.some((c) => c.slug === id))
      return empty;
    if (page === "creator" && (!id || id.length > 96)) return empty;
    const feed = await feedWindow(
      page === "creator"
        ? { channel: id }
        : page === "category"
          ? { category: id }
          : {},
    );
    if (page === "creator" && !feed.channels.length) {
      const c = preview
        ? sample.channels.find((x) => x.id === id)
        : await publicDetails("channels", id);
      if (c && "name" in c && c.status === "approved")
        return { ...nav, videos: [], channels: [c], feed };
    }
    return { ...nav, ...feed, feed };
  }
  if (page === "watch") {
    const v = await publicVideo(id);
    if (!v) return empty;
    const creator = preview
      ? sample.channels.find((c) => c.id === v.channel)
      : await publicDetails("channels", v.channel);
    if (!creator || !("name" in creator)) return empty;
    const batch = await feedWindow(personal ? { pool: true } : {});
    return {
      ...nav,
      videos: [v, ...batch.videos.filter((x) => x.id !== id)],
      channels: [creator, ...batch.channels],
    };
  }
  if (["category", "search", "explore"].includes(page))
    return {
      ...nav,
      ...(await search(
        page === "category" ? { ...query, category: id } : query,
        current,
        active,
      )),
    };
  return empty;
}
