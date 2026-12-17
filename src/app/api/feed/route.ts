import { cards, decode, feedWindow } from "@/lib/feed";
import { navigation } from "@/lib/db";
import { AppwriteException } from "node-appwrite";

export async function GET(request: Request) {
  const cursor = decode(new URL(request.url).searchParams.get("cursor") || "");
  if (!cursor) return new Response(null, { status: 400 });
  const nav = await navigation();
  if (nav.config.maintenance) return new Response(null, { status: 503 });
  try {
    const batch = await feedWindow(cursor.scope, cursor.after);
    return Response.json(
      {
        items: cards({ ...batch, categories: nav.categories }),
        next: batch.next,
      },
      {
        headers: { "Cache-Control": "public, max-age=60" },
      },
    );
  } catch (e) {
    if (e instanceof AppwriteException && [400, 404].includes(e.code))
      return new Response(null, { status: 410 });
    throw e;
  }
}
