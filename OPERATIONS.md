# Running WorthScroll

[Back to the README](README.md)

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
- Review the creator, select approved and save. Check the individual video on YouTube, including its format, authorship, source, accuracy, packaging, sponsorships and suitability. Choose a category and matching tags, confirm individual review and approve. The Featured checkbox adds an approved video to the Featured page in the sidebar. Creator featuring only changes creator order.
- Explicit Shorts URLs are rejected. Duration does not establish format. Editors must check standard watch links manually. Region restrictions, age ratings, processing failures, private or unavailable videos and disabled embedding prevent listing. YouTube can still restrict individual playback.
- Bulk decisions process up to 50 videos sequentially. Only individually reviewed videos qualify for bulk approval. If an update fails, reload and check earlier changes before retrying. Removal requires typing REMOVE. Archive when reversibility matters.
- Review submissions and reports in their queues. Save private notes and a decision. The dashboard shows recently modified records, not a permanent audit trail. Check quota through Settings. Keep at least one homepage section enabled.
- In Studio → Categories, choose an icon by topic, search by name or paste a supported Phosphor class such as `ph-cooking-pot`. The dice beside the field previews a random icon. Save changes to apply it. The sidebar dice opens a different active category using the existing navigation links.
- In Studio → Settings → Homepage banner, edit the message, button text and destination. Use `/submit` for recommendations or an HTTPS link for an external campaign. Uncheck **Show on homepage** and save to turn it off. Dismissal lasts until local midnight in the visitor’s browser, including if the message changes that day. The banner shares the existing public settings row.

## Import a course

Open **Studio → Videos → Import a playlist**. Paste a public YouTube playlist URL and preview it. You can also use a watch link containing `list=`. Use the playlist panel for a course and the single import field for one video.

1. Open each lesson on YouTube. Uncheck anything you cannot verify, including Shorts. Select an active category and confirm that you have reviewed every selected video.
2. Import once and keep the tab open. Studio reads up to 50 entries per preview request and processes up to 25 selected videos per import request. Existing videos keep their status, category and tags. New videos are reviewed drafts. Missing creators are pending. Unavailable or restricted entries are skipped. If interrupted, preview again and retry with the same selection. Completed writes are retained.
3. Before leaving, optionally enter a course title and save the public link. Copy it or put it in the homepage banner. Saving again for the same YouTube playlist replaces that link’s title and order. Links support up to 3,000 unique lessons. The snapshot does not follow later changes on YouTube.
4. Approve creators, then publish reviewed videos individually or with Bulk moderation. The title appears immediately in the public Playlists directory but only approved, available lessons from approved creators in active categories appear. A page can be short or empty while lessons are pending. A signed-in admin can remove the link from the course page without deleting any videos.

Ordered links use separate `pl-` rows in the existing settings table. The site settings row remains `public`. Set `SUPPORT_EMAIL` to an address you intend to publish for private inquiries. Review the privacy and terms pages against your deployment before launch.

## Appwrite Sites and scheduling

Use [Appwrite Sites](https://appwrite.io/docs/products/sites/quick-start/nextjs) with a connected repository, root directory, Next.js SSR adapter, Node 24, install command `npm ci --include=dev`, build command `npm run build`, output `./.next` and default start command. Alternatively, to create an empty site with these settings, supply a temporary APPWRITE_SITE_KEY with sites.write and run `node --env-file=.env.local scripts/site.mjs` once. Revoke that key. Connect your repository to the site and configure the runtime variables above before deploying. Do not upload .env.local. Set SITE_URL to https://worthscroll.app, add the custom domain and apply the DNS records shown in the console. Use separate projects and origins for staging.

Deploy `functions/refresh` as a Node 24 Appwrite Function with entrypoint `main.js`, no dependencies, no public execute access, and daily UTC schedule `15 3 * * *`. Supply only SITE_URL and SYNC_SECRET matching the site. It sends a bearer-authenticated POST to /api. Check its execution logs after deployment. The sync checkbox enables scheduled processing. The manual refresh button processes due records even when scheduling is disabled.

Each refresh processes up to 50 overdue videos and 50 overdue channels, oldest first, once they are 14 days old. Increase the run frequency if the backlog grows. Missing records have stale descriptions and artwork cleared. Schedule retries and monitor failures so metadata is refreshed or removed within the [YouTube developer policy](https://developers.google.com/youtube/terms/developer-policies) window. If refresh is interrupted, rerun it. Do not leave sync disabled with stale records. See [videos.list](https://developers.google.com/youtube/v3/docs/videos/list), [channels.list](https://developers.google.com/youtube/v3/docs/channels/list) and the [IFrame API](https://developers.google.com/youtube/iframe_api_reference).

## Storage and operation

The nine tables are defined in scripts/setup.mjs. Categories and tags use stable slugs. Channels and videos retain external IDs with hashed row IDs. User profiles use the authenticated account ID. Collections are capped at 300 entries. The profile's history array stores the 50 most recently played distinct video IDs, newest first. Playback updates are version-checked and consecutive repeats skip the write. Profiles and recent IDs are cached in memory for up to 60 seconds per server instance. Session checks remain live. Preferences use a SHA-256 revision and writes to existing preferences and collections check the row timestamp. No playback position is inferred. Submissions and reports have deterministic duplicate keys. Settings stores public display flags and scoring weights. All reads and writes go through the server. The API validates origin, input and ownership. Cookies are HTTP-only, same-site Lax and secure on HTTPS.

### Upgrading existing history

Add the optional column `user_profiles.history` as a varchar array with size 96 and no default, or rerun the setup script with provisioning credentials. Keep the original `watch_history` table. Existing profiles without an array read their previous history until playback saves the combined list. Only after the profile write succeeds does the app remove the corresponding per-video rows. That one-time cleanup consumes write operations. Back up existing data before rollout. Older builds cannot read the new array. If the column is unavailable, the app continues using the per-video rows.

## Public feed and cache behavior

Guest navigation on home, Explore, Featured, playlists, category, search, creators and watch uses regular HTML links and a small deferred script. The server renders the same BrowseView used for signed-in pages. No session data goes to the static renderer. Account, Studio and signed-in browsing retain the Next.js client. The npm build and dev commands compile guest assets before Next starts. Rerun the dev command after editing shared views, guest assets or CSS. Only the two public reader assets are served to the browser. The build checks a 4 KiB gzip budget for the guest script.

Guest requests to / are rewritten to /landing/home. The page is generated at build time when APPWRITE_ENDPOINT, APPWRITE_PROJECT and APPWRITE_KEY are available, or on first visit with runtime-only credentials. Keep the build and runtime project and keys consistent. The guest page uses a 30-minute revalidation interval. Requests with the ws cookie stay dynamic and private. Verify cookie routing, cache hits and regeneration after moderation on the deployed adapter before enabling a separate CDN.

Home, unfiltered Explore, Featured, category and creator feeds load 12 cards at a time. GET /api/feed accepts a signed cursor and returns public card fields only. Scrolling into the button triggers loading, with a manual fallback. Home, unfiltered Explore and watch recommendations share the first recent window. Featured uses a separate filtered feed that loads only on demand. The per-process snapshot and navigation cache last 60 seconds in front of the longer public cache. Each cold batch requests one lookahead and matching approved creators. Up to three bounded windows can fill gaps left by disabled categories or archived creators. Guests see shuffled recommendations on watch pages and a chronological Recently added feed on the homepage. Personalized ranking uses a smaller shared selection, so older likes may have less influence and heavy viewers may see fewer suggestions. Imports store original descriptions on the video and channel rows. Detail pages read those on demand.

Public data revalidates on demand after 30 minutes by default. Moderation, taxonomy, public settings and metadata refresh invalidate the catalog and guest page. A warm cache avoids repeated table reads. Server restarts, independent replicas and cache eviction can cause earlier misses. Search and the creator directory request 12 results plus one lookahead. Search applies up to eight terms in Appwrite and scores relevance within the current page. Creator name matching considers up to 24 matching names. The directory searches all approved creators directly, including those without a current video. Library pages request at most 12 IDs from the authenticated profile or history, restore the original ordering, and cache public card fields in process for 60 seconds. Missing or archived records may leave short pages. The navigation query selects up to 100 active categories. Account options come from up to 300 active tags plus existing selections.

Studio lists use server filters and 12-row pages. Overview counters use database totals and the activity panel reads only the newest eight records per table.

### Optional shared cache

Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in the server environment to enable shared Redis caching of public feed batches, search results and directory pages. Use a dedicated trusted database with eviction enabled. Never put credentials in client variables or commit them. Leave both unset for Next-only caching. Redis entries expire after 30 minutes and use a generation key for invalidation. With Redis enabled the local public listing cache revalidates after 60 seconds. Reads fall back to Appwrite if Redis is unavailable. Values over 512 KiB bypass Redis storage. Session, profile, history and raw detail queries stay outside Redis. Monitor command counts and cache hit rates before assuming savings.

Before scaling, measure cache size, review query plans and consider a dedicated full-text index. Per-process rate limits need a trusted proxy that overwrites forwarded IP headers and shared edge limits across replicas. Profile saves check the row version and preferences also check a content hash. Back up the database before schema changes. Monitor account deletion failures and retry incomplete cleanup.

Scoring in src/lib/model.ts adds configurable weights for follows, likes, interests, related tags, recent categories, featured videos and discovery. Dismissals and watched items are excluded from personal suggestions. Users can disable personalization, reset it or clear history. Reset keeps saved items and display preferences. The app retains the original YouTube descriptions.

## Verification

```sh
npm run lint
npm run build
npm test
```

Tests use installed Chrome and free ports 3128–3130. They run the production build in preview mode and against a local HTTP fixture for the Appwrite SDK. Screenshots go to ignored test-results/. The fixture does not verify real service permissions, SMTP, YouTube quota or deployment.

Before launch, test with two real staging accounts and an editor. Confirm direct table access is denied, recovery and verification links work, a pending import stays hidden, a published video embeds, creator links survive, history is private, reports can be resolved, deletion removes personal rows and sync succeeds. Review policy text, contact details and local consent requirements before opening registration.

## Contributing and license

[Repository](https://github.com/anirudhxp/worthscroll). Include tests with behavioral changes. Keep review decisions with people. The original code uses the MIT license. Third-party content retains its own rights. The original [Unsplash landscape](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=85) is included in the repository. YouTube hosts thumbnail and video content.
