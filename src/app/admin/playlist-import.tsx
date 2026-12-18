"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlaylistIcon, ArrowUpRightIcon } from "@phosphor-icons/react";
import Link from "../link";
import { Select } from "../select";

type Lesson = { id: string; title: string };
type Result = {
  imported: number;
  created: number;
  existing: number;
  skipped: string[];
};
async function request<T>(
  op: string,
  fields: Record<string, string>,
  ids: string[] = [],
): Promise<T> {
  const body = new FormData();
  body.set("op", op);
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  if (op === "playlistSave") body.set("lessons", ids.join(","));
  else for (const id of ids) body.append("lesson", id);
  const response = await fetch("/api", { method: "POST", body });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Request failed.");
  return data;
}
export function PlaylistImport({
  categories,
}: {
  categories: { name: string; slug: string }[];
}) {
  const router = useRouter();
  const [url, setUrl] = useState(""),
    [list, setList] = useState<Lesson[]>([]),
    [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [verified, verify] = useState(false),
    [category, setCategory] = useState(""),
    [done, setDone] = useState(false);
  const [link, setLink] = useState("");
  function reset() {
    setList([]);
    setSelected([]);
    verify(false);
    setError("");
    setMessage("");
    setDone(false);
    setLink("");
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setMessage("");
      setError(
        (e instanceof Error ? e.message : "Request failed.") +
          " You can retry. Existing records are kept.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function preview() {
    reset();
    const lessons = new Map<string, Lesson>();
    const tokens = new Set<string>();
    let token = "",
      total = 0;
    do {
      if (tokens.has(token))
        throw Error("YouTube repeated a page. Check the playlist.");
      tokens.add(token);
      setMessage("Reading playlist · " + total + " entries checked");
      const page = await request<{ items: Lesson[]; next: string }>(
        "playlistPreview",
        { url, token },
      );
      total += page.items.length;
      for (const item of page.items)
        if (/^[\w-]{11}$/.test(item.id) && !lessons.has(item.id))
          lessons.set(item.id, item);
      token = page.next;
    } while (token);
    if (!lessons.size) throw Error("No lessons found.");
    setList([...lessons.values()]);
    setSelected([...lessons.keys()]);
    setMessage(
      lessons.size +
        " unique lessons · " +
        (total - lessons.size) +
        " duplicate or missing entries omitted",
    );
  }
  async function start() {
    let imported = 0,
      created = 0,
      existing = 0;
    const skipped: string[] = [];
    for (let i = 0; i < selected.length; i += 25) {
      setMessage(
        "Importing · " +
          i +
          " of " +
          selected.length +
          " checked. Keep this tab open.",
      );
      const batch = await request<Result>(
        "playlistImport",
        { category, reviewed: "yes" },
        selected.slice(i, i + 25),
      );
      imported += batch.imported;
      created += batch.created;
      existing += batch.existing;
      skipped.push(...batch.skipped);
    }
    setMessage(
      imported +
        " new drafts · " +
        created +
        " new creators · " +
        existing +
        " already in Studio · " +
        skipped.length +
        " unavailable or restricted",
    );
    setSelected(selected.filter((id) => !skipped.includes(id)));
    setDone(true);
    router.refresh();
  }
  return (
    <section className="studioBox course" id="playlist">
      <h2>
        <PlaylistIcon size={23} />
        Import a playlist
        <Link className="ml-auto text-sm" href="/playlists">
          View playlists
        </Link>
      </h2>
      <p>
        Review a course in lesson order. One confirmation imports your selection
        as reviewed drafts. Existing videos stay unchanged.
      </p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void run(preview);
        }}
      >
        <input
          required
          type="url"
          disabled={busy}
          aria-label="Playlist URL"
          placeholder="Paste a YouTube playlist URL"
          value={url}
          onChange={(e) => {
            reset();
            setUrl(e.target.value);
          }}
        />
        <button disabled={busy} className="btn">
          Preview playlist
        </button>
      </form>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {list.length > 0 && !done && (
        <>
          <div className="row">
            <strong>{selected.length} selected</strong>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                verify(false);
                setSelected(
                  selected.length === list.length ? [] : list.map((x) => x.id),
                );
              }}
            >
              {selected.length === list.length
                ? "Clear selection"
                : "Select all"}
            </button>
          </div>
          <ol>
            {list.map(({ id, title }, i) => (
              <li key={id}>
                <input
                  type="checkbox"
                  disabled={busy}
                  aria-label={"Include " + title}
                  checked={selected.includes(id)}
                  onChange={(e) => {
                    verify(false);
                    const ids = new Set(selected);
                    if (e.target.checked) ids.add(id);
                    else ids.delete(id);
                    setSelected(
                      list.map((l) => l.id).filter((x) => ids.has(x)),
                    );
                  }}
                />
                <a
                  href={"https://www.youtube.com/watch?v=" + id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {i + 1}. {title} <ArrowUpRightIcon size={14} />
                </a>
              </li>
            ))}
          </ol>
          <div className="row">
            <Select
              name="category"
              aria-label="Playlist category"
              value={category}
              disabled={busy}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Choose category</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </Select>
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={verified}
                onChange={(e) => verify(e.target.checked)}
              />
              I reviewed every selected video. Each is human-created and none
              are Shorts.
            </label>
            <button
              className="btn primary"
              disabled={busy || !verified || !category || !selected.length}
              onClick={() => void run(start)}
            >
              Import {selected.length} as drafts
            </button>
          </div>
        </>
      )}
      {done && (
        <>
          <div className="row">
            <Link
              className="btn"
              href="/admin?tab=channels&filter=pending#records"
            >
              Review creators
            </Link>
            <Link
              className="btn"
              href="/admin?tab=videos&filter=pending#records"
            >
              Review videos
            </Link>
          </div>
          {selected.length > 3000 && (
            <p>
              Public links support up to 3,000 lessons. Preview again and choose
              a smaller set to create a link.
            </p>
          )}
          {selected.length > 0 && selected.length <= 3000 && !link && (
            <form
              className="coursePublish"
              onSubmit={(e) => {
                e.preventDefault();
                const name = String(new FormData(e.currentTarget).get("name"));
                void run(async () => {
                  const result = await request<{ path: string }>(
                    "playlistSave",
                    { name, url },
                    selected,
                  );
                  setLink(result.path);
                });
              }}
            >
              <p>
                Optional · Create or replace this playlist’s public link. Its
                title appears in Playlists immediately. Only approved lessons
                appear, in the order above.
              </p>
              <div className="row">
                <input
                  name="name"
                  required
                  maxLength={100}
                  aria-label="Playlist title"
                  placeholder="Course title"
                />
                <button disabled={busy} className="btn">
                  Save public playlist
                </button>
              </div>
            </form>
          )}
          {link && (
            <p>
              <Link href={link}>Open playlist · {link}</Link>
            </p>
          )}
        </>
      )}
    </section>
  );
}
export function BulkSelection({
  items,
}: {
  items: { id: string; title: string }[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <div className="row">
        <button
          type="button"
          className="btn"
          onClick={() =>
            setSelected(
              selected.length === items.length ? [] : items.map((x) => x.id),
            )
          }
        >
          {selected.length === items.length
            ? "Clear selection"
            : "Select all on page"}
        </button>
        <small>{selected.length} selected</small>
      </div>
      {items.map((item) => (
        <label key={item.id}>
          <input
            type="checkbox"
            name="id"
            value={item.id}
            checked={selected.includes(item.id)}
            onChange={(e) =>
              setSelected(
                e.target.checked
                  ? [...selected, item.id]
                  : selected.filter((x) => x !== item.id),
              )
            }
          />
          {item.title}
        </label>
      ))}
    </>
  );
}
