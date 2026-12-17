"use client";
import { notify } from "./toast";
const confirmations: Record<string, string> = {
  import: "Draft imported for review.",
  moderate: "Moderation changes saved.",
  taxonomy: "Catalog updated.",
  settings: "Settings saved.",
  resolve: "Review decision saved.",
  refresh: "Metadata refresh complete.",
  clear: "Watch history cleared.",
  resetProfile: "Personalization reset.",
  dismissed: "Recommendation dismissed.",
};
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
    [busy, set] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (confirm && !window.confirm(confirm))) return;
    const f = e.currentTarget,
      d = new FormData(f, (e.nativeEvent as SubmitEvent).submitter);
    d.set("op", op);
    if (id) d.set("id", id);
    set(true);

    try {
      const response = await fetch("/api", { method: "POST", body: d });
      const r = await response.json();
      if (!response.ok || r.error) {
        notify(r.error || "Could not save changes.", true);
        return;
      }
      if (op === "preferences") {
        localStorage.theme = String(d.get("theme"));
        document.documentElement.dataset.theme = localStorage.theme;
      }
      if (["submit", "report", "import"].includes(op)) f.reset();
      if (r.to) window.location.replace(r.to);
      else {
        notify(confirmations[op] || r.message || "");
        router.refresh();
      }
    } catch {
      notify("Unable to complete this request. Try again.", true);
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
    </>
  );
}
export function SidebarBackdrop() {
  return (
    <button
      aria-label="Close sidebar"
      className="veil"
      onClick={() => document.body.classList.remove("open")}
    />
  );
}
export function Theme({ theme }: { theme?: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  function apply(value: string) {
    document.documentElement.dataset.theme = value;
    try {
      localStorage.theme = value;
    } catch {
      /* Storage may be disabled. */
    }
  }
  useEffect(() => {
    if (theme) apply(theme);
  }, [theme]);

  async function toggle() {
    const next =
      document.documentElement.dataset.theme === "light" ? "dark" : "light";
    apply(next);
    if (!theme) return;
    setSaving(true);
    const data = new FormData();
    data.set("op", "theme");
    data.set("theme", next);
    try {
      const response = await fetch("/api", { method: "POST", body: data });
      if (response.ok) router.refresh();
      else apply(theme);
    } catch {
      apply(theme);
    } finally {
      setSaving(false);
    }
  }
  return (
    <button
      type="button"
      className="icon themeToggle"
      aria-label="Toggle light and dark mode"
      disabled={saving}
      onClick={toggle}
    >
      <SunIcon size={21} className="sun" aria-hidden />
      <MoonIcon size={21} className="moon" aria-hidden />
    </button>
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
