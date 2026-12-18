import Link from "@/app/link";
import type { ReactNode } from "react";
import {
  SquaresFourIcon,
  VideoCameraIcon,
  UsersThreeIcon,
  ShapesIcon,
  TagIcon,
  TrayIcon,
  FlagIcon,
  SlidersHorizontalIcon,
  ArrowUpRightIcon,
  CaretRightIcon,
  WarningCircleIcon,
  UserCircleIcon,
  ArrowRightIcon,
  PlaylistIcon,
  ClockCounterClockwiseIcon,
} from "@phosphor-icons/react/ssr";
import { Theme } from "../controls";

export const sections = {
  overview: ["Overview", SquaresFourIcon],
  videos: ["Videos", VideoCameraIcon],
  channels: ["Creators", UsersThreeIcon],
  categories: ["Categories", ShapesIcon],
  tags: ["Tags", TagIcon],
  submissions: ["Submissions", TrayIcon],
  reports: ["Reports", FlagIcon],
  settings: ["Settings", SlidersHorizontalIcon],
} as const;
export type Section = keyof typeof sections;
export function href(tab: Section) {
  return "/admin?tab=" + tab;
}
export function Badge({ value }: { value: string }) {
  return (
    <span className="wsBadge" data-status={value}>
      {value}
    </span>
  );
}
export function Workspace({
  tab,
  name,
  theme,
  children,
  counts,
}: {
  tab: Section;
  name: string;
  theme: string;
  children: ReactNode;
  counts: Partial<Record<Section, number>>;
}) {
  return (
    <div className="studio">
      <div className="studioBar">
        <Link href="/admin" className="studioBrand">
          <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden>
            <rect width="40" height="40" rx="10" fill="#ef5939" />
            <path
              d="M8 13l6 15 5-12 5 12 7-16"
              fill="none"
              stroke="white"
              strokeWidth="4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
          WorthScroll <span>Studio</span>
        </Link>
        <div className="row">
          <Link className="visit" href="/" aria-label="View site">
            <span>View site</span>
            <ArrowUpRightIcon size={17} />
          </Link>
          <Theme theme={theme} />
          <Link href="/account" title={name} className="studioUser">
            {name.slice(0, 1).toUpperCase()}
          </Link>
        </div>
      </div>
      <div className="studioFrame">
        <nav aria-label="Administration" className="studioNav">
          {(Object.keys(sections) as Section[]).map((k) => {
            const [title, Icon] = sections[k];
            const group = (
              {
                videos: "Catalog",
                submissions: "Review",
                settings: "Workspace",
              } as Partial<Record<Section, string>>
            )[k];
            return (
              <div key={k}>
                {group && <h3>{group}</h3>}
                <Link
                  href={href(k)}
                  aria-current={tab === k ? "page" : undefined}
                >
                  <Icon size={20} weight={tab === k ? "fill" : "regular"} />
                  {title}
                  {!!counts[k] && <b>{counts[k]}</b>}
                </Link>
              </div>
            );
          })}
        </nav>
        <main className="studioMain">
          <div className="studioTitle">
            <h1>{sections[tab][0]}</h1>
            {tab === "overview" && (
              <Link href={href("videos") + "#import"} className="btn primary">
                <VideoCameraIcon size={19} />
                Import video
              </Link>
            )}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
export type Activity = {
  tab: Section;
  id: string;
  title: string;
  when: string;
  status: string;
};
export function Overview({
  activity,
  stats,
}: {
  activity: Activity[];
  stats: {
    videos: number;
    channels: number;
    users: number;
    submissions: number;
    reports: number;
    unavailable: number;
  };
}) {
  const metrics = [
    ["Approved videos", stats.videos, VideoCameraIcon],
    ["Approved creators", stats.channels, UsersThreeIcon],
    ["Registered users", stats.users, UserCircleIcon],
  ] as const;
  const review = [
    ["Submissions", stats.submissions, TrayIcon, "submissions"],
    ["Reports", stats.reports, FlagIcon, "reports"],
    ["Unavailable videos", stats.unavailable, WarningCircleIcon, "videos"],
  ] as const;
  return (
    <>
      <div className="studioMetrics">
        {metrics.map(([label, n, Icon]) => (
          <div key={label}>
            <span>
              <Icon weight="duotone" size={26} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{n.toLocaleString("en-US")}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="studioOverview">
        <section className="studioBox activity">
          <h2>
            <ClockCounterClockwiseIcon size={21} />
            Recently updated
          </h2>
          {activity.length === 0 && (
            <p className="wsEmpty">
              Your first catalog changes will appear here.
            </p>
          )}
          {activity.map(({ tab, id, title, when, status }) => {
            const [label, Icon] = sections[tab];
            return (
              <Link
                className="wsLine"
                key={tab + id}
                href={href(tab) + "&edit=" + encodeURIComponent(id) + "#record"}
              >
                <Icon size={21} weight="duotone" />
                <div>
                  <strong>{title}</strong>
                  <small>
                    {label} ·{" "}
                    {new Date(when).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </small>
                </div>
                <Badge value={status} />
                <CaretRightIcon />
              </Link>
            );
          })}
        </section>
        <div className="studioSide">
          <section className="studioBox">
            <h2>Review queue</h2>
            {review.map(([title, count, Icon, tab]) => (
              <Link
                className="wsLine"
                href={
                  href(tab) +
                  "&filter=" +
                  (tab === "videos" ? "unavailable" : "pending")
                }
                key={tab}
              >
                <Icon size={20} />
                <div>{title}</div>
                <b>{count}</b>
                <CaretRightIcon />
              </Link>
            ))}
          </section>
          <section className="studioBox">
            <h2>Quick actions</h2>
            <Link className="wsLine" href={href("videos") + "#playlist"}>
              <PlaylistIcon size={20} />
              <div>Import a playlist</div>
              <ArrowRightIcon />
            </Link>
            <Link
              className="wsLine"
              href={href("videos") + "&filter=pending#records"}
            >
              <VideoCameraIcon size={20} />
              <div>Review video drafts</div>
              <ArrowRightIcon />
            </Link>
            <Link className="wsLine" href={href("channels") + "#import"}>
              <UsersThreeIcon size={20} />
              <div>Import a creator</div>
              <ArrowRightIcon />
            </Link>
            <Link className="wsLine" href={href("categories") + "&new=1#new"}>
              <ShapesIcon size={20} />
              <div>Add a category</div>
              <ArrowRightIcon />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
