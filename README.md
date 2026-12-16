# WorthScroll

Made by humans. Worth your time.

Free video discovery built with Next.js App Router, TypeScript, Tailwind CSS, Geist, Phosphor, Appwrite TablesDB and YouTube Data API v3. The official YouTube player handles playback. WorthScroll has no playback queue, subscription fee or ad system.

## Local preview

Use Node.js 24 or newer and npm. From this directory run

```sh
npm ci
npm run dev
```

Open [localhost](http://localhost:3000). With no Appwrite configuration and a local or unset SITE_URL, the server uses a read-only sample catalog. It has real YouTube links with illustrative dates, runtimes, categories, initials and featured choices. It has no human reviews or copied descriptions. Availability can vary. Images and playback require internet access. Writes return 503. Sample data never seeds the database. Keep this mode local.

## Connect a project

1. Create an Appwrite Cloud project. Add a Web platform with hostname `localhost` and another for `worthscroll.app` when deploying. Enable email/password authentication and configure email delivery for verification and password recovery. Test both links with your own mailbox.
2. Copy `.env.example` to `.env.local`. Set APPWRITE_ENDPOINT to the regional endpoint including `/v1`, APPWRITE_PROJECT to the project ID and APPWRITE_DATABASE to a dedicated database ID. SITE_URL must exactly match the browser origin without a trailing slash. Use HTTPS on the public site.
3. For provisioning only, set APPWRITE_KEY to a temporary key with read and write scopes for databases, tables, columns and indexes. Run `npm run setup`. The script creates missing resources, waits for indexes and columns, and refuses tables with public/team permissions or row security enabled. It does not delete or migrate existing data. Use a fresh database and review existing column types and indexes before rerunning on a modified schema.
4. Revoke the provisioning key. Set APPWRITE_KEY to a separate runtime key with `rows.read`, `rows.write`, `sessions.write`, `users.read` and `users.write`. Keep it server-side. Do not give clients direct table permissions. Use a dedicated Appwrite project because user deletion removes the Appwrite identity.
5. Enable YouTube Data API v3 in Google Cloud, create a key restricted to that API and set YOUTUBE_KEY. Restrict source IPs if you have stable server egress. Generate a random SYNC_SECRET, for example with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Never prefix secrets with NEXT_PUBLIC_ or put them in a deployment archive.
6. Restart Next.js. Register at /register and verify your email. In Appwrite Console add the exact label `admin` to the verified editor's user. Refresh /admin. The server checks verification and labels on every administrative request. No default administrator exists.

See [Appwrite server sessions](https://appwrite.io/docs/products/auth/server-side-rendering), [key scopes](https://appwrite.io/docs/advanced/security/api-keys), [TablesDB](https://appwrite.io/docs/references/cloud/server-nodejs/tablesDB) and [Next.js cookies](https://nextjs.org/docs/app/api-reference/functions/cookies).

## First publication

- In Categories create an active category, choose an icon and assign its numeric position. Create tags in that category. Names generate stable slugs. Rename without changing the slug. Unchecking Active archives an entry. Archiving a category hides its videos.
- Import a public HTTPS watch, youtu.be, channel ID or @handle URL. A video import also creates its creator as a draft when missing. Channels → Browse uploads lists individual imports. Submissions can also be imported from the queue. Accepting a submission never publishes it.
- Review the creator, write the editorial introduction, select approved and save. Check the individual video on YouTube, including its format, authorship, source, accuracy, packaging, sponsorships and suitability. Write the editorial note, choose a category and matching tags, confirm individual review and approve. The Featured checkbox controls homepage picks. Creator featuring only changes creator order.
- Explicit Shorts URLs are rejected. Duration does not establish format. Editors must check standard watch links manually. Region restrictions, age ratings, processing failures, private or unavailable videos and disabled embedding prevent listing. YouTube can still restrict individual playback.
- Bulk decisions process up to 50 videos sequentially. Only individually reviewed videos qualify for bulk approval. If an update fails, reload and check earlier changes before retrying. Removal requires typing REMOVE. Archive when reversibility matters.
- Review submissions and reports in their queues. Save private notes and a decision. The dashboard shows recently modified records, not a permanent audit trail. Check quota through Settings. Keep at least one homepage section enabled.

## Appwrite Sites and scheduling

Use [Appwrite Sites](https://appwrite.io/docs/products/sites/quick-start/nextjs) with a connected repository, root directory, Next.js SSR adapter, Node 24, install command `npm ci --include=dev`, build command `npm run build`, output `./.next` and default start command. Alternatively, to create an empty site with these settings, supply a temporary APPWRITE_SITE_KEY with sites.write and run `node --env-file=.env.local scripts/site.mjs` once. Revoke that key. Connect your repository to the site and configure the runtime variables above before deploying. Do not upload .env.local. Set SITE_URL to https://worthscroll.app, add the custom domain and apply the DNS records shown in the console. Use separate projects and origins for staging.

Deploy `functions/refresh` as a Node 24 Appwrite Function with entrypoint `main.js`, no dependencies, no public execute access, and daily UTC schedule `15 3 * * *`. Supply only SITE_URL and SYNC_SECRET matching the site. It sends a bearer-authenticated POST to /api. Check its execution logs after deployment. The sync checkbox enables scheduled processing. The manual refresh button processes due records even when scheduling is disabled.

Metadata older than 14 days is requested in batches of up to 50. Missing records have stale descriptions and artwork cleared. Schedule retries and monitor failures so metadata is refreshed or removed within the [YouTube developer policy](https://developers.google.com/youtube/terms/developer-policies) window. If refresh is interrupted, rerun it. Do not leave sync disabled with stale records. See [videos.list](https://developers.google.com/youtube/v3/docs/videos/list), [channels.list](https://developers.google.com/youtube/v3/docs/channels/list) and the [IFrame API](https://developers.google.com/youtube/iframe_api_reference).

## Storage and operation

The nine tables are defined in scripts/setup.mjs. Categories and tags use stable slugs. Channels and videos retain external IDs with hashed row IDs. User profiles use the authenticated account ID. Each array is capped at 300 entries. Watch history uses one row per user and video, updated on actual playing state. No playback position is inferred. Submissions and reports have deterministic duplicate keys. Settings stores public display flags and scoring weights. All reads and writes go through the server. The API validates origin, input and ownership. Cookies are HTTP-only, same-site Lax and secure on HTTPS.

The server caches the approved catalog projection for two minutes and invalidates it on moderation. Descriptions load on detail pages. Database reads use cursor pages of 100. Search and recommendations run in memory over the projected catalog. The UI adds 12 results per click. This targets a small catalog. Before scaling, measure cache size, move search to indexed queries, paginate admin queues and bound background jobs. Per-process rate limits need a trusted proxy that overwrites forwarded IP headers and shared edge limits across replicas. Concurrent profile changes are last-write-wins. Back up the database before schema changes. Monitor account deletion failures and retry incomplete cleanup.

Scoring in src/lib/model.ts adds configurable weights for follows, likes, interests, related tags, recent categories, editorial features and discovery. Dismissals and watched items are excluded from personal suggestions. Users can disable personalization, reset it or clear history. Reset keeps saved items and display preferences. The app never generates editorial descriptions.

## Verification

```sh
npm run lint
npm run build
npm test
```

Tests use installed Chrome and free ports 3128–3130. They run the production build in preview mode and against a local HTTP fixture for the Appwrite SDK. Screenshots go to ignored test-results/. The fixture does not verify real service permissions, SMTP, YouTube quota or deployment.

Before launch, test with two real staging accounts and an editor. Confirm direct table access is denied, recovery and verification links work, a pending import stays hidden, a published video embeds, creator links survive, history is private, reports can be resolved, deletion removes personal rows and sync succeeds. Review policy text, contact details and local consent requirements before opening registration.

## Contributing and license

[Repository](https://github.com/anirudhxp/worthscroll). Include tests with behavioral changes. Keep editorial decisions with people. The original code uses the MIT license. Third-party content retains its own rights. The local preview uses this [Unsplash landscape](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=85). YouTube hosts thumbnail and video content.
