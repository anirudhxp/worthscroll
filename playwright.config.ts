import { defineConfig } from "@playwright/test";
const local = "http://localhost:3128",
  integration = "http://localhost:3129";
const env = {
  APPWRITE_ENDPOINT: "",
  APPWRITE_KEY: "",
  APPWRITE_PROJECT: "",
  APPWRITE_DATABASE: "test",
  SITE_URL: local,
  SYNC_SECRET: "",
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
  YOUTUBE_KEY: "",
};
export default defineConfig({
  testDir: "tests",
  workers: 1,
  use: { baseURL: local, channel: "chrome" },
  webServer: [
    {
      command: "npm run start -- -H localhost -p 3128",
      url: local,
      timeout: 60000,
      env,
    },
    {
      command: "npm run start -- -H localhost -p 3129",
      url: integration + "/icon.svg",
      timeout: 60000,
      env: {
        ...env,
        SITE_URL: integration,
        APPWRITE_ENDPOINT: "http://127.0.0.1:3130/v1",
        APPWRITE_PROJECT: "fixture",
        APPWRITE_KEY: "test-key",
      },
    },
  ],
});
