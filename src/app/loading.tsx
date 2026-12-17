import { CardSkeletons } from "./skeletons";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading videos">
      <div className="hero skeletonHero" aria-hidden="true">
        <div className="feature">
          <div className="skeletonLine w-32" />
          <div className="skeletonLine skeletonHeadline" />
          <div className="skeletonLine w-1/2" />
          <div className="skeletonLine mt-3 h-11 w-36" />
        </div>
      </div>
      <div className="sectionTitle" aria-hidden="true">
        <div className="skeletonLine h-6 w-44" />
      </div>
      <div className="gridVideos">
        <CardSkeletons />
      </div>
    </main>
  );
}
