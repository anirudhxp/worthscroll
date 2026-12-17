const key = "ws:bannerUntil";

// Both renderers use this static script before paint. Never interpolate admin text.
export const appearanceScript = `try{
  const root=document.documentElement;
  if(localStorage.theme==="light")root.dataset.theme="light";
  if(Number(localStorage.getItem("${key}"))>Date.now())root.setAttribute("data-banner-hidden","");
}catch{}`;

let temporaryUntil = 0;
export function bindBanner() {
  const root = document.documentElement;
  let timer: number;
  function refresh() {
    let until = temporaryUntil;
    try {
      until = Math.max(until, Number(localStorage.getItem(key)) || 0);
    } catch {
      /* In-memory fallback. */
    }
    const remaining = until - Date.now();
    root.toggleAttribute("data-banner-hidden", remaining > 0);
    window.clearTimeout(timer);
    if (remaining > 0)
      timer = window.setTimeout(refresh, Math.min(remaining, 86400000));
  }
  function dismiss(event: MouseEvent) {
    if (
      !(event.target instanceof Element) ||
      !event.target.closest("[data-hide-banner]")
    )
      return;
    const until = new Date().setHours(24, 0, 0, 0);
    try {
      localStorage.setItem(key, String(until));
    } catch {
      temporaryUntil = until;
    }
    refresh();
  }
  refresh();
  document.addEventListener("click", dismiss);
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("click", dismiss);
    window.removeEventListener("storage", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}
