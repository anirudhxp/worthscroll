import { CardSkeletons } from "./skeletons";

export default function Loading() {
  return (
    <main role="status" aria-label="Loading videos">
      <div className="pickHeading" aria-hidden="true">
        <div className="skeletonLine h-6 w-44" />
      </div>
      <div className="pickTrack" aria-hidden="true">
        {[0, 1].map((i) => (
          <div className="slide" key={i}>
            <div className="thumb skeletonHero" />
            <div className="cardInfo">
              <div className="avatar skeletonLine" />
              <div className="grid flex-1 gap-2.5 pt-0.5">
                <div className="skeletonLine h-5 w-10/12" />
                <div className="skeletonLine w-2/5" />
              </div>
            </div>
          </div>
        ))}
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
