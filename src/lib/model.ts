export type Category = {
  name: string;
  slug: string;
  icon: string;
  description: string;
  position: number;
  active: boolean;
};
export type Channel = {
  id: string;
  name: string;
  avatar: string;
  description: string;
  url: string;
  status: string;
  featured: boolean;
  added: string;
  banner: string;
};
export type Video = {
  id: string;
  title: string;
  description?: string;
  thumbnail: string;
  category: string;
  tags: string[];
  seconds: number;
  published: string;
  added: string;
  status: string;
  featured: boolean;
  available: boolean;
  embeddable: boolean;
  channel: string;
};
export const defaults = {
  likes: [] as string[],
  saved: [] as string[],
  follows: [] as string[],
  interests: [] as string[],
  tags: [] as string[],
  dismissed: [] as string[],
  personal: true,
  theme: "dark",
  display: "grid",
};
export type Profile = typeof defaults & { history?: string[] | null };
export const weights = {
  follow: 6,
  liked: 3,
  interest: 4,
  tag: 2,
  recent: 2,
  featured: 2,
  discovery: 1,
};
const defaultBanner = {
  enabled: true,
  message: "Seen a video worth sharing? Help others discover it.",
  label: "Submit a video",
  href: "/submit",
};

export function validBannerLink(href: string) {
  if (!href || /[\\\s]/.test(href)) return false;
  if (href.startsWith("/")) return !href.startsWith("//");
  if (!/^https:\/\//i.test(href)) return false;
  try {
    const url = new URL(href);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const settings = {
  ...weights,
  hero: true,
  latest: true,
  maintenance: false,
  sync: true,
  banner: defaultBanner,
};
export type Catalog = {
  videos: Video[];
  channels: Channel[];
  categories: Category[];
  config: typeof settings;
};
export function recommend(
  videos: Video[],
  p: Profile,
  history: string[],
  w: typeof weights,
  current?: Video,
) {
  const seen = new Set(history),
    liked = videos.filter((v) => p.likes.includes(v.id)),
    recent = videos.filter((v) => history.slice(0, 10).includes(v.id));
  const knownCategories = new Set(
    videos.filter((v) => seen.has(v.id)).map((v) => v.category),
  );
  return videos
    .filter(
      (v) =>
        v.id !== current?.id &&
        !p.dismissed.includes(v.id) &&
        (!p.personal || !seen.has(v.id)),
    )
    .map((v) => {
      let score = 0;
      const reasons: string[] = [];
      function add(key: keyof typeof weights, reason: string) {
        if (w[key] > 0) {
          score += w[key];
          reasons.push(reason);
        }
      }
      if (current?.category === v.category) add("interest", "Same category");
      if (current?.channel === v.channel) add("follow", "Same creator");
      if (p.personal) {
        if (p.follows.includes(v.channel))
          add("follow", "You follow this creator");
        if (p.interests.includes(v.category))
          add("interest", "One of your interests");
        if (
          liked.some(
            (x) => x.channel === v.channel || x.category === v.category,
          )
        )
          add("liked", "Similar to videos you liked");
        const tag = v.tags.find(
          (t) => p.tags.includes(t) || liked.some((x) => x.tags.includes(t)),
        );
        if (tag) add("tag", "Shared tag · " + tag);
        if (recent.some((x) => x.category === v.category))
          add("recent", "Related to recent viewing");
        else if (
          history.length &&
          !p.interests.includes(v.category) &&
          !knownCategories.has(v.category)
        )
          add("discovery", "Explore a new category");
      }
      if (v.featured) add("featured", "Editor’s pick");
      return { v, score, reason: reasons.join(" · ") || "From the collection" };
    })
    .sort((a, b) => b.score - a.score);
}
export function duration(n: number) {
  return [Math.floor(n / 3600) || null, Math.floor(n / 60) % 60, n % 60]
    .filter((x) => x !== null)
    .map((x, i) => String(x).padStart(i ? 2 : 1, "0"))
    .join(":");
}
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
