import { Query } from "node-appwrite";
import { preview, rows, visibleVideoQueries, readCache } from "./db";
import { publicCache } from "./public-cache";
import { sample } from "./sample";
import type { Channel, Video } from "./model";

export const pageSize = 12;
export function pageNumber(value?: string) {
  return Math.min(10000, Math.max(1, Math.floor(Number(value) || 1)));
}
const approved = Query.equal("status", "approved");
const creatorFields = Query.select(["id", "name", "avatar", "featured"]);
const fields = [
  "id",
  "title",
  "category",
  "channel",
  "thumbnail",
  "seconds",
  "published",
];
const any = (conditions: string[]) =>
  conditions.length === 1 ? conditions[0] : Query.or(conditions);
const offset = (page: number) => (page - 1) * pageSize;

async function creatorsById(ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  if (preview) return sample.channels.filter((c) => unique.includes(c.id));
  return rows<Channel>("channels", unique.length, [
    approved,
    Query.equal("id", unique),
    creatorFields,
  ]);
}

async function loadDirectory(q: string, page: number) {
  const start = offset(page);
  const list = preview
    ? sample.channels
        .filter((c) => c.name.toLowerCase().includes(q))
        .sort(
          (a, b) =>
            Number(b.featured) - Number(a.featured) ||
            a.name.localeCompare(b.name),
        )
        .slice(start, start + pageSize + 1)
    : await rows<Channel>("channels", pageSize + 1, [
        approved,
        ...(q ? [Query.contains("name", q)] : []),
        creatorFields,
        Query.orderDesc("featured"),
        Query.orderAsc("name"),
        Query.orderAsc("$id"),
        Query.offset(start),
      ]);
  return { channels: list.slice(0, pageSize), more: list.length > pageSize };
}
export const directory = preview
  ? loadDirectory
  : publicCache("directory", loadDirectory);

type Filters = {
  q: string;
  creator: string;
  category: string;
  since: string;
  sort: string;
};
async function loadSearch(
  { q, creator, category, since, sort }: Filters,
  page: number,
  active: string[],
) {
  const terms = [...new Set(q.split(/\s+/).filter(Boolean))].slice(0, 8);
  const start = offset(page);
  const empty = {
    videos: [] as Video[],
    channels: [] as Channel[],
    more: false,
  };
  if (!active.length || (category && !active.includes(category))) return empty;
  // Resolve matching creator names in one small projection, then match every
  // term across fields. No full-text schema migration is required.
  const names = preview
    ? sample.channels
    : terms.length
      ? await rows<Channel>("channels", 24, [
          approved,
          any(terms.map((t) => Query.contains("name", t))),
          Query.select(["id", "name"]),
          Query.orderAsc("$id"),
        ])
      : [];
  const matches = terms.map((term) => {
    const ids = names
      .filter((c) => c.name.toLowerCase().includes(term))
      .map((c) => c.id);
    return any([
      Query.contains("title", term),
      Query.contains("editorial", term),
      Query.contains("category", term),
      Query.contains("tags", [term]),
      ...(ids.length ? [Query.equal("channel", ids)] : []),
    ]);
  });
  const scores = (v: Video, channels: Channel[]) =>
    terms.map((t) =>
      [
        v.title,
        channels.find((c) => c.id === v.channel)?.name || "",
        v.tags?.join(" ") || "",
        v.editorial || "",
        v.category,
      ].findIndex((f) => f.toLowerCase().includes(t)),
    );
  const pool = preview
    ? sample.videos
        .filter(
          (v) =>
            (!category || category === v.category) &&
            (!creator || creator === v.channel) &&
            (!since || v.published >= since) &&
            scores(v, names).every((x) => x >= 0),
        )
        .sort((a, b) =>
          sort === "new"
            ? b.published.localeCompare(a.published)
            : b.added.localeCompare(a.added),
        )
        .slice(start, start + pageSize + 1)
    : await rows<Video>("videos", pageSize + 1, [
        ...visibleVideoQueries,
        Query.equal("category", category ? [category] : active),
        ...(creator ? [Query.equal("channel", creator)] : []),
        ...(since ? [Query.greaterThanEqual("published", since)] : []),
        ...matches,
        Query.orderDesc(sort === "new" ? "published" : "added"),
        Query.orderDesc("$id"),
        Query.offset(start),
        Query.select([
          ...fields,
          ...(terms.length && !sort ? ["tags", "editorial"] : []),
        ]),
      ]);
  const pageRows = pool.slice(0, pageSize);
  const channels = await creatorsById([
    ...pageRows.map((v) => v.channel),
    ...(creator ? [creator] : []),
  ]);
  const videos = pageRows.filter((v) =>
    channels.some((c) => c.id === v.channel),
  );
  if (terms.length && !sort) {
    const score = (v: Video) =>
      scores(v, channels).reduce((sum, i) => sum + (i < 0 ? 0 : 5 - i), 0);
    videos.sort((a, b) => score(b) - score(a));
  }
  return { videos, channels, more: pool.length > pageSize };
}
const cachedSearch = preview ? loadSearch : publicCache("search", loadSearch);
export function search(
  query: Record<string, string>,
  page: number,
  active: string[],
) {
  const date = query.since || "";
  return cachedSearch(
    {
      q: (query.q || "").trim().toLowerCase().slice(0, 160),
      creator: (query.creator || "").slice(0, 96),
      category: (query.category || "").slice(0, 64),
      since:
        /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
          ? new Date(date).toISOString()
          : "",
      sort: ["new", "added"].includes(query.sort) ? query.sort : "",
    },
    page,
    active,
  );
}

// Cache only public card fields in process memory. The server resolves IDs
// from the authenticated profile and history. Never send those lists to Redis.
const libraryCache = readCache(async (input: string) => {
  const { ids, following }: { ids: string[]; following: boolean } =
    JSON.parse(input);
  if (following)
    return { channels: await creatorsById(ids), videos: [] as Video[] };
  const videos = preview
    ? sample.videos.filter((v) => ids.includes(v.id))
    : await rows<Video>("videos", ids.length, [
        ...visibleVideoQueries,
        Query.equal("id", ids),
        Query.select(fields),
      ]);
  return { videos, channels: await creatorsById(videos.map((v) => v.channel)) };
});
export const clearLibraryCards = libraryCache.clear;
export async function libraryPage(
  ids: string[],
  following: boolean,
  page: number,
  active: string[],
) {
  const start = offset(page);
  const slice = ids.slice(start, start + pageSize);
  if (!slice.length) return { videos: [], channels: [], more: false };
  const { videos, channels } = await libraryCache.read(
    JSON.stringify({ ids: [...slice].sort(), following }),
  );
  const visible = videos.filter(
    (v) =>
      active.includes(v.category) && channels.some((c) => c.id === v.channel),
  );
  return {
    videos: visible.sort((a, b) => slice.indexOf(a.id) - slice.indexOf(b.id)),
    channels: following
      ? [...channels].sort((a, b) => slice.indexOf(a.id) - slice.indexOf(b.id))
      : channels,
    more: ids.length > start + pageSize,
  };
}
