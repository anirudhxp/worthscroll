import { render } from "@/generated/reader.cjs";
import { viewData } from "@/lib/feed";
function missingPage() {
  return new Response(render(null), {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-cache",
    },
  });
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (
    !(
      path.length === 1
        ? ["explore", "featured", "playlists", "search", "creators"]
        : path.length === 2
          ? ["playlist", "creator", "category", "watch"]
          : []
    ).includes(path[0])
  )
    return missingPage();
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const html = render(await viewData(path, query));
  if (!html) return missingPage();
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-cache",
    },
  });
}
