# Prompts

[Prompts](https://prompts.signalco.io) is a library of short prompts for AI coding assistants. Pick a base, include other features, set constraints and copy the combined request. The browser keeps bookmarks on the device and drafts in the current page. No sign-in, model key or application database is needed.

## Local development

Run these commands from the web workspace with the pinned pnpm version.

```sh
pnpm install --frozen-lockfile --filter prompts...
pnpm --filter prompts dev
```

Open [localhost on port 4018](http://localhost:4018). To test a production build, stop the development server and run the following.

```sh
pnpm --filter prompts lint
pnpm --filter prompts build
pnpm --filter prompts exec playwright install chromium
pnpm --filter prompts test
```

Set `PROMPTS_BASE_URL` to test an existing deployment. Tests use an isolated browser context with simulated clipboard writes.

## Catalog and agents

The site and downloadable [catalog](https://prompts.signalco.io/prompts.json) use the same file in `public`. Keep IDs stable for bookmarks and deep links. Set the first tag to the primary role. Connect options through `parentIds`, record incompatible IDs in both directions and use `suggestedBaseIds` to highlight related bases. The curated combinations and search aliases are in `lib/browse.json`.

A [short guide for agents](https://prompts.signalco.io/llms.txt) describes the format. The app uses shadcn's ui-sdk-vega registry with UI SDK for React. In browsers with WebMCP, the client registers UI SDK snapshot, query and act tools. The app asks before an agent changes bookmarks or copies text.

## Publishing

The Signalco team owns the `signalco-prompts` Vercel project. Its root directory is `web/apps/prompts`. Build from the repository root using the existing Vercel workflow. Only the production branch publishes automatically to the public domain.

The [mark](public/mark.svg), [wordmark](public/wordmark.svg), [app icon](public/icon-512.png) and [social preview](public/social.png) live in the public directory.
