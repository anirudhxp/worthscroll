import { createHash, randomUUID } from "node:crypto";
import { unstable_cache } from "next/cache";

// Only approved, public projections may cross the process boundary.
// Never pass a session, profile, admin query or unfiltered detail row here.
const prefix = [
  "worthscroll",
  "v1",
  process.env.APPWRITE_PROJECT || "preview",
  process.env.APPWRITE_DATABASE || "worthscroll",
].join(":");
const versionKey = prefix + ":generation";
const endpoint = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
const enabled = endpoint?.startsWith("https://") && !!token;
async function command(args: string[]) {
  const response = await fetch(endpoint!, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(1200),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw Error("Shared cache unavailable");
  const payload = await response.json();
  if (payload.error) throw Error("Shared cache command failed");
  return payload.result;
}

export async function rotatePublicCache() {
  if (!enabled) return;
  try {
    await command(["SET", versionKey, randomUUID()]);
  } catch {
    console.warn(
      "Shared cache invalidation failed. Public entries will expire by TTL.",
    );
  }
}

export async function sharedRead<T>(
  key: string,
  load: () => Promise<T>,
  send: typeof command,
) {
  let generation: string;
  try {
    const [version, raw] = await send(["MGET", versionKey, key]);
    // Evicting the version key must never revive a pre-moderation entry.
    generation = version || randomUUID();
    if (!version) {
      if (!(await send(["SET", versionKey, generation, "NX"]))) return load();
    } else if (raw) {
      const cached = JSON.parse(raw);
      if (cached.generation === version) return cached.data as T;
    }
  } catch {
    return load();
  }
  const data = await load();
  try {
    const body = JSON.stringify({ generation, data });
    if (Buffer.byteLength(body) <= 512 * 1024)
      await send(["SET", key, body, "EX", "1800"]);
  } catch {
    /* Cache writes are best effort. */
  }
  return data;
}

export function publicCache<A extends unknown[], T>(
  name: string,
  load: (...args: A) => Promise<T>,
) {
  const namespace = prefix + ":" + name;
  return unstable_cache(
    async (...args: A) => {
      if (!enabled) return load(...args);
      const hash = createHash("sha256")
        .update(JSON.stringify(args))
        .digest("hex");
      return sharedRead(namespace + ":" + hash, () => load(...args), command);
    },
    [namespace],
    { revalidate: enabled ? 60 : 1800, tags: ["catalog"] },
  );
}
