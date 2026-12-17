export function CardSkeletons() {
  return [0, 1, 2, 3].map((index) => (
    <div key={index} className="skeletonCard" aria-hidden="true">
      <div className="thumb" />
      <div className="cardInfo">
        <div className="avatar" />
        <div className="grid flex-1 gap-2.5 pt-0.5">
          <div className="skeletonLine h-4 w-11/12" />
          <div className="skeletonLine w-2/5" />
          <div className="skeletonLine w-3/5" />
        </div>
      </div>
    </div>
  ));
}
