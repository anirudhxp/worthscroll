/* eslint-disable @next/next/no-img-element */
import type { Channel } from "@/lib/model";
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export function avatar(c: Pick<Channel, "id" | "name" | "avatar">) {
  return c.avatar ? (
    <img loading="lazy" className="avatar" alt="" src={c.avatar} />
  ) : (
    <span
      className="avatar"
      style={{
        background:
          (
            {
              Netflix: "#111",
              TED: "#ec3327",
              TEDx: "#ed392d",
              kurzgesagt: "#503ec5",
              melodysheep: "#25232e",
              TheWildlifeHomestead: "#577046",
              veritasium: "#197baf",
            } as Record<string, string>
          )[c.id] || "#87664a",
        color: c.id === "Netflix" ? "#ff2027" : "white",
      }}
    >
      {c.name[0]}
    </span>
  );
}
