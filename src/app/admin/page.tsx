import { Select } from "../select";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  config,
  rows,
  users,
  viewer,
  profile,
  type Tag,
  type Ticket,
} from "@/lib/db";
import { duration, type Video, type Category, type Channel } from "@/lib/model";
import { uploads } from "@/lib/youtube";
import { Form, Player } from "../controls";
import { icons } from "../shell";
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
  hero: "Featured carousel",
  latest: "Recently added",
  maintenance: "Maintenance mode",
  sync: "Scheduled metadata refresh",
  follow: "Followed creators",
  liked: "Liked videos",
  interest: "Category interests",
  tag: "Shared tags",
  recent: "Recent viewing",
  featured: "Editorial picks",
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
  const [videos, channels, cats, tags, subs, reports, settings, p] =
    await Promise.all([
      overview || tab === "videos" ? rows<Video & Stamp>("videos") : [],
      overview || tab === "videos" || tab === "channels"
        ? rows<Channel & Stamp>("channels")
        : [],
      overview || ["categories", "tags", "videos"].includes(tab)
        ? rows<Category & Stamp>("categories")
        : [],
      overview || ["videos", "tags"].includes(tab)
        ? rows<Tag & Stamp>("tags")
        : [],
      rows<Ticket>("submissions"),
      rows<Ticket>("reports"),
      tab === "settings" ? config() : null,
      profile(u.id),
    ]);
  cats.sort((a, b) => a.position - b.position);
  const counts = {
    submissions: subs.filter((t) => t.status === "pending").length,
    reports: reports.filter((t) => t.status === "pending").length,
  };
  const unavailable = (v: Video) => !v.available || !v.embeddable;
  const stats = overview
    ? {
        videos: videos.filter((v) => v.status === "approved").length,
        channels: channels.filter((c) => c.status === "approved").length,
        users: (await users().list()).total,
        unavailable: videos.filter(unavailable).length,
        ...counts,
      }
    : null;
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
  const filters =
    tab === "videos"
      ? ["pending", "approved", "rejected", "archived", "unavailable"]
      : tab === "channels"
        ? ["pending", "approved", "rejected", "archived"]
        : ["categories", "tags"].includes(tab)
          ? ["active", "archived"]
          : ["pending", "accepted", "rejected", "resolved"];
  const filter = filters.includes(query.filter) ? query.filter : "";
  function matches(text: string, state: string, missing = false) {
    return (
      (!filter || (filter === "unavailable" ? missing : state === filter)) &&
      text.toLowerCase().includes(query.q?.trim().toLowerCase() || "")
    );
  }
  const list =
    tab === "videos"
      ? videos.filter((v) =>
          matches(v.title + " " + v.id, v.status, unavailable(v)),
        )
      : channels.filter((c) => matches(c.name, c.status));
  const terms = (tab === "categories" ? cats : tags).filter((t) =>
    matches(t.name, t.active ? "active" : "archived"),
  );
  const tickets = (tab === "reports" ? reports : subs).filter((t) =>
    matches([t.reason, t.url, t.video].join(" "), t.status),
  );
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
            <Select
              aria-label="Icon"
              name="icon"
              defaultValue={(t as Category)?.icon}
            >
              {Object.keys(icons).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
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
            <p>{item.description}</p>
          </div>
          <Form op="moderate" id={item.id} className="stack">
            {table}
            <textarea
              aria-label="Editorial introduction"
              placeholder="Editorial introduction"
              name="editorial"
              defaultValue={item.editorial}
            />
            {video && (
              <>
                {category(item.category)}
                <div className="row">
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
          <small>Imports stay private until individually approved.</small>
        </section>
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
            Bulk moderation
            <CaretDownIcon />
          </summary>
          <Form op="moderate" className="stack">
            {table}
            <input type="hidden" name="bulk" value="1" />
            {list.map((v) => (
              <label key={v.id}>
                <input type="checkbox" name="id" value={v.id} />
                {"title" in v ? v.title : v.name}
              </label>
            ))}
            {status("pending")}
            {save}
          </Form>
        </details>
      )}
      {!overview && !settings && (
        <section className="studioBox records">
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
            {(query.q || filter) && <Link href={href(tab)}>Clear</Link>}
            <small>
              {total} {total === 1 ? "result" : "results"}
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
                    typeof v === "boolean" && (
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
