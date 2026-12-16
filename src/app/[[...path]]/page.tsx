// Serve creator images directly from the YouTube CDN without an optimization proxy.
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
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
import {
  catalog,
  viewer,
  profile,
  rows,
  mine,
  get,
  key,
  preview,
  type History,
} from "@/lib/db";
import {
  defaults,
  recommend,
  duration,
  type Video,
  type Channel,
} from "@/lib/model";
import { Shell } from "../shell";
import { Form, Slides, Player } from "../controls";
import { Other } from "../other";
import { Admin } from "../admin";
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function avatar(c: Channel) {
  return c.avatar ? (
    <img className="avatar" alt="" src={c.avatar} />
  ) : (
    <span
      className="avatar"
      style={{
        background:
          (
            {
              Netflix: "#111",
              TED: "#ec3327",
              TEDx: "#ed392d",
              kurzgesagt: "#503ec5",
              melodysheep: "#25232e",
              TheWildlifeHomestead: "#577046",
              veritasium: "#197baf",
            } as Record<string, string>
          )[c.id] || "#87664a",
        color: c.id === "Netflix" ? "#ff2027" : "white",
      }}
    >
      {c.name[0]}
    </span>
  );
}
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
export default async function Page({ params, searchParams }: Props) {
  const parts = (await params).path || [],
    [page = "", id] = parts,
    path = "/" + parts.join("/");
  const query = Object.fromEntries(
    Object.entries(await searchParams).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const { q = "", sort = "", creator = "", since = "" } = query;
  const [u, data] = await Promise.all([viewer(), catalog()]);
  const { categories, channels, videos, config } = data;
  const [p, h] = u
    ? await Promise.all([
        profile(u.id),
        rows<History>("watch_history", mine(u.id)),
      ])
    : [defaults, []];
  const history = h
    .sort((a, b) => b.watched.localeCompare(a.watched))
    .map((x) => x.video);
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
  function grid(list: Video[], reasons?: Map<string, string>, paginate = true) {
    const n = paginate
      ? Math.max(1, Math.min(Number(query.page) || 1, 10000)) * 12
      : 12;
    return list.length ? (
      <>
        <div className={"gridVideos " + p.display}>
          {list.slice(0, n).map((v) => {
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
        {paginate && list.length > n && (
          <Link
            className="btn more"
            href={
              path +
              "?" +
              new URLSearchParams({ ...query, page: String(n / 12 + 1) })
            }
          >
            Load more
          </Link>
        )}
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
      false,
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
        <select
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
        </select>
        <select aria-label="Creator" name="creator" defaultValue={creator}>
          <option value="">All creators</option>
          {channels.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label>
          Since <input type="date" name="since" defaultValue={since} />
        </label>
        <select name="sort" aria-label="Sort by" defaultValue={sort}>
          <option value="">Relevance</option>
          <option value="new">Newest</option>
          <option value="added">Recently added</option>
        </select>
        <button className="btn primary">Apply</button>
      </form>
    );
  }
  async function body() {
    if (page === "admin") {
      if (!u?.isAdmin) notFound();
      return <Admin query={query} />;
    }
    if (config.maintenance) return <h1>Back soon for more discoveries.</h1>;
    if (!page) {
      const picks = videos.filter((v) => v.featured);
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
              {grid(videos.filter((v) => !config.hero || v !== picks[0]))}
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
          {creatorList(
            channels
              .filter((c) => page === "creators" || p.follows.includes(c.id))
              .sort((a, b) => Number(b.featured) - Number(a.featured)),
          )}
        </>
      );
    if (page === "creator") {
      const c = channels.find((c) => c.id === id);
      if (!c) notFound();
      const full = preview ? c : await get<Channel>("channels", key(id));
      return (
        <>
          <div className="row creator">
            {avatar(c)}
            <h1>{c.name}</h1>
            {toggle("follows", id)}
            <a href={c.url}>YouTube ↗</a>
          </div>
          {c.editorial && <p>Why we feature this creator · {c.editorial}</p>}
          {full?.description && (
            <details>
              <summary>Channel description</summary>
              <p>{links(full.description)}</p>
            </details>
          )}
          <h2>Videos</h2>
          {grid(videos.filter((v) => v.channel === id))}
        </>
      );
    }
    if (page === "watch") {
      const v = videos.find((v) => v.id === id);
      if (!v) notFound();
      const c = channel(v),
        full = preview ? v : await get<Video>("videos", key(id));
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
            <p>{v.editorial}</p>
            <small>
              {category(v)} · {date(v.published)}
            </small>
            {full?.description && (
              <details>
                <summary>Original description</summary>
                <p>{links(full.description)}</p>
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
          {rec(v)}
        </>
      );
    }
    if (["category", "explore", "search"].includes(page)) {
      const cat = page === "category" ? id : query.category,
        terms = q.toLowerCase().trim().split(/\s+/);
      const matches = videos.filter(
        (v) =>
          (!cat || v.category === cat) &&
          (!creator || creator === v.channel) &&
          (!since || v.published >= since),
      );
      const ranked = matches
        .map((v) => ({
          v,
          score: terms
            .map((t) =>
              [
                v.title,
                channel(v).name,
                v.tags.join(" "),
                v.editorial,
                v.category,
              ]
                .map((x) => x.toLowerCase().includes(t))
                .indexOf(true),
            )
            .map((i) => (i < 0 ? 0 : 5 - i)),
        }))
        .filter((x) => x.score.every(Boolean));
      if (sort === "new")
        ranked.sort((a, b) => b.v.published.localeCompare(a.v.published));
      else if (sort !== "added")
        ranked.sort(
          (a, b) =>
            b.score.reduce((x, y) => x + y) - a.score.reduce((x, y) => x + y),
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
          {grid(ranked.map((x) => x.v))}
        </>
      );
    }
    if (u && ["saved", "liked", "history"].includes(page)) {
      const ids =
        page === "saved" ? p.saved : page === "liked" ? p.likes : history;
      return (
        <>
          <h1 className="capitalize">{page}</h1>
          {grid(ids.flatMap((x) => videos.filter((v) => v.id === x)))}
        </>
      );
    }
    return <Other {...{ page, u, p, query, data }} />;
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
    <Shell {...{ path, categories, u, q }} theme={u ? p.theme : undefined}>
      {await body()}
    </Shell>
  );
}
