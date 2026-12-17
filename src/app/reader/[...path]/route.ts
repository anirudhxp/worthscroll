import { render } from "@/generated/reader.cjs";
import { viewData } from "@/lib/feed";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (
    !(
      path.length === 1
        ? ["explore", "search", "creators"]
        : path.length === 2
          ? ["creator", "category", "watch"]
          : []
    ).includes(path[0])
  )
    return new Response(null, { status: 404 });
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const html = render(await viewData(path, query));
  return new Response(html || "Not found", {
    status: html ? 200 : 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-cache",
    },
  });
}
