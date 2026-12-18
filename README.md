# WorthScroll

**Handpicked by humans. Worth your time.**

WorthScroll is an independent collection of YouTube videos. One person reviews each selection. Anyone can suggest the next one.

Browse without signing in. Search by topic, title or creator, explore featured videos, or follow a course in lesson order. An account lets you save videos, follow creators and get recommendations from the collection.

## Try it locally

Use Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no Appwrite credentials, the site runs a read-only sample catalog. The videos are real, but the sample metadata is illustrative. Accounts, submissions and Studio need a connected project.

## Run your own collection

WorthScroll uses Next.js, TypeScript, Appwrite and the YouTube Data API. YouTube hosts playback.

- [Connect Appwrite and create an admin](OPERATIONS.md#connect-a-project)
- [Publish your first video](OPERATIONS.md#first-publication)
- [Import a reviewed playlist](OPERATIONS.md#import-a-course)
- [Deploy and schedule metadata refreshes](OPERATIONS.md#appwrite-sites-and-scheduling)
- [Run the checks](OPERATIONS.md#verification)

## Help out

Suggest a video through **Submit a video** and tell me who it would help. Use **Report video** on a watch page if something needs another look. For software issues, [open a GitHub issue](https://github.com/anirudhxp/worthscroll/issues) without sharing personal data or credentials.

The code is [MIT licensed](LICENSE). Videos and artwork belong to their respective rights holders.
