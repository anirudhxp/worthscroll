"use client";
/* eslint-disable @next/next/no-img-element */
import { useState, useRef, useEffect, useCallback } from "react";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import type { FeedCard } from "@/lib/feed";
import { duration } from "@/lib/model";
import { avatar, date } from "./card-meta";
import { Form } from "./controls";
import { CardSkeletons } from "./skeletons";
import Link from "./link";

export function VideoFeed({
  initial,
  cursor,
  saved,
  display,
}: {
  initial: FeedCard[];
  cursor: string;
  saved?: string[];
  display: string;
}) {
  const [extra, append] = useState<FeedCard[]>([]);
  const [next, setNext] = useState(cursor);
  const [status, setStatus] = useState<
    "idle" | "loading" | "retry" | "expired"
  >("idle");
  const more = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const load = useCallback(async () => {
    if (pending.current || !next) return;
    pending.current = true;
    setStatus("loading");
    try {
      const response = await fetch(
        "/api/feed?cursor=" + encodeURIComponent(next),
        { credentials: "omit" },
      );
      if (response.status === 410 || response.status === 400) {
        setStatus("expired");
        return;
      }
      if (!response.ok) throw Error();
      const result: { items: FeedCard[]; next: string } = await response.json();
      append((old) => [...old, ...result.items]);
      setNext(result.next);
      setStatus("idle");
    } catch {
      setStatus("retry");
    } finally {
      pending.current = false;
    }
  }, [next]);
  useEffect(() => {
    const target = more.current;
    if (!target || status !== "idle" || !("IntersectionObserver" in window))
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void load();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [load, status]);

  const items = Array.from(
    new Map([...initial, ...extra].map((v) => [v.id, v])).values(),
  );
  if (!items.length && !next)
    return (
      <div className="empty">
        No videos here yet. <Link href="/explore">Explore the collection</Link>
      </div>
    );
  return (
    <>
      <div className={"gridVideos " + display}>
        {items.map((v) => {
          const c = v.creator,
            url = "/watch/" + v.id,
            active = saved?.includes(v.id);
          const label = active ? "Saved" : "Save";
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
                    {v.category} <b>·</b> {date(v.published)}
                  </small>
                </div>
                {saved ? (
                  <Form op="saved" id={v.id}>
                    <input
                      type="hidden"
                      name="desired"
                      value={active ? "0" : "1"}
                    />
                    <button
                      title={label}
                      aria-label={label}
                      aria-pressed={active}
                      className="icon"
                    >
                      <BookmarkSimpleIcon
                        size={20}
                        weight={active ? "fill" : "regular"}
                      />
                    </button>
                  </Form>
                ) : (
                  <Link
                    href="/login"
                    title="Save"
                    aria-label="Save"
                    className="icon"
                  >
                    <BookmarkSimpleIcon size={20} />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
        {status === "loading" && <CardSkeletons />}
      </div>
      {next && (
        <button
          className="btn more"
          ref={more}
          disabled={status === "loading"}
          onClick={() =>
            status === "expired" ? location.reload() : void load()
          }
        >
          {status === "loading"
            ? "Loading…"
            : status === "retry"
              ? "Retry loading"
              : status === "expired"
                ? "Refresh feed"
                : "Load more"}
        </button>
      )}
    </>
  );
}
