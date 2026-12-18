import { get, put, patch, key, rows } from "./db";
import type { Channel, Video } from "./model";
import { AppwriteException, Query } from "node-appwrite";
export class InputError extends Error {}
export function check(
  ok: unknown,
  message = "Check the form fields.",
): asserts ok {
  if (!ok) throw new InputError(message);
}
export function parseURL(value: string) {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw new InputError("Enter a YouTube URL.");
  }
  const host = u.hostname.replace(/^(www|m)\./, "");
  check(
    u.protocol === "https:" &&
      ["youtu.be", "youtube.com"].includes(host) &&
      !u.username &&
      !u.password &&
      !u.port,
    "Use an HTTPS YouTube link.",
  );
  const [, a, b] = u.pathname.split("/");
  check(a !== "shorts", "Shorts are excluded.");
  if (host === "youtube.com" && (a.startsWith("@") || a === "channel")) {
    const id = decodeURIComponent(a === "channel" ? b : a);
    check(
      /^UC[\w-]{22}$/.test(id) || /^@[\p{L}\p{N}_.-]{1,50}$/u.test(id),
      "Use a channel ID or @handle.",
    );
    return {
      kind: "channel",
      id,
      url:
        "https://www.youtube.com/" +
        (id.startsWith("@") ? "" : "channel/") +
        id,
    };
  }
  const id =
    (host === "youtu.be"
      ? a
      : a === "watch"
        ? u.searchParams.get("v")
        : a === "embed"
          ? b
          : "") || "";
  check(/^[\w-]{11}$/.test(id), "Use a video, channel or @handle link.");
  return { kind: "video", id, url: "https://www.youtube.com/watch?v=" + id };
}
type Item = {
  id: string;
  snippet: {
    title: string;
    description: string;
    channelId: string;
    publishedAt: string;
    thumbnails: Record<string, { url: string }>;
  };
  contentDetails: {
    duration: string;
    regionRestriction?: object;
    contentRating?: { ytRating?: string };
    relatedPlaylists: { uploads: string };
    videoId: string;
  };
  brandingSettings?: { image?: { bannerExternalUrl: string } };
  status: { privacyStatus: string; embeddable: boolean; uploadStatus: string };
};
async function api(resource: string, params: Record<string, string>) {
  check(process.env.YOUTUBE_KEY, "Set YOUTUBE_KEY first.");
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/" +
      resource +
      "?" +
      new URLSearchParams(params),
    {
      headers: { "X-Goog-Api-Key": process.env.YOUTUBE_KEY },
      cache: "no-store",
    },
  );
  check(
    response.ok,
    "YouTube request failed (" +
      response.status +
      "). Check API settings and quota.",
  );
  return (await response.json()) as { items: Item[]; nextPageToken?: string };
}
const now = () => new Date().toISOString();
function metadata(i: Item) {
  const { snippet: s, contentDetails: d, status } = i;
  const [, days, h, m, sec] =
    d.duration.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) || [];
  const seconds =
    Number(days || 0) * 86400 +
    Number(h || 0) * 3600 +
    Number(m || 0) * 60 +
    Number(sec || 0);
  return {
    id: i.id,
    channel: s.channelId,
    title: s.title,
    description: s.description,
    thumbnail:
      (
        s.thumbnails.maxres ||
        s.thumbnails.standard ||
        s.thumbnails.high ||
        s.thumbnails.default
      )?.url || "",
    seconds,
    published: s.publishedAt,
    embeddable: !!status.embeddable,
    available:
      seconds > 0 &&
      status.privacyStatus === "public" &&
      status.uploadStatus === "processed" &&
      !d.regionRestriction &&
      !d.contentRating?.ytRating,
    refreshed: now(),
  };
}
const channels = (id: string) =>
  api("channels", {
    part: "snippet,brandingSettings,contentDetails",
    ...(id.startsWith("@") ? { forHandle: id } : { id }),
  });
function channelData(i: Item) {
  return {
    id: i.id,
    url: "https://www.youtube.com/channel/" + i.id,
    name: i.snippet.title,
    avatar:
      i.snippet.thumbnails.high?.url || i.snippet.thumbnails.default?.url || "",
    banner: i.brandingSettings?.image?.bannerExternalUrl || "",
    description: i.snippet.description,
    refreshed: now(),
  };
}
const draft = () => ({
  status: "pending",
  featured: false,
  added: now(),
});
async function importCreator(id: string, required: boolean) {
  if (!required && (await get("channels", key(id)))) return;
  const [c] = (await channels(id)).items;
  check(c, "Channel unavailable.");
  await put("channels", key(c.id), { ...channelData(c), ...draft() }, true);
}
export async function importURL(url: string) {
  const { kind, id } = parseURL(url);
  if (kind === "channel") return importCreator(id, true);
  const [i] = (
    await api("videos", { id, part: "snippet,contentDetails,status" })
  ).items;
  check(i, "Video unavailable.");
  const v = metadata(i);
  await importCreator(v.channel, false);
  await put(
    "videos",
    key(id),
    { ...v, ...draft(), reviewed: false, tags: [], category: "" },
    true,
  );
}
export async function uploads(id: string, pageToken = "") {
  const [c] = (await channels(id)).items;
  check(c, "Channel unavailable.");
  return api("playlistItems", {
    part: "snippet,contentDetails",
    playlistId: c.contentDetails.relatedPlaylists.uploads,
    maxResults: "25",
    pageToken,
  });
}
export function playlistId(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new InputError("Paste a YouTube playlist link.");
  }
  const id = url.searchParams.get("list") || "";
  check(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^(?:(?:www|m|music)\.)?youtube\.com$|^youtu\.be$/.test(url.hostname) &&
      /^[\w-]{10,96}$/.test(id),
    "Use a YouTube playlist link containing list=.",
  );
  return id;
}

export async function previewLessons(url: string, pageToken: string) {
  const page = await api("playlistItems", {
    playlistId: playlistId(url),
    part: "snippet,contentDetails",
    maxResults: "50",
    pageToken,
    fields: "nextPageToken,items(snippet(title),contentDetails(videoId))",
  });
  return {
    items: page.items.map((i) => ({
      id: i.contentDetails?.videoId || "",
      title: i.snippet.title,
    })),
    next: page.nextPageToken || "",
  };
}

async function missing(table: string, ids: string[]) {
  if (!ids.length) return [];
  const existing = await rows<{ id: string }>(table, ids.length, [
    Query.equal("id", ids),
    Query.select(["id"]),
  ]);
  const known = new Set(existing.map((x) => x.id));
  return ids.filter((id) => !known.has(id));
}

// Create only. A retry or concurrent import must never overwrite a review.
async function createDraft<T extends { id: string }>(table: string, data: T) {
  try {
    await put(table, key(data.id), data, true);
    return true;
  } catch (e) {
    if (e instanceof AppwriteException && e.code === 409) return false;
    throw e;
  }
}
export async function importLessons(ids: string[], category: string) {
  check(
    ids.length > 0 &&
      ids.length <= 25 &&
      ids.every((id) => /^[\w-]{11}$/.test(id)),
  );
  const fresh = await missing("videos", ids);
  const items = fresh.length
    ? (
        await api("videos", {
          id: fresh.join(","),
          part: "snippet,contentDetails,status",
        })
      ).items
    : [];
  const usable = items.map(metadata).filter((v) => v.available && v.embeddable);
  const creators = await missing("channels", [
    ...new Set(usable.map((v) => v.channel)),
  ]);
  const absent = new Set(creators);
  let created = 0,
    imported = 0;
  if (creators.length) {
    for (const c of (await channels(creators.join(","))).items) {
      if (await createDraft("channels", { ...channelData(c), ...draft() }))
        created++;
      absent.delete(c.id);
    }
  }
  const skipped: string[] = [];
  for (const id of fresh) {
    const v = usable.find((v) => v.id === id);
    if (!v || absent.has(v.channel)) {
      skipped.push(id);
      continue;
    }
    if (
      await createDraft("videos", {
        ...v,
        ...draft(),
        reviewed: true,
        tags: [],
        category,
      })
    )
      imported++;
  }
  return {
    imported,
    created,
    skipped,
    existing: ids.length - imported - skipped.length,
  };
}
export async function refresh() {
  const cutoff = new Date(Date.now() - 14 * 86400000).toISOString();
  for (const table of ["videos", "channels"]) {
    const list = await rows<Video | Channel>(table, 50, [
      Query.orderAsc("refreshed"),
      Query.lessThan("refreshed", cutoff),
      Query.select(["id", "$id"]),
    ]);
    if (list.length) {
      const batch = list,
        id = batch.map((x) => x.id).join(",");
      const { items } =
        table === "videos"
          ? await api("videos", { id, part: "snippet,contentDetails,status" })
          : await channels(id);
      for (const x of batch) {
        const i = items.find((y) => y.id === x.id);
        await patch(
          table,
          key(x.id),
          i
            ? table === "videos"
              ? metadata(i)
              : channelData(i)
            : table === "videos"
              ? {
                  available: false,
                  title: "Unavailable",
                  description: "",
                  thumbnail: "",
                  refreshed: now(),
                }
              : {
                  status: "archived",
                  name: "Unavailable",
                  avatar: "",
                  banner: "",
                  description: "",
                  refreshed: now(),
                },
        );
      }
    }
  }
}
