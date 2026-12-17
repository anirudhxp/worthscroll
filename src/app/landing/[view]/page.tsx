import { notFound } from "next/navigation";
import { Browse } from "../../browse";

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
export default async function Landing({
  params,
}: {
  params: Promise<{ view: string }>;
}) {
  if ((await params).view !== "home") notFound();
  return <Browse parts={[]} query={{}} u={null} />;
}
