export default function Loading() {
  return (
    <main className="animate-pulse motion-reduce:animate-none">
      <div className="hero" />
      <div className="gridVideos mt-10">
        {[1, 2, 3].map((i) => (
          <div className="thumb" key={i} />
        ))}
      </div>
    </main>
  );
}
