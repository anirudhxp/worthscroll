import { render } from "@/generated/reader.cjs";
import { viewData } from "@/lib/feed";
export const dynamic = "force-static";
export const revalidate = 1800;
export async function generateStaticParams() {
  // With runtime-only credentials, generate on first visit instead of baking
  // the local sample into a production deployment.
  return process.env.APPWRITE_ENDPOINT &&
    process.env.APPWRITE_PROJECT &&
    process.env.APPWRITE_KEY
    ? [{ view: "home" }]
    : [];
}
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ view: string }> },
) {
  if ((await params).view !== "home")
    return new Response(render(null), {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  const html = render(await viewData([], {}));
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
