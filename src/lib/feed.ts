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
  readCache,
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
  fromHome?: boolean;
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

// Keep descriptions out of the feed and check both creator and video approval.
async function windowVideos(scope: Scope, after: string, limit: number) {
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
    return videos;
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
  return result.rows as unknown as Video[];
}
async function batchCreators(videos: Video[]) {
  if (preview)
    return sample.channels.filter((c) =>
      videos.some((v) => v.channel === c.id),
    );
  const ids = [...new Set(videos.map((v) => v.channel))];
  if (!ids.length) return [];
  const creators = await db().listRows({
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
  return creators.rows as unknown as Channel[];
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
    const batch = await windowVideos(scope, after, limit);
    for (const c of await batchCreators(batch)) creators.set(c.id, c);
    for (const v of batch) {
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
    if (batch.length < limit) break;
    after = batch.at(-1)!.id;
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
// Two visible pages plus one lookahead and space for an excluded hero.
const homeLimit = 2 * pageSize + 2;
async function loadHome(hero: boolean, active: string[]) {
  const [latest, featured] = await Promise.all([
    windowVideos({}, "", homeLimit),
    hero
      ? windowVideos({ featured: true }, "", 5)
      : Promise.resolve([] as Video[]),
  ]);
  const channels = await batchCreators([...latest, ...featured]);
  const approved = new Set(channels.map((c) => c.id));
  const visible = (v: Video) =>
    approved.has(v.channel) && active.includes(v.category);
  return {
    latest: latest.filter(visible),
    picks: featured.filter(visible),
    channels,
    more: latest.length === homeLimit ? latest.at(-1)!.id : "",
  };
}
const sharedHome = publicCache("home-v1", loadHome);
type Home = Awaited<ReturnType<typeof loadHome>>;
const processCache = globalThis as typeof globalThis & {
  wsHome?: ReturnType<typeof readCache<Home>>;
};
const front = (processCache.wsHome ??= readCache(async (input) => {
  const [hero, active]: [boolean, string[]] = JSON.parse(input);
  return (preview ? loadHome : sharedHome)(hero, active);
}));
export const clearHome = front.clear;
function home(nav: Awaited<ReturnType<typeof navigation>>) {
  return front.read(
    JSON.stringify([nav.config.hero, nav.categories.map((c) => c.slug)]),
  );
}
function homePage(data: Home, exclude?: string, after = "") {
  const list = data.latest.filter((v) => v.id !== exclude);
  const start = after ? list.findIndex((v) => v.id === after) + 1 : 0;
  if (after && !start) return null;
  const videos = list.slice(start, start + pageSize);
  const next =
    list.length > start + pageSize
      ? encode({ scope: { exclude, fromHome: true }, after: videos.at(-1)!.id })
      : data.more
        ? encode({ scope: { exclude }, after: data.more })
        : "";
  return { videos, channels: data.channels, next };
}
const cachedWindow = publicCache("feed-v2", loadWindow);
export async function feedWindow(scope: Scope = {}, after = "") {
  const nav = await navigation();
  const { categories } = nav;
  if (scope.fromHome) {
    const found = homePage(await home(nav), scope.exclude, after);
    if (found) return found;
    scope = { exclude: scope.exclude };
  }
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

export async function publicVideo(id: string, known?: Channel[]) {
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
    known?.find((c) => c.id === v.channel)
      ? { status: "approved" }
      : publicDetails("channels", v.channel),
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
    const [featured, pool] = await Promise.all([
      home(nav),
      personal ? feedWindow({ pool: true }) : null,
    ]);
    const feed = homePage(featured, featured.picks[0]?.id)!;

    const creators = new Map(
      [...feed.channels, ...(pool?.channels || [])].map((c) => [c.id, c]),
    );
    return {
      ...nav,
      channels: [...creators.values()],
      videos: pool?.videos ?? feed.videos,
      picks: featured.picks,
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
    if (page === "creator") {
      const c = preview
        ? sample.channels.find((x) => x.id === id)
        : await publicDetails("channels", id);
      if (!c || !("name" in c) || (!preview && c.status !== "approved"))
        return empty;
      return { ...nav, videos: feed.videos, channels: [c], feed };
    }
    return { ...nav, ...feed, feed };
  }
  if (page === "watch") {
    const batch = personal
      ? await feedWindow({ pool: true })
      : homePage(await home(nav))!;
    const v = await publicVideo(id, batch.channels);
    if (!v) return empty;
    const creator =
      batch.channels.find((c) => c.id === v.channel) ??
      (preview
        ? sample.channels.find((c) => c.id === v.channel)
        : await publicDetails("channels", v.channel));
    if (!creator || !("name" in creator)) return empty;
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
export async function viewData(
  parts: string[],
  query: Record<string, string>,
  personal = false,
  ids?: string[],
) {
  const [page = "", id] = parts;
  return {
    parts,
    query,
    current: pageNumber(query.page),
    preview,
    data: await browseData(page, id, personal, query, ids),
  };
}
