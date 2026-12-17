import { notFound } from "next/navigation";
import { profile, historyIds, type viewer } from "@/lib/db";
import { defaults, type Profile } from "@/lib/model";
import { cards, viewData } from "@/lib/feed";
import { Other } from "./other";
import { BrowseView } from "./browse-view";
import { Form, Slides, Player, Menu, Theme, SidebarBackdrop } from "./controls";
import Link from "./link";
import { VideoFeed } from "./feed";
export async function Browse({
  parts,
  query,
  u,
}: {
  parts: string[];
  query: Record<string, string>;
  u: Awaited<ReturnType<typeof viewer>>;
}) {
  const [page = ""] = parts;
  const p: Profile = u ? await profile(u.id) : defaults;
  const history =
    u && (page === "history" || (p.personal && (!page || page === "watch")))
      ? (p.history ?? (await historyIds(u.id)))
      : [];
  const ids = !u
    ? undefined
    : page === "history"
      ? history
      : page === "saved"
        ? p.saved
        : page === "liked"
          ? p.likes
          : page === "following"
            ? p.follows
            : undefined;

  const view = await viewData(parts, query, !!u && p.personal, ids);
  const { data } = view;
  const initial = data.feed
    ? cards({ ...data, videos: data.feed.videos })
    : undefined;
  return (
    <BrowseView
      {...view}
      {...{ u, p, history, initial, notFound }}
      ui={{
        Form,
        Slides,
        Player,
        Menu,
        Theme,
        SidebarBackdrop,
        Link,
        VideoFeed,
      }}
      fallback={<Other {...{ page, u, p, query, data }} />}
    />
  );
}
