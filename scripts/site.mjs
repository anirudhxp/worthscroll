import { Client, Sites, Framework, BuildRuntime, Adapter } from "node-appwrite";
const { APPWRITE_ENDPOINT, APPWRITE_PROJECT, APPWRITE_SITE_KEY } = process.env;
if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT || !APPWRITE_SITE_KEY)
  throw Error("Supply the endpoint, project and a temporary APPWRITE_SITE_KEY");
const sites = new Sites(
  new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT)
    .setKey(APPWRITE_SITE_KEY),
);
const site = await sites.create({
  siteId: "worthscroll",
  name: "WorthScroll",
  framework: Framework.Nextjs,
  buildRuntime: BuildRuntime.Node24,
  adapter: Adapter.Ssr,
  installCommand: "npm ci --include=dev",
  buildCommand: "npm run build",
  outputDirectory: "./.next",
});
console.log(
  "Created site",
  site.$id,
  "Configure runtime variables and connect the repository before deploying.",
);
