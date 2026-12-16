"use client";
import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  ListIcon,
  SunIcon,
  MoonIcon,
  DesktopIcon,
  CaretRightIcon,
  CaretLeftIcon,
} from "@phosphor-icons/react";
export function Form({
  op,
  id,
  children,
  className = "",
  confirm,
}: {
  op: string;
  id?: string;
  children: ReactNode;
  className?: string;
  confirm?: string;
}) {
  const router = useRouter(),
    [busy, set] = useState(false),
    [message, say] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (confirm && !window.confirm(confirm))) return;
    const f = e.currentTarget,
      d = new FormData(f, (e.nativeEvent as SubmitEvent).submitter);
    d.set("op", op);
    if (id) d.set("id", id);
    set(true);
    say("");
    try {
      const response = await fetch("/api", { method: "POST", body: d });
      const r = await response.json();
      if (r.error) {
        say(r.error);
        return;
      }
      if (op === "preferences") {
        localStorage.theme = String(d.get("theme"));
        document.documentElement.dataset.theme = localStorage.theme;
      }
      if (["submit", "report", "import"].includes(op)) f.reset();
      if (r.to) window.location.replace(r.to);
      else {
        say(r.message || "");
        router.refresh();
      }
    } catch {
      say("Unable to complete this request. Try again.");
    } finally {
      set(false);
    }
  }
  return (
    <form
      method="post"
      action="/api"
      onSubmit={submit}
      aria-busy={busy}
      className={className}
    >
      {children}
      {message && (
        <button
          type="button"
          className="notice"
          role="status"
          onClick={() => say("")}
        >
          {message} ×
        </button>
      )}
    </form>
  );
}
export function Menu() {
  const path = usePathname();
  useEffect(() => {
    document.body.classList.remove("open");
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") document.body.classList.remove("open");
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      ) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("#q")?.focus();
      }
    }
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [path]);
  return (
    <>
      <button
        className="icon menu"
        aria-label="Toggle sidebar"
        onClick={() =>
          document.body.classList.toggle(
            matchMedia("(max-width: 950px)").matches ? "open" : "closed",
          )
        }
      >
        <ListIcon size={23} />
      </button>
      <button
        aria-label="Close sidebar"
        className="veil"
        onClick={() => document.body.classList.remove("open")}
      />
    </>
  );
}
export function Theme({ theme }: { theme?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (theme) {
      document.documentElement.dataset.theme = theme;
      localStorage.theme = theme;
    }
  }, [theme]);
  return (
    <details
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
    >
      <summary className="icon" aria-label="Theme">
        <SunIcon size={23} className="sun" />
        <MoonIcon size={23} className="moon" />
      </summary>
      <div className="popup">
        {["System", "Light", "Dark"].map((x, i) => {
          const Icon = [DesktopIcon, SunIcon, MoonIcon][i];
          return (
            <button
              key={x}
              onClick={() => {
                localStorage.theme = x.toLowerCase();
                document.documentElement.dataset.theme = localStorage.theme;
                ref.current!.open = false;
                if (theme) {
                  const d = new FormData();
                  d.set("op", "theme");
                  d.set("theme", localStorage.theme);
                  void fetch("/api", { method: "POST", body: d });
                }
              }}
            >
              <Icon size={19} />
              {x}
            </button>
          );
        })}
      </div>
    </details>
  );
}
export function Slides({ children }: { children: ReactNode[] }) {
  const [i, set] = useState(0),
    n = children.length;
  return (
    <section className="hero" aria-label="Featured videos">
      {children[i % n]}
      {n > 1 && (
        <div className="pager">
          <button
            aria-label="Previous pick"
            onClick={() => set((i + n - 1) % n)}
          >
            <CaretLeftIcon weight="bold" />
          </button>
          {children.map((_, j) => (
            <button
              className={"dot " + (i % n === j ? "chosen" : "")}
              key={j}
              aria-label={"Show pick " + (j + 1)}
              onClick={() => set(j)}
            />
          ))}
          <button aria-label="Next pick" onClick={() => set((i + 1) % n)}>
            <CaretRightIcon weight="bold" />
          </button>
        </div>
      )}
    </section>
  );
}

type YoutubeApi = {
  Player: new (
    frame: HTMLIFrameElement,
    options: { events: { onStateChange: (event: { data: number }) => void } },
  ) => { destroy: () => void };
};
declare global {
  interface Window {
    YT?: YoutubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let apiReady: Promise<YoutubeApi> | undefined;
function loadPlayer() {
  if (!apiReady)
    apiReady = new Promise((resolve) => {
      if (window.YT?.Player) return resolve(window.YT);
      window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.append(script);
    });
  return apiReady;
}
export function Player({ id, track }: { id: string; track: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!track) return;
    let cancelled = false,
      saved = false,
      player: { destroy: () => void } | undefined;
    loadPlayer().then((yt) => {
      if (cancelled || !frame.current) return;
      player = new yt.Player(frame.current, {
        events: {
          onStateChange: ({ data }) => {
            if (cancelled || saved || data !== 1) return;
            saved = true;
            const d = new FormData();
            d.set("id", id);
            d.set("op", "history");
            void fetch("/api", { method: "POST", body: d, keepalive: true });
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player?.destroy();
    };
  }, [id, track]);
  return (
    <div key={id}>
      <iframe
        ref={frame}
        title="YouTube video player"
        loading="lazy"
        src={
          "https://www.youtube.com/embed/" +
          id +
          (track ? "?enablejsapi=1" : "")
        }
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </div>
  );
}
