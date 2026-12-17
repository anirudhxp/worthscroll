import { bindRandomCategory } from "../lib/random-category";
import { bindBanner } from "../lib/banner";
import { duration, date } from "../lib/model";

const find = (selector) => document.querySelector(selector);
bindRandomCategory();
if (find(".homeBanner")) bindBanner();
const close = () => document.body.classList.remove("open");
find(".menu").onclick = () =>
  document.body.classList.toggle(
    matchMedia("(max-width: 950px)").matches ? "open" : "closed",
  );
find(".veil").onclick = close;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") close();
  if (event.key === "/" && !event.target.matches("input,textarea,select")) {
    event.preventDefault();
    find("#q").focus();
  }
});
find(".themeToggle").onclick = () => {
  const t = document.documentElement.dataset;
  t.theme = t.theme === "light" ? "dark" : "light";
  try {
    localStorage.theme = t.theme;
  } catch {}
};
// Rotation is local to the tab. Keep only positions, never video IDs.
function randomStart(key, length) {
  if (length < 2) return 0;
  let index = Math.floor(Math.random() * length);
  try {
    const previous = Number.parseInt(sessionStorage.getItem(key), 10);
    if (index === previous)
      index = (index + 1 + Math.floor(Math.random() * (length - 1))) % length;
    sessionStorage.setItem(key, String(index));
  } catch {
    /* Storage is optional. */
  }
  return index;
}
const track = find(".pickTrack");
const picks = Array.from(track?.children ?? []);
let current = 0;
function showPick(index) {
  if (current !== index)
    track.replaceChildren(...picks.slice(index), ...picks.slice(0, index));
  current = index;
  document
    .querySelectorAll(".pager .dot")
    .forEach((dot, i) =>
      dot.setAttribute("aria-current", String(i === current)),
    );
}
if (picks.length > 1) {
  showPick(randomStart("ws:featured", picks.length));
  document.querySelectorAll(".pager button").forEach((button) => {
    button.onclick = () =>
      showPick(
        button.dataset.step
          ? (current + Number(button.dataset.step) + picks.length) %
              picks.length
          : Number(button.dataset.index),
      );
  });
}

// Only shuffle recommendation cards. Feed pagination depends on chronological order.
const suggestions = find("[data-recommendations] .gridVideos");
if (suggestions) {
  const items = Array.from(suggestions.children);
  const swap = (i, j) => {
    [items[i], items[j]] = [items[j], items[i]];
  };
  if (items.length > 1) {
    swap(0, randomStart("ws:suggestion", items.length));
    for (let i = items.length - 1; i > 1; i--)
      swap(i, 1 + Math.floor(Math.random() * i));
    suggestions.replaceChildren(...items);
  }
}

const more = find("[data-cursor]");
if (more) {
  const grid = find(".gridVideos");
  const template =
    grid.querySelector("article") ||
    find("#empty-card").content.firstElementChild;
  const seen = new Set(
    [...grid.querySelectorAll(".thumb")].map((a) => a.pathname),
  );
  const observer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting) load();
        })
      : null;
  async function load() {
    if (more.disabled || !more.isConnected) return;
    observer?.disconnect();
    more.disabled = true;
    more.textContent = "Loading…";
    grid.append(find("#loading-cards").content.cloneNode(true));
    try {
      const response = await fetch(
        "/api/feed?cursor=" + encodeURIComponent(more.dataset.cursor),
        { credentials: "omit" },
      );
      if (response.status === 410 || response.status === 400) {
        more.textContent = "Refresh feed";
        more.onclick = () => location.reload();
        return;
      }
      if (!response.ok) throw Error();
      const { items, next } = await response.json();
      for (const item of items) {
        const url = "/watch/" + encodeURIComponent(item.id);
        if (seen.has(url)) continue;
        const card = template.cloneNode(true);
        const q = (s) => card.querySelector(s);
        const c = item.creator;
        q(".thumb").href = q(".title").href = url;
        q(".thumb").setAttribute("aria-label", item.title);
        q(".thumb img").src = item.thumbnail;
        q(".title").textContent = item.title;
        q(".thumb span").textContent = duration(item.seconds);
        const creator = q(".cardInfo a");
        creator.href = q(".by").href = "/creator/" + encodeURIComponent(c.id);
        creator.setAttribute("aria-label", c.name);
        q(".by").textContent = c.name;
        const avatar = document.createElement(c.avatar ? "img" : "span");
        avatar.className = "avatar";
        if (c.avatar) {
          avatar.loading = "lazy";
          avatar.alt = "";
          avatar.src = c.avatar;
        } else {
          avatar.textContent = c.name[0];
          avatar.style.background = "#87664a";
          avatar.style.color = "white";
        }
        creator.replaceChildren(avatar);
        q("small").textContent = item.category + " · " + date(item.published);
        grid.append(card);
        seen.add(url);
      }
      if (!next) {
        if (!seen.size) grid.textContent = "No videos here yet.";
        more.remove();
        return;
      }
      more.dataset.cursor = next;
      more.textContent = "Load more";
      observer?.observe(more);
    } catch {
      more.textContent = "Retry loading";
    } finally {
      grid.querySelectorAll(".skeletonCard").forEach((el) => el.remove());
      more.disabled = false;
    }
  }
  more.onclick = load;
  observer?.observe(more);
}

const report = find('form[action="/api"]');
if (report)
  report.onsubmit = async (event) => {
    event.preventDefault();
    const button = report.querySelector("button");
    button.disabled = true;
    let message = "Unable to send report.",
      error = true;
    try {
      const response = await fetch("/api", {
        method: "POST",
        body: new FormData(report),
      });
      const data = await response.json();
      error = !response.ok;
      message = data.error || data.message || message;
      if (!error) report.reset();
    } catch {
    } finally {
      button.disabled = false;
    }
    find(".toast")?.remove();
    const box = document.createElement("div"),
      dismiss = document.createElement("button");
    box.className = error ? "toast toastError" : "toast";
    box.setAttribute("role", error ? "alert" : "status");
    box.textContent = message;
    dismiss.className = "icon";
    dismiss.textContent = "×";
    dismiss.setAttribute("aria-label", "Dismiss notification");
    dismiss.onclick = () => box.remove();
    box.append(dismiss);
    document.body.append(box);
    setTimeout(() => box.remove(), error ? 8500 : 4000);
  };
