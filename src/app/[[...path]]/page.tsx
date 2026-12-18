import { Suspense } from "react";
import Loading from "../loading-view";
import { notFound } from "next/navigation";
import { viewer } from "@/lib/db";
import { Browse } from "../browse";

type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};

export default async function Page({ params, searchParams }: Props) {
  const route = await params;
  const parts = route.path ?? [];
  if (
    parts.length &&
    !(parts.length === 2
      ? ["watch", "playlist", "creator", "category"].includes(parts[0])
      : parts.length === 1 &&
        [
          "creators",
          "search",
          "explore",
          "featured",
          "playlists",
          "account",
          "saved",
          "history",
          "liked",
          "following",
          "submit",
          "about",
          "selection",
          "privacy",
          "terms",
          "support",
          "login",
          "register",
          "forgot",
          "verify",
          "reset",
        ].includes(parts[0]))
  )
    notFound();
  // Streaming a fallback commits HTTP 200. Validate paths first, and let
  // detail routes decide whether the underlying resource exists.
  const content = <MatchedPage parts={parts} searchParams={searchParams} />;
  return parts.length === 2 ? (
    content
  ) : (
    <Suspense fallback={<Loading />}>{content}</Suspense>
  );
}

async function MatchedPage({
  parts,
  searchParams,
}: {
  parts: string[];
  searchParams: Props["searchParams"];
}) {
  const [values, u] = await Promise.all([searchParams, viewer()]);
  const query = Object.fromEntries(
    Object.entries(values).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  return <Browse parts={parts} query={query} u={u} />;
}
