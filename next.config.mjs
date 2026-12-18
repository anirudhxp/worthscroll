/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  async headers() {
    return ["/reader.js", "/reader.css", "/icon.svg"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    }));
  },
  async rewrites() {
    return {
      beforeFiles: [
        "/",
        "/watch/:id",
        "/playlist/:id",
        "/category/:id",
        "/creator/:id",
        "/explore",
        "/featured",
        "/playlists",
        "/creators",
        "/search",
      ].map((source) => ({
        source,
        missing: [
          { type: "cookie", key: "ws" },
          { type: "header", key: "rsc" },
        ],
        destination: source === "/" ? "/landing/home" : "/reader" + source,
      })),
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
