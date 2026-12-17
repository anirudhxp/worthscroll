// Shared by Next.js and the standalone guest renderer.
export default function NotFound() {
  return (
    <div role="main" className="missingPage">
      <h1>
        <span className="missingCode">404</span> Page not found
      </h1>
      <div className="row">
        {[
          ["/", "Back home"],
          ["/explore", "Explore videos"],
        ].map(([href, label]) => (
          <a
            key={href}
            className={href === "/" ? "btn primary" : "btn"}
            href={href}
          >
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}
