import { build } from "esbuild";
import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Build the shared JSX as a server-only renderer without client hydration.
await mkdir("src/generated", { recursive: true });
const compiler = await compile(await readFile("src/app/globals.css", "utf8"), {
  base: resolve("src/app"),
  onDependency: () => {},
});
const scanner = new Scanner({
  sources: [
    {
      base: resolve("src"),
      pattern: "{app,guest}/**/*.{tsx,js}",
      negated: false,
    },
  ],
});
const css = optimize(compiler.build(scanner.scan()), { minify: true }).code;
const result = await build({
  entryPoints: ["src/guest/browser.js"],
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
});
const js = result.outputFiles[0].contents;
const size = gzipSync(js).length;
console.log("Guest JavaScript:", js.length, "bytes,", size, "gzip bytes");
if (size > 4096) throw Error("Guest script exceeded 4 KiB compressed");
const version = createHash("sha256")
  .update(css)
  .update(js)
  .digest("hex")
  .slice(0, 12);
await Promise.all([
  writeFile("public/reader.js", js),
  writeFile("public/reader.css", css),
  build({
    entryPoints: ["src/guest/render.tsx"],
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node20",
    jsx: "automatic",
    minify: true,
    legalComments: "none",
    outfile: "src/generated/reader.cjs",
    define: {
      "process.env.NODE_ENV": '"production"',
      ASSET_VERSION: JSON.stringify(version),
    },
  }),
]);
