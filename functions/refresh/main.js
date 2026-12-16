export default async function main({ res }) {
  const { SITE_URL, SYNC_SECRET } = process.env;
  if (!SITE_URL?.startsWith("https://") || !SYNC_SECRET)
    throw Error("Missing site URL or sync secret");
  const response = await fetch(new URL("/api", SITE_URL), {
    method: "POST",
    redirect: "error",
    headers: { Authorization: "Bearer " + SYNC_SECRET },
  });
  if (!response.ok)
    throw Error("Metadata refresh failed (" + response.status + ")");
  return res.json({ ok: true });
}
