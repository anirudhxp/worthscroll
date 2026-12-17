import { CardSkeletons } from "./skeletons";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading videos">
      <div className="sectionTitle" aria-hidden="true">
        <div className="skeletonLine h-6 w-44" />
      </div>
      <div className="gridVideos">
        <CardSkeletons />
      </div>
    </main>
  );
}
