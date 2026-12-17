export function bindRandomCategory() {
  const button = document.querySelector("[data-random-category]");
  if (!button) return;
  function choose() {
    const links = document.querySelectorAll<HTMLAnchorElement>(
      'aside nav a[href^="/category/"]:not([aria-current="page"])',
    );
    links[Math.floor(Math.random() * links.length)]?.click();
  }
  button.addEventListener("click", choose);
  return () => button.removeEventListener("click", choose);
}
