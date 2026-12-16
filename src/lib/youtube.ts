import { get, put, patch, key, rows } from "./db";
import type { Channel, Video } from "./model";
import { Query } from "node-appwrite";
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
  editorial: "",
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
export async function refresh() {
  const cutoff = new Date(Date.now() - 14 * 86400000).toISOString();
  for (const table of ["videos", "channels"]) {
    const list = await rows<Video | Channel>(table, [
      Query.lessThan("refreshed", cutoff),
      Query.select(["id", "$id"]),
    ]);
    for (let j = 0; j < list.length; j += 50) {
      const batch = list.slice(j, j + 50),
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
