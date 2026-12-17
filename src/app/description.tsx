// Keep the original text and line breaks. Only web addresses become links.
const webAddress =
  /(?<![\w@./-])(https?:\/\/[^\s<>"“”‘’]+|(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}\b(?!@)(?::\d+)?(?:[/?#][^\s<>"“”‘’]*)?)/gi;

function address(text: string) {
  let url = text.replace(/[.,!?;:'…]+$/, "");
  // Keep balanced parentheses in links such as Wikipedia article titles.
  for (const [open, close] of ["()", "[]", "{}"]) {
    if (!url.endsWith(close)) continue;
    const extra = url.split(close).length - url.split(open).length;
    for (let n = 0; n < extra && url.endsWith(close); n++)
      url = url.slice(0, -1);
  }
  return url;
}

export function Description({ text }: { text: string }) {
  return (
    <p className="description">
      {text.split(webAddress).map((part, i) => {
        if (i % 2 === 0) return part;
        const url = address(part);
        const href = /^https?:\/\//i.test(url) ? url : "https://" + url;
        if (!URL.canParse(href)) return part;
        return (
          <span key={i}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {url}
            </a>
            {part.slice(url.length)}
          </span>
        );
      })}
    </p>
  );
}
