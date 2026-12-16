import Link from "next/link";
import { config, rows, users, type Tag, type Ticket } from "@/lib/db";
import type { Video, Category, Channel } from "@/lib/model";
import { uploads } from "@/lib/youtube";
import { Form, Player } from "./controls";
import { icons } from "./shell";
type Stamp = { $updatedAt: string; reviewed: boolean };
const tabs = [
  "overview",
  "videos",
  "channels",
  "categories",
  "tags",
  "submissions",
  "reports",
  "settings",
];
export async function Admin({ query }: { query: Record<string, string> }) {
  const tab = query.tab || "overview";
  const [videos, channels, cats, tags, subs, reports, settings] =
    await Promise.all([
      rows<Video & Stamp>("videos"),
      rows<Channel & Stamp>("channels"),
      rows<Category & Stamp>("categories"),
      rows<Tag & Stamp>("tags"),
      rows<Ticket>("submissions"),
      rows<Ticket>("reports"),
      config(),
    ]);
  const category = (value = "") => (
    <select aria-label="Category" name="category" defaultValue={value}>
      <option value="">Select category</option>
      {cats.map((c) => (
        <option key={c.slug} value={c.slug}>
          {c.name}
        </option>
      ))}
    </select>
  );
  const status = (
    value: string,
    choices = ["pending", "approved", "rejected", "archived"],
  ) => (
    <select name="status" aria-label="Decision" defaultValue={value}>
      {choices.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
  const table = <input name="table" value={tab} type="hidden" />;
  const save = <button className="btn">Save</button>;
  function taxonomy(t?: Category | Tag) {
    return (
      <Form op="taxonomy" id={t?.slug} className="stack">
        {table}
        <input name="name" required placeholder="Name" defaultValue={t?.name} />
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
              name="description"
              defaultValue={(t as Category)?.description}
              placeholder="Description"
            />
            <select name="icon" defaultValue={(t as Category)?.icon}>
              {Object.keys(icons).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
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
      <details key={item.id}>
        <summary>
          {video ? item.title : item.name} · {item.status}
          {video && (!item.available || !item.embeddable)
            ? " · unavailable"
            : ""}
        </summary>
        {video ? (
          <>
            <Player id={item.id} track={false} />
            <p>
              {channels.find((c) => c.id === item.channel)?.name} ·{" "}
              {item.seconds}s · {item.published}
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
        <Form op="moderate" id={item.id} className="stack">
          {table}
          <textarea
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
                I reviewed this individual video. It is human-created and is not
                a Short.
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
            <input name="confirm" placeholder="For removal only, type REMOVE" />
          )}
          {save}
        </Form>
      </details>
    );
  }
  const playlist =
    tab === "channels" && channels.some((c) => c.id === query.uploads)
      ? await uploads(query.uploads, query.token)
      : null;
  const stats =
    tab === "overview"
      ? {
          "Approved videos": videos.filter((v) => v.status === "approved")
            .length,
          "Approved creators": channels.filter((c) => c.status === "approved")
            .length,
          "Registered users": (await users().list()).total,
          "Pending submissions": subs.filter((t) => t.status === "pending")
            .length,
          "Pending reports": reports.filter((t) => t.status === "pending")
            .length,
          "Unavailable videos": videos.filter(
            (v) => !v.available || !v.embeddable,
          ).length,
        }
      : null;
  return (
    <section className="prose">
      <h1>Administration</h1>
      <div className="row">
        {tabs.map((t) => (
          <Link
            className={"btn capitalize " + (tab === t ? "selected" : "")}
            href={"/admin?tab=" + t}
            key={t}
          >
            {t}
          </Link>
        ))}
      </div>
      {stats && (
        <>
          <h2>Overview</h2>
          {Object.entries(stats).map(([k, v]) => (
            <p key={k}>
              {k} · {v}
            </p>
          ))}
          <h2>Recently updated</h2>
          {[...videos, ...channels, ...subs, ...reports, ...cats, ...tags]
            .sort((a, b) => b.$updatedAt.localeCompare(a.$updatedAt))
            .slice(0, 10)
            .map((r, i) => (
              <p key={i}>
                {r.$updatedAt.slice(0, 16)} ·{" "}
                {"title" in r ? r.title : "name" in r ? r.name : r.reason} ·{" "}
                {"status" in r ? r.status : r.active ? "active" : "archived"}
              </p>
            ))}
        </>
      )}
      {["videos", "channels"].includes(tab) && (
        <>
          <Form op="import" className="row my-6">
            <input type="url" name="url" required placeholder="YouTube URL" />
            <button className="btn primary">Import draft</button>
          </Form>
          {playlist && (
            <>
              {playlist.items.map((i) => (
                <Form op="import" className="row my-3" key={i.id}>
                  <input
                    name="url"
                    type="hidden"
                    value={"https://youtu.be/" + i.contentDetails.videoId}
                  />
                  {i.snippet.title}
                  <button className="btn">Import</button>
                </Form>
              ))}
              {playlist.nextPageToken && (
                <Link
                  href={
                    "/admin?tab=channels&uploads=" +
                    query.uploads +
                    "&token=" +
                    encodeURIComponent(playlist.nextPageToken)
                  }
                >
                  Next uploads
                </Link>
              )}
            </>
          )}
          {tab === "videos" && (
            <details>
              <summary>Bulk moderation</summary>
              <Form op="moderate" className="stack">
                {table}
                <input type="hidden" name="bulk" value="1" />
                {videos.map((v) => (
                  <label key={v.id}>
                    <input type="checkbox" name="id" value={v.id} />
                    {v.title}
                  </label>
                ))}
                {status("pending")}
                {save}
              </Form>
            </details>
          )}
          {(tab === "videos" ? videos : channels).map(editor)}
        </>
      )}
      {["categories", "tags"].includes(tab) && (
        <>
          <h2>Create</h2>
          {taxonomy()}
          {(tab === "tags" ? tags : cats).map((t) => (
            <details key={t.slug}>
              <summary>
                {t.name} · {t.active ? "active" : "archived"}
              </summary>
              {taxonomy(t)}
            </details>
          ))}
        </>
      )}
      {["submissions", "reports"].includes(tab) &&
        (tab === "reports" ? reports : subs).map((t) => (
          <details key={t.$id}>
            <summary>
              {t.status} · {t.reason}
            </summary>
            <p>
              {t.url || t.video} {t.category} {t.description}
            </p>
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
              <textarea
                name="notes"
                defaultValue={t.notes}
                placeholder="Moderator notes"
              />
              {save}
            </Form>
          </details>
        ))}
      {tab === "settings" && (
        <>
          <h2>Sections, sync and scoring</h2>
          <Form op="settings" className="stack">
            {Object.entries(settings).map(([k, v]) => (
              <label key={k} className="capitalize">
                {k}{" "}
                {typeof v === "boolean" ? (
                  <input type="checkbox" name={k} defaultChecked={v} />
                ) : (
                  <input
                    type="number"
                    min={0}
                    max={100}
                    name={k}
                    defaultValue={v}
                  />
                )}
              </label>
            ))}
            {save}
          </Form>
          <Form op="refresh">
            <button className="btn">Refresh due metadata</button>
          </Form>
          <a href="https://console.cloud.google.com/apis/dashboard">
            API usage in Google Cloud
          </a>
        </>
      )}
    </section>
  );
}
