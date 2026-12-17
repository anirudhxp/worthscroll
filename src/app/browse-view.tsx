import { Select } from "@/app/select";
// Serve creator images directly from the YouTube CDN without an optimization proxy.
/* eslint-disable @next/next/no-img-element */

import {
  BookmarkSimpleIcon,
  PlayIcon,
  HeartIcon,
  ArrowUpRightIcon,
  SparkleIcon,
  CaretRightIcon,
  ClockIcon,
  FlagIcon,
  XIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react/ssr";
import type { viewer } from "@/lib/db";
import {
  type Profile,
  recommend,
  duration,
  type Video,
  type Channel,
} from "@/lib/model";
import { Shell } from "./shell";
import { avatar, date } from "./card-meta";
function links(s: string) {
  return s.split(/(https?:\/\/[^\s<>]+)/g).map((x, i) =>
    i % 2 ? (
      <a key={i} href={x} rel="noopener noreferrer" target="_blank">
        {x}
      </a>
    ) : (
      x
    ),
  );
}

type Controls = typeof import("./controls");
export type BrowseUI = {
  Link: typeof import("./link").default;
  Menu: Controls["Menu"];
  Theme: Controls["Theme"];
  SidebarBackdrop: Controls["SidebarBackdrop"];
  Form: Controls["Form"];
  Slides: Controls["Slides"];
  Player: Controls["Player"];
  VideoFeed?: typeof import("./feed").VideoFeed;
  More?: React.ComponentType<{ cursor: string }>;
};
export type ViewData = {
  parts: string[];
  query: Record<string, string>;
  current: number;
  preview: boolean;
  data: Awaited<ReturnType<typeof import("@/lib/feed").browseData>>;
};
export function BrowseView({
  parts,
  query,
  current,
  preview,
  data,
  ui,
  u,
  p,
  history,
  notFound,
  fallback,
  initial,
}: ViewData & {
  ui: BrowseUI;
  u: Awaited<ReturnType<typeof viewer>>;
  p: Profile;
  history: string[];
  notFound: () => never;
  fallback?: React.ReactNode;
  initial?: import("@/lib/feed").FeedCard[];
}) {
  const { Link, Form, Slides, Player, VideoFeed, More } = ui;
  const [page = "", id] = parts,
    path = "/" + parts.join("/");
  const { q = "", sort = "", creator = "", since = "" } = query;
  function pager() {
    const url = (n: number) =>
      path + "?" + new URLSearchParams({ ...query, page: String(n) });
    return (
      (current > 1 || data.more) && (
        <nav className="row mt-6" aria-label="Results pages">
          {current > 1 && (
            <Link className="btn" href={url(current - 1)}>
              Previous
            </Link>
          )}
          {data.more && (
            <Link className="btn" href={url(current + 1)}>
              Next
            </Link>
          )}
        </nav>
      )
    );
  }
  const { categories, channels, videos, config } = data;
  function feed() {
    if (!data.feed) return null;
    if (!VideoFeed)
      return (
        <>
          {grid(data.feed.videos)}
          {More && data.feed.next && <More cursor={data.feed.next} />}
        </>
      );
    return (
      <VideoFeed
        key={path + ":" + data.feed.next}
        initial={initial!}
        cursor={data.feed.next}
        saved={u ? p.saved : undefined}
        display={p.display}
      />
    );
  }
  const channel = (v: Video) => channels.find((c) => c.id === v.channel)!;
  const category = (v: Video) =>
    categories.find((c) => c.slug === v.category)?.name;
  function toggle(
    op: "saved" | "likes" | "follows" | "dismissed",
    target: string,
    compact = false,
  ) {
    const active = p[op].includes(target),
      Icon =
        op === "likes"
          ? HeartIcon
          : op === "dismissed"
            ? XIcon
            : BookmarkSimpleIcon;
    const label = {
      saved: active ? "Saved" : "Save",
      likes: active ? "Liked" : "Like",
      follows: active ? "Following" : "Follow",
      dismissed: "Dismiss",
    }[op];
    const content = (
      <>
        {op !== "follows" && (
          <Icon size={20} weight={active ? "fill" : "regular"} />
        )}
        {!compact && label}
      </>
    );
    const cls = compact ? "icon" : "btn " + (active ? "selected" : "");
    return u ? (
      <Form op={op} id={target}>
        <input type="hidden" name="desired" value={active ? "0" : "1"} />
        <button
          title={label}
          aria-label={label}
          aria-pressed={active}
          className={cls}
        >
          {content}
        </button>
      </Form>
    ) : (
      <Link href="/login" title={label} aria-label={label} className={cls}>
        {content}
      </Link>
    );
  }
  function grid(list: Video[], reasons?: Map<string, string>) {
    // A page can have a continuation even if every candidate was archived.
    // Give the guest script a template when there is no visible card to clone.
    if (!list.length && !VideoFeed && data.feed?.next) {
      return (
        <div className="gridVideos">
          <template id="empty-card">
            <article>
              <a className="thumb">
                <img alt="" loading="lazy" />
                <span />
              </a>
              <div className="cardInfo">
                <a />
                <div className="min-w-0">
                  <a className="title" />
                  <a className="by" />
                  <small />
                </div>
                {toggle("saved", "", true)}
              </div>
            </article>
          </template>
        </div>
      );
    }
    return list.length ? (
      <>
        <div className={"gridVideos " + p.display}>
          {list.slice(0, 12).map((v) => {
            const c = channel(v),
              url = "/watch/" + v.id;
            return (
              <article key={v.id}>
                <Link href={url} className="thumb" aria-label={v.title}>
                  <img alt="" loading="lazy" src={v.thumbnail} />
                  <span>{duration(v.seconds)}</span>
                </Link>
                <div className="cardInfo">
                  <Link href={"/creator/" + c.id} aria-label={c.name}>
                    {avatar(c)}
                  </Link>
                  <div className="min-w-0">
                    <Link className="title" href={url}>
                      {v.title}
                    </Link>
                    <Link className="by" href={"/creator/" + c.id}>
                      {c.name}
                    </Link>
                    <small>
                      {category(v)} <b>·</b> {date(v.published)}
                    </small>
                  </div>
                  {toggle("saved", v.id, true)}
                </div>
                {reasons && (
                  <div className="reason">
                    {reasons.get(v.id)}
                    {u && toggle("dismissed", v.id, true)}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </>
    ) : (
      <div className="empty">
        No videos here yet. <Link href="/explore">Explore the collection</Link>
      </div>
    );
  }
  function rec(v?: Video) {
    const list = recommend(
      videos,
      { ...p, personal: !!u && p.personal },
      history,
      config,
      v,
    );
    return grid(
      list.map((r) => r.v),
      new Map(list.map((r) => [r.v.id, r.reason])),
    );
  }
  function filters() {
    return (
      <form className="row filters" action="/search">
        <input
          name="q"
          placeholder="Search"
          aria-label="Search"
          defaultValue={q}
        />
        <Select
          aria-label="Category"
          name="category"
          defaultValue={query.category}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Creator" name="creator" defaultValue={creator}>
          <option value="">All creators</option>
          {channels.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Link href="/creators">Find a creator</Link>
        <label>
          Since <input type="date" name="since" defaultValue={since} />
        </label>
        <Select name="sort" aria-label="Sort by" defaultValue={sort}>
          <option value="">Relevance on page</option>
          <option value="new">Newest</option>
          <option value="added">Recently added</option>
        </Select>
        <button className="btn primary">Apply</button>
      </form>
    );
  }
  function body() {
    if (config.maintenance) return <h1>Back soon for more discoveries.</h1>;
    if (!page) {
      const picks = data.picks || [];
      return (
        <>
          {config.hero && picks.length > 0 && (
            <Slides>
              {picks.map((v, i) => (
                <div
                  key={v.id}
                  className="slide"
                  style={{
                    backgroundImage:
                      'url("' +
                      (preview && !i ? "/peak.jpg" : v.thumbnail) +
                      '")',
                  }}
                >
                  <div className="feature">
                    <strong>
                      <SparkleIcon weight="fill" size={18} /> Editor’s pick
                    </strong>
                    <h1>
                      {preview && !i ? "Our Planet: One Planet" : v.title}
                    </h1>
                    <div className="meta">
                      {avatar(channel(v))}
                      <Link href={"/creator/" + v.channel}>
                        {channel(v).name}
                      </Link>
                      <b>·</b>
                      {category(v)}
                      <b>·</b>
                      <ClockIcon size={17} />
                      {duration(v.seconds)}
                    </div>
                    <div className="row">
                      <Link className="btn primary" href={"/watch/" + v.id}>
                        <PlayIcon size={18} weight="fill" />
                        Watch now
                      </Link>
                      {toggle("saved", v.id, true)}
                    </div>
                  </div>
                </div>
              ))}
            </Slides>
          )}
          {u && p.personal && (
            <>
              <h2>For you</h2>
              {rec()}
            </>
          )}
          {config.latest && (
            <>
              <div className="sectionTitle">
                <h2>Recently added</h2>
                <Link href="/explore">
                  View all <CaretRightIcon weight="bold" />
                </Link>
              </div>
              {feed()}
            </>
          )}
          <div className="sectionTitle">
            <h2>Discover creators</h2>
            <Link href="/creators">
              View all <CaretRightIcon />
            </Link>
          </div>
          {creatorList(channels.slice(0, 6))}
        </>
      );
    }
    if (page === "creators" || (page === "following" && u))
      return (
        <>
          <h1>{page === "creators" ? "Creators" : "Following"}</h1>
          {page === "creators" && (
            <form className="row filters" action="/creators">
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Find a creator"
                aria-label="Find a creator"
              />
              <button className="btn">Search</button>
            </form>
          )}
          {creatorList(channels)}
          {pager()}
        </>
      );
    if (page === "creator") {
      const c = channels.find((c) => c.id === id);
      if (!c) return notFound();

      return (
        <>
          <div className="row creator">
            {avatar(c)}
            <h1>{c.name}</h1>
            {toggle("follows", id)}
            <a href={c.url}>YouTube ↗</a>
          </div>
          {c.description && (
            <details>
              <summary>Channel description</summary>
              <p>{links(c.description)}</p>
            </details>
          )}
          <h2>Videos</h2>
          <Link
            className="btn mb-6"
            href={"/search?creator=" + encodeURIComponent(id)}
          >
            Filter videos
          </Link>
          {feed()}
        </>
      );
    }
    if (page === "watch") {
      const v = videos.find((v) => v.id === id);
      if (!v) return notFound();
      const c = channel(v);
      return (
        <>
          <div className="watch">
            <Player id={id} track={!!u} />
            <h1>{v.title}</h1>
            <div className="row">
              <Link className="row font-semibold" href={"/creator/" + c.id}>
                {avatar(c)}
                {c.name}
              </Link>
              {toggle("follows", c.id)}
              {toggle("likes", id)}
              {toggle("saved", id)}
              <a className="row" href={"https://www.youtube.com/watch?v=" + id}>
                YouTube <ArrowUpRightIcon />
              </a>
            </div>
            <small>
              {category(v)} · {date(v.published)}
            </small>
            {v.description && (
              <details>
                <summary>Original description</summary>
                <p>{links(v.description)}</p>
              </details>
            )}
            <details>
              <summary>
                <FlagIcon className="inline" /> Report video
              </summary>
              <Form op="report" id={id} className="stack">
                <input
                  name="reason"
                  placeholder="Reason"
                  required
                  minLength={5}
                  maxLength={128}
                />
                <textarea name="description" placeholder="Details" />
                <button className="btn">Send report</button>
              </Form>
            </details>
          </div>
          <h2>More to discover</h2>
          {u ? rec(v) : <div data-recommendations>{rec(v)}</div>}
        </>
      );
    }
    if (["category", "explore", "search"].includes(page)) {
      if (page === "category" && !categories.some((c) => c.slug === id))
        return notFound();
      const cat = page === "category" ? id : query.category;
      if (data.feed)
        return (
          <>
            <h1>
              {page === "category"
                ? categories.find((c) => c.slug === cat)?.name
                : "Explore"}
            </h1>
            <Link
              className="btn mb-6"
              href={cat ? "/search?category=" + cat : "/search"}
            >
              <SlidersHorizontalIcon />
              Filters
            </Link>
            {feed()}
          </>
        );
      return (
        <>
          <h1>
            {page === "category"
              ? categories.find((c) => c.slug === cat)?.name
              : q
                ? "Results for “" + q + "”"
                : "Explore"}
          </h1>
          {page === "category" ? (
            <Link className="btn mb-6" href={"/search?category=" + id}>
              <SlidersHorizontalIcon />
              Filters
            </Link>
          ) : (
            filters()
          )}
          {grid(videos)}
          {pager()}
        </>
      );
    }
    if (u && ["saved", "liked", "history"].includes(page)) {
      return (
        <>
          <h1 className="capitalize">{page}</h1>
          {grid(videos)}
          {pager()}
        </>
      );
    }
    return fallback;
  }
  function creatorList(cs: Channel[]) {
    return (
      <div className="gridVideos">
        {cs.length
          ? cs.map((c) => (
              <Link className="person" key={c.id} href={"/creator/" + c.id}>
                {avatar(c)}
                {c.name}
                <CaretRightIcon className="ml-auto" />
              </Link>
            ))
          : "No creators here yet."}
      </div>
    );
  }
  return (
    <Shell
      {...{ path, categories, u, q, preview, ui }}
      theme={u ? p.theme : undefined}
    >
      {body()}
    </Shell>
  );
}
