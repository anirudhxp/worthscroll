import { Query } from "node-appwrite";
import { pageNumber, pageSize } from "@/lib/listings";
import { Select } from "../select";
import { Description } from "../description";
import Image from "next/image";
import Link from "@/app/link";
import { notFound } from "next/navigation";
import {
  countRows,
  config,
  rows,
  users,
  viewer,
  profile,
  type Tag,
  type Ticket,
} from "@/lib/db";
import { duration, type Video, type Category, type Channel } from "@/lib/model";
import { PlaylistImport, BulkSelection } from "./playlist-import";
import { uploads } from "@/lib/youtube";
import { Form, Player } from "../controls";
import { CategorySymbols } from "../category-icons";
import { IconPicker } from "./icon-picker";
import {
  sections,
  href,
  Badge,
  Workspace,
  Overview,
  type Activity,
  type Section,
} from "./workspace";
import {
  CaretDownIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  YoutubeLogoIcon,
  ArrowUpRightIcon,
} from "@phosphor-icons/react/ssr";
import "./studio.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "WorthScroll Studio",
  robots: { index: false },
};

type Stamp = { $updatedAt: string; reviewed: boolean };
const settingsLabels: Record<string, string> = {
  latest: "Recently added",
  maintenance: "Maintenance mode",
  sync: "Scheduled metadata refresh",
  follow: "Followed creators",
  liked: "Liked videos",
  interest: "Category interests",
  tag: "Shared tags",
  recent: "Recent viewing",
  featured: "Featured videos",
  discovery: "New categories",
};
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const u = await viewer();
  if (!u?.isAdmin) notFound();
  const query = Object.fromEntries(
    Object.entries(await searchParams).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  if (query.tab && !Object.hasOwn(sections, query.tab)) notFound();
  const tab = (query.tab || "overview") as Section;
  const overview = tab === "overview";
  const filters =
    tab === "videos"
      ? ["pending", "approved", "rejected", "archived", "unavailable"]
      : tab === "channels"
        ? ["pending", "approved", "rejected", "archived"]
        : ["categories", "tags"].includes(tab)
          ? ["active", "archived"]
          : ["pending", "accepted", "rejected", "resolved"];
  const filter = filters.includes(query.filter) ? query.filter : "";

  const current = pageNumber(query.page);
  const unavailable = (v: Video) => !v.available || !v.embeddable;
  const missing = Query.or([
    Query.equal("available", false),
    Query.equal("embeddable", false),
  ]);
  const pending = [Query.equal("status", "pending")];
  const approved = [Query.equal("status", "approved")];
  const q = query.q?.trim().slice(0, 120);
  const recent = ["$updatedAt", "$id"];
  async function records<T>(
    table: Section,
    fields: string[],
    searchFields: string[],
  ) {
    const order = [Query.orderDesc("$updatedAt"), Query.orderDesc("$id")];
    if (overview)
      return rows<T>(table, 8, [
        ...order,
        Query.select([...recent, ...fields]),
      ]);
    if (tab !== table) return [];
    const queries: string[] = [];
    const vocabulary = table === "categories" || table === "tags";
    const key = vocabulary
      ? "slug"
      : table === "videos" || table === "channels"
        ? "id"
        : "$id";
    const target = query.edit || (table === "channels" ? query.uploads : "");
    if (target) queries.push(Query.equal(key, target));
    if (filter)
      queries.push(
        vocabulary
          ? Query.equal("active", filter === "active")
          : filter === "unavailable"
            ? missing
            : Query.equal("status", filter),
      );
    if (q) {
      const conditions = searchFields.map((field) => Query.contains(field, q));
      queries.push(
        conditions.length === 1 ? conditions[0] : Query.or(conditions),
      );
    }
    return rows<T>(table, pageSize + 1, [
      ...queries,
      ...order,
      Query.offset((current - 1) * pageSize),
    ]);
  }
  const [
    videoRows,
    channelRows,
    categoryRows,
    tagRows,
    subs,
    reports,
    settings,
    p,
    submitted,
    reported,
    summary,
  ] = await Promise.all([
    records<Video & Stamp>(
      "videos",
      ["id", "title", "status"],
      ["title", "id"],
    ),
    records<Channel & Stamp>(
      "channels",
      ["id", "name", "status"],
      ["name", "id"],
    ),
    ["tags", "videos"].includes(tab)
      ? rows<Category & Stamp>("categories", 100, [
          Query.orderAsc("position"),
          Query.select(["name", "slug", "position", "active"]),
        ])
      : records<Category & Stamp>(
          "categories",
          ["name", "slug", "active"],
          ["name", "slug"],
        ),
    tab === "videos"
      ? rows<Tag & Stamp>("tags", 300, [
          Query.equal("active", true),
          Query.orderAsc("slug"),
          Query.select(["name", "category", "active", "slug"]),
        ])
      : records<Tag & Stamp>(
          "tags",
          ["name", "slug", "active"],
          ["name", "slug"],
        ),
    records<Ticket>("submissions", ["reason", "status"], ["reason", "url"]),
    records<Ticket>("reports", ["reason", "status"], ["reason", "video"]),
    tab === "settings" ? config() : null,
    profile(u.id),
    countRows("submissions", pending),
    countRows("reports", pending),
    overview
      ? Promise.all([
          countRows("videos", approved),
          countRows("channels", approved),
          countRows("videos", [missing]),
          users().list({ queries: [Query.limit(1)] }),
        ])
      : null,
  ]);
  const videos = videoRows.slice(0, pageSize);
  const creatorIds = [...new Set(videos.map((v) => v.channel).filter(Boolean))];
  const channels =
    tab === "videos" && creatorIds.length
      ? await rows<Channel & Stamp>("channels", creatorIds.length, [
          Query.equal("id", creatorIds),
          Query.select(["id", "name"]),
        ])
      : channelRows.slice(0, pageSize);
  const cats =
    tab === "categories" ? categoryRows.slice(0, pageSize) : categoryRows;
  const tags = tab === "tags" ? tagRows.slice(0, pageSize) : tagRows;
  const counts = { submissions: submitted, reports: reported };
  const stats = summary
    ? {
        videos: summary[0],
        channels: summary[1],
        unavailable: summary[2],
        users: summary[3].total,
        ...counts,
      }
    : null;
  const more =
    {
      videos: videoRows,
      channels: channelRows,
      categories: categoryRows,
      tags: tagRows,
      submissions: subs,
      reports,
      overview: [],
      settings: [],
    }[tab].length > pageSize;
  const pageLink = (n: number) =>
    "/admin?" +
    new URLSearchParams({ tab, q: q || "", filter, page: String(n) });
  const activity: Activity[] = [];
  function collect(
    section: Section,
    list: (((Video | Channel | Category | Tag) & Stamp) | Ticket)[],
  ) {
    for (const item of list)
      activity.push({
        tab: section,
        id: "id" in item ? item.id : "slug" in item ? item.slug : item.$id,
        title:
          "title" in item
            ? item.title
            : "name" in item
              ? item.name
              : item.reason,
        status:
          "status" in item ? item.status : item.active ? "active" : "archived",
        when: item.$updatedAt,
      });
  }
  if (overview) {
    collect("videos", videos);
    collect("channels", channels);
    collect("categories", cats);
    collect("tags", tags);
    collect("submissions", subs);
    collect("reports", reports);
    activity.sort((a, b) => b.when.localeCompare(a.when));
  }

  const list = tab === "videos" ? videos : channels;
  const terms = tab === "categories" ? cats : tags;
  const tickets = (tab === "reports" ? reports : subs).slice(0, pageSize);
  const media = tab === "videos" || tab === "channels",
    vocabulary = tab === "tags" || tab === "categories";
  const total = media
    ? list.length
    : vocabulary
      ? terms.length
      : tickets.length;
  const expanded = (id: string) =>
    query.edit === id ? { open: true, id: "record" } : {};
  const category = (value = "") => (
    <Select aria-label="Category" name="category" defaultValue={value}>
      <option value="">Select category</option>
      {cats.map((c) => (
        <option key={c.slug} value={c.slug}>
          {c.name}
        </option>
      ))}
    </Select>
  );
  const status = (
    value: string,
    choices = ["pending", "approved", "rejected", "archived"],
  ) => (
    <Select name="status" aria-label="Decision" defaultValue={value}>
      {choices.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </Select>
  );
  const table = <input name="table" value={tab} type="hidden" />;
  const save = <button className="btn primary">Save changes</button>;
  function taxonomy(t?: Category | Tag) {
    return (
      <Form op="taxonomy" id={t?.slug} className="stack">
        {table}
        <label>
          Name
          <input
            name="name"
            required
            placeholder="Name"
            defaultValue={t?.name}
          />
        </label>
        {tab === "categories" ? (
          <>
            <label>
              Order
              <input
                name="position"
                type="number"
                defaultValue={(t as Category)?.position ?? cats.length}
              />
            </label>
            <textarea
              aria-label="Description"
              name="description"
              defaultValue={(t as Category)?.description}
              placeholder="Description"
            />
            <IconPicker initial={(t as Category)?.icon} />
          </>
        ) : (
          category((t as Tag)?.category)
        )}
        <label>
          <input
            type="checkbox"
            name="active"
            defaultChecked={t?.active ?? true}
          />
          Active
        </label>
        {save}
      </Form>
    );
  }
  function editor(item: (Video | Channel) & Stamp) {
    const video = "title" in item;
    return (
      <details key={item.id} {...expanded(item.id)}>
        <summary>
          {(video ? item.thumbnail : item.avatar) && (
            <Image
              className={video ? "studioCover" : "studioAvatar"}
              unoptimized
              src={video ? item.thumbnail : item.avatar}
              width={video ? 80 : 40}
              height={video ? 45 : 40}
              alt=""
            />
          )}
          <span className="recordName">
            {video ? item.title : item.name}
            <small>
              {video
                ? [
                    channels.find((c) => c.id === item.channel)?.name,
                    duration(item.seconds),
                    item.category,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : item.id}
            </small>
          </span>
          {item.featured && <small>Featured</small>}
          <Badge
            value={video && unavailable(item) ? "unavailable" : item.status}
          />
          <CaretDownIcon />
        </summary>
        <div className="editorGrid">
          <div className="previewPanel">
            {video ? (
              <>
                <Player id={item.id} track={false} />
                <p>
                  {channels.find((c) => c.id === item.channel)?.name} ·{" "}
                  {duration(item.seconds)} · {item.published.slice(0, 10)}
                </p>
                <a href={"https://www.youtube.com/watch?v=" + item.id}>
                  Check on YouTube
                </a>
              </>
            ) : (
              <Link href={"/admin?tab=channels&uploads=" + item.id}>
                Browse uploads
              </Link>
            )}
            {item.description && <Description text={item.description} />}
          </div>
          <Form op="moderate" id={item.id} className="stack">
            {table}
            {video && (
              <>
                {category(item.category)}
                <div className="row">
                  {item.tags
                    .filter((slug) => !tags.some((t) => t.slug === slug))
                    .map((slug) => (
                      <label key={slug}>
                        <input
                          type="checkbox"
                          name="tags"
                          value={slug}
                          defaultChecked
                        />
                        {slug}
                      </label>
                    ))}
                  {tags
                    .filter((t) => t.active)
                    .map((t) => (
                      <label key={t.slug}>
                        <input
                          type="checkbox"
                          name="tags"
                          value={t.slug}
                          defaultChecked={item.tags.includes(t.slug)}
                        />
                        {t.name} ({t.category})
                      </label>
                    ))}
                </div>
                <label>
                  <input
                    type="checkbox"
                    name="reviewed"
                    defaultChecked={item.reviewed}
                  />
                  I reviewed this individual video. It is human-created and is
                  not a Short.
                </label>
              </>
            )}
            <label>
              <input
                type="checkbox"
                name="featured"
                defaultChecked={item.featured}
              />
              Featured
            </label>
            {status(
              item.status,
              video
                ? ["pending", "approved", "rejected", "archived", "remove"]
                : undefined,
            )}
            {video && (
              <input
                name="confirm"
                placeholder="For removal only, type REMOVE"
              />
            )}
            {save}
          </Form>
        </div>
      </details>
    );
  }
  const playlist =
    tab === "channels" && channels.some((c) => c.id === query.uploads)
      ? await uploads(query.uploads, query.token)
      : null;

  return (
    <Workspace
      name={u.name || u.email}
      tab={tab}
      theme={p.theme}
      counts={counts}
    >
      {tab === "categories" && <CategorySymbols />}
      {stats && <Overview stats={stats} activity={activity.slice(0, 8)} />}
      {media && (
        <section className="studioBox importBox" id="import">
          <h2>
            <YoutubeLogoIcon weight="fill" size={23} />
            Import from YouTube
          </h2>
          <Form op="import" className="row">
            <input
              name="url"
              required
              type="url"
              aria-label="YouTube URL"
              placeholder={
                tab === "videos"
                  ? "Paste a YouTube video URL"
                  : "Paste a channel URL or YouTube handle link"
              }
            />
            <button className="btn primary">
              <PlusIcon />
              Import draft
            </button>
          </Form>
          <small>
            Single imports start as private drafts. Approve the creator before
            publishing a video.
          </small>
        </section>
      )}
      {tab === "videos" && (
        <PlaylistImport
          categories={cats
            .filter((c) => c.active)
            .map(({ name, slug }) => ({ name, slug }))}
        />
      )}
      {playlist && (
        <section className="studioBox">
          <h2>Channel uploads</h2>
          {playlist.items.map((i) => (
            <Form op="import" className="wsLine" key={i.id}>
              <input
                name="url"
                type="hidden"
                value={"https://youtu.be/" + i.contentDetails.videoId}
              />
              <div>{i.snippet.title}</div>
              <button className="btn">Import draft</button>
            </Form>
          ))}
          {playlist.nextPageToken && (
            <Link
              className="btn"
              href={
                href("channels") +
                "&uploads=" +
                query.uploads +
                "&token=" +
                encodeURIComponent(playlist.nextPageToken)
              }
            >
              Next uploads
            </Link>
          )}
        </section>
      )}
      {vocabulary && (
        <details className="studioBox" id="new" open={query.new === "1"}>
          <summary>
            <PlusIcon size={20} />
            Add {tab === "categories" ? "category" : "tag"}
            <CaretDownIcon />
          </summary>
          {taxonomy()}
        </details>
      )}
      {tab === "videos" && list.length > 0 && (
        <details className="studioBox">
          <summary>
            Bulk moderation · select videos on this page
            <CaretDownIcon />
          </summary>
          <Form op="moderate" className="stack">
            {table}
            <small>
              Approval requires reviewed videos, approved creators and active
              categories. Existing tags and Featured choices stay intact.
            </small>
            <input type="hidden" name="bulk" value="1" />
            <BulkSelection
              key={videos.map((v) => v.id).join(",")}
              items={videos.map(({ id, title }) => ({ id, title }))}
            />
            {status("pending")}
            {save}
          </Form>
        </details>
      )}
      {!overview && !settings && (
        <section id="records" className="studioBox records">
          <form
            className="studioFilter"
            action="/admin"
            key={tab + filter + query.q}
          >
            <input type="hidden" name="tab" value={tab} />
            <label>
              <MagnifyingGlassIcon size={18} />
              <input
                type="search"
                aria-label="Search records"
                name="q"
                defaultValue={query.q}
                placeholder={"Search " + sections[tab][0].toLowerCase()}
              />
            </label>
            <Select
              aria-label="Filter by status"
              name="filter"
              defaultValue={filter}
            >
              <option value="">All statuses</option>
              {filters.map((x) => (
                <option key={x} value={x}>
                  {x[0].toUpperCase() + x.slice(1)}
                </option>
              ))}
            </Select>
            <button className="btn">Apply</button>
            {(query.q || filter || query.edit || query.uploads) && (
              <Link href={href(tab)}>Clear</Link>
            )}
            <small>
              {total} {total === 1 ? "result" : "results"} on this page
            </small>
          </form>
          {!total && (
            <div className="wsEmpty">
              {query.q || filter
                ? "No matching records."
                : "No " + sections[tab][0].toLowerCase() + " yet."}
            </div>
          )}
          {media && list.map(editor)}
          {vocabulary &&
            terms.map((t) => (
              <details key={t.slug} {...expanded(t.slug)}>
                <summary>
                  <span className="recordName">
                    {t.name}
                    <small>
                      {"position" in t ? "Order " + t.position : t.category} ·{" "}
                      {t.slug}
                    </small>
                  </span>
                  <Badge value={t.active ? "active" : "archived"} />
                  <CaretDownIcon />
                </summary>
                {taxonomy(t)}
              </details>
            ))}
          {(tab === "reports" || tab === "submissions") &&
            tickets.map((t) => (
              <details key={t.$id} {...expanded(t.$id)}>
                <summary>
                  <span className="recordName">
                    {t.reason}
                    <small>{t.url || t.video}</small>
                  </span>
                  <Badge value={t.status} />
                  <CaretDownIcon />
                </summary>
                <div className="ticketBody">
                  <p>
                    {t.category} {t.description}
                  </p>
                  <a
                    href={t.url || "https://www.youtube.com/watch?v=" + t.video}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Review on YouTube ↗
                  </a>
                  {t.url && (
                    <Form op="import">
                      <input name="url" type="hidden" value={t.url} />
                      <button className="btn">Import draft</button>
                    </Form>
                  )}
                  <Form op="resolve" id={t.$id} className="stack">
                    {table}
                    {status(t.status, [
                      "pending",
                      "accepted",
                      "rejected",
                      "resolved",
                    ])}
                    <label>
                      Moderator notes
                      <textarea name="notes" defaultValue={t.notes} />
                    </label>
                    {save}
                  </Form>
                </div>
              </details>
            ))}
          {(more || current > 1) && (
            <nav className="row" aria-label="Studio pages">
              {current > 1 && (
                <Link className="btn" href={pageLink(current - 1)}>
                  Previous
                </Link>
              )}
              {more && (
                <Link className="btn" href={pageLink(current + 1)}>
                  Next
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
      {settings && (
        <>
          <Form op="settings" className="studioSettings">
            <section className="studioBox">
              <h2>Site controls</h2>
              <div className="switches">
                {Object.entries(settings).map(
                  ([k, v]) =>
                    typeof v === "boolean" &&
                    settingsLabels[k] && (
                      <label key={k}>
                        <input type="checkbox" name={k} defaultChecked={v} />
                        {settingsLabels[k]}
                      </label>
                    ),
                )}
              </div>
            </section>
            <section className="studioBox">
              <h2>Recommendation weights</h2>
              <small>
                Set a weight from 0 to 100. Zero turns off that signal.
              </small>
              <div className="weights">
                {Object.entries(settings).map(
                  ([k, v]) =>
                    typeof v === "number" && (
                      <label key={k}>
                        {settingsLabels[k]}
                        <input
                          type="number"
                          required
                          min={0}
                          max={100}
                          name={k}
                          defaultValue={v}
                        />
                      </label>
                    ),
                )}
              </div>
            </section>
            <section className="studioBox bannerSettings">
              <h2>Homepage banner</h2>
              <label>
                <input
                  type="checkbox"
                  name="bannerEnabled"
                  defaultChecked={settings.banner.enabled}
                />
                Show on homepage
              </label>
              <div className="stack">
                <label>
                  Message
                  <input
                    name="bannerMessage"
                    maxLength={160}
                    defaultValue={settings.banner.message}
                  />
                </label>
                <label>
                  Button text
                  <input
                    name="bannerLabel"
                    maxLength={32}
                    defaultValue={settings.banner.label}
                  />
                </label>
                <label>
                  Button link
                  <input
                    name="bannerHref"
                    maxLength={512}
                    placeholder="/submit or https://…"
                    defaultValue={settings.banner.href}
                  />
                </label>
              </div>
              <small>
                Visitors can dismiss the banner until the next day. Use a site
                path like /submit or an HTTPS link.
              </small>
            </section>
            {save}
          </Form>
          <div className="row syncRow">
            <Form op="refresh">
              <button className="btn">Refresh due metadata</button>
            </Form>
            <a
              className="row"
              href="https://console.cloud.google.com/apis/dashboard"
            >
              API usage in Google Cloud <ArrowUpRightIcon />
            </a>
          </div>
        </>
      )}
    </Workspace>
  );
}
