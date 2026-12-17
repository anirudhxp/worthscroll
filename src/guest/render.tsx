import { renderToStaticMarkup } from "react-dom/server";
import {
  CaretLeftIcon,
  CaretRightIcon,
  MoonIcon,
  SunIcon,
  ListIcon,
} from "@phosphor-icons/react/ssr";
import { BrowseView, type BrowseUI, type ViewData } from "../app/browse-view";
import { CardSkeletons } from "../app/skeletons";
import NotFound from "../app/not-found";
import { defaults } from "../lib/model";

const ui: BrowseUI = {
  Link({
    href,
    children,
    className,
    title,
    "aria-label": label,
    "aria-current": current,
  }) {
    return (
      <a
        href={String(href)}
        className={className}
        title={title}
        aria-label={label}
        aria-current={current}
      >
        {children}
      </a>
    );
  },
  Menu: () => (
    <button className="icon menu" aria-label="Toggle sidebar">
      <ListIcon size={23} />
    </button>
  ),
  Theme: () => (
    <button
      className="icon themeToggle"
      aria-label="Toggle light and dark mode"
    >
      <SunIcon size={21} className="sun" />
      <MoonIcon size={21} className="moon" />
    </button>
  ),
  SidebarBackdrop: () => <button aria-label="Close sidebar" className="veil" />,
  Slides({ children }) {
    return (
      <section className="hero" aria-label="Featured videos">
        {children[0]}
        {children.slice(1).map((child, i) => (
          <template data-pick key={i}>
            {child}
          </template>
        ))}
        {children.length > 1 && (
          <div className="pager">
            <button data-step="-1" aria-label="Previous pick">
              <CaretLeftIcon weight="bold" />
            </button>
            {children.map((_, i) => (
              <button
                key={i}
                className={i ? "dot" : "dot chosen"}
                aria-label={"Show pick " + (i + 1)}
                data-index={i}
              />
            ))}
            <button data-step="1" aria-label="Next pick">
              <CaretRightIcon weight="bold" />
            </button>
          </div>
        )}
      </section>
    );
  },
  Player: ({ id }) => (
    <div>
      <iframe
        title="YouTube video player"
        loading="lazy"
        src={"https://www.youtube.com/embed/" + encodeURIComponent(id)}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  ),
  Form: ({ op, id, className, children }) => (
    <form
      method="post"
      action="/api"
      className={className}
      encType="multipart/form-data"
    >
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="id" value={id} />
      {children}
    </form>
  ),
  More: ({ cursor }) => (
    <>
      <template id="loading-cards">
        <CardSkeletons />
      </template>
      <button className="btn more" data-cursor={cursor}>
        Load more
      </button>
    </>
  ),
};
declare const ASSET_VERSION: string;
const missing = Error("Missing public record");
export function render(view: ViewData | null) {
  try {
    return (
      "<!doctype html>" +
      renderToStaticMarkup(
        <html lang="en" data-theme="dark">
          <head>
            <meta charSet="utf-8" />
            <meta
              name="viewport"
              content="width=device-width,initial-scale=1"
            />
            <meta name="referrer" content="strict-origin-when-cross-origin" />
            <title>
              {view ? "WorthScroll" : "Page not found · WorthScroll"}
            </title>
            {!view && <meta name="robots" content="noindex" />}
            <meta
              name="description"
              content="Made by humans. Worth your time."
            />
            <link rel="icon" href="/icon.svg" />
            <script
              dangerouslySetInnerHTML={{
                __html:
                  "try{if(localStorage.theme==='light')document.documentElement.dataset.theme='light'}catch{}",
              }}
            />
            <link rel="stylesheet" href={"/reader.css?v=" + ASSET_VERSION} />
            <link
              rel="preconnect"
              href="https://fonts.gstatic.com"
              crossOrigin="anonymous"
            />
            <link
              rel="stylesheet"
              href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap"
            />
            {view && <script defer src={"/reader.js?v=" + ASSET_VERSION} />}
          </head>
          <body>
            {view ? (
              <BrowseView
                {...view}
                ui={ui}
                p={defaults}
                u={null}
                history={[]}
                notFound={() => {
                  throw missing;
                }}
              />
            ) : (
              <NotFound />
            )}
          </body>
        </html>,
      )
    );
  } catch (e) {
    if (e === missing) return null;
    throw e;
  }
}
