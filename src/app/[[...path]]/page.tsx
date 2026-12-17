import { viewer } from "@/lib/db";
import { Browse } from "../browse";

type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};

export default async function Page({ params, searchParams }: Props) {
  const [route, values, u] = await Promise.all([
    params,
    searchParams,
    viewer(),
  ]);
  const query = Object.fromEntries(
    Object.entries(values).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  return <Browse parts={route.path || []} query={query} u={u} />;
}
