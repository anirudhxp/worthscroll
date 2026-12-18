import type { BrowseUI } from "./browse-view";
import {
  HouseIcon,
  CompassIcon,
  SparkleIcon,
  PlaylistIcon,
  UsersThreeIcon,
  BookmarkSimpleIcon,
  HeartIcon,
  ClockCounterClockwiseIcon,
  PlusCircleIcon,
  DiceFiveIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  GearIcon,
  ShieldIcon,
  InfoIcon,
  UserPlusIcon,
} from "@phosphor-icons/react/ssr";

import type { Category } from "@/lib/model";
import type { viewer } from "@/lib/db";
import { categoryIcon } from "./category-icons";
export function Shell({
  ui,
  preview,
  path,
  categories,
  u,
  theme,
  q,
  children,
}: {
  ui: BrowseUI;
  preview: boolean;
  path: string;
  categories: Category[];
  u: Awaited<ReturnType<typeof viewer>>;
  theme?: string;
  q: string;
  children: React.ReactNode;
}) {
  const { Link, Menu, SidebarBackdrop, Theme } = ui;
  function item(href: string, label: string, Icon: typeof HouseIcon) {
    const active =
      path === href || (href === "/playlists" && path.startsWith("/playlist/"));
    return (
      <Link
        key={href}
        href={href}
        className={active ? "active" : ""}
        aria-current={active ? "page" : undefined}
      >
        <Icon weight={active ? "fill" : "regular"} size={21} />
        {label}
      </Link>
    );
  }
  return (
    <>
      <header>
        <div className="brandBox">
          <Menu />
          <Link href="/" className="brand">
            <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden>
              <rect width="40" height="40" rx="12" fill="#ef5939" />
              <path
                d="M8 13l6 15 5-12 5 12 7-16"
                fill="none"
                stroke="white"
                strokeWidth="4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            WorthScroll
          </Link>
        </div>
        <form id="siteSearch" action="/search" className="searchBox">
          <button aria-label="Search">
            <MagnifyingGlassIcon size={21} />
          </button>
          <input
            key={q}
            id="q"
            name="q"
            defaultValue={q}
            type="search"
            placeholder="Search videos, creators, and topics"
            aria-label="Search videos, creators, and topics"
          />
          <kbd>/</kbd>
        </form>
        <div className="right">
          <Theme theme={theme} />
          <Link className="btn login" href={u ? "/account" : "/login"}>
            <UserCircleIcon size={21} />
            {u ? u.name || "Account" : "Sign in"}
          </Link>
        </div>
      </header>
      <SidebarBackdrop />
      <aside>
        <nav>
          {item("/", "Home", HouseIcon)}
          {item("/explore", "Explore", CompassIcon)}
          {item("/featured", "Featured", SparkleIcon)}
          {item("/playlists", "Playlists", PlaylistIcon)}
          {item("/creators", "Creators", UsersThreeIcon)}
          <h3>Library</h3>
          {item("/saved", "Saved", BookmarkSimpleIcon)}
          {item("/liked", "Liked", HeartIcon)}
          {item("/history", "History", ClockCounterClockwiseIcon)}
          {item("/following", "Following", UserPlusIcon)}
          <div className="categoryHeading">
            <h3>Categories</h3>
            {categories.some((c) => path !== "/category/" + c.slug) && (
              <button
                type="button"
                className="icon"
                aria-label="Random category"
                title="Random category"
                data-random-category
              >
                <DiceFiveIcon size={20} />
              </button>
            )}
          </div>
          {categories.map((c) =>
            item("/category/" + c.slug, c.name, categoryIcon(c.icon)),
          )}
          {item("/submit", "Submit a video", PlusCircleIcon)}
          {item("/about", "About", InfoIcon)}
          {u && item("/account", "Settings", GearIcon)}
          {u?.isAdmin && item("/admin", "Admin", ShieldIcon)}
        </nav>
      </aside>
      <main>
        {children}
        <footer>
          <span>
            Handpicked by humans. Worth your time.
            {preview && " · Local sample catalog"}
          </span>
          {["About", "Selection", "Privacy", "Terms", "Support"].map((x) => (
            <Link key={x} href={"/" + x.toLowerCase()}>
              {x}
            </Link>
          ))}
          <a href="https://github.com/anirudhxp/worthscroll">GitHub</a>
        </footer>
      </main>
    </>
  );
}
