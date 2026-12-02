# @jfalava/ui-og

jfalava's share cards (OG images): 1200 × 630 PNGs in the brand, for any site, whatever framework
renders its pages. The page's section, title and description sit on paper on the left; a panel of
blurred brand colours sits on the right, behind a wave edge, with the site's name.

The panel is seeded from the page's address, so every page gets its own card and every build draws
the same one: social sites cache a card when it is first shared.

Crawlers don't run JavaScript, so a card is a file a build script writes or a server route returns,
never a component. The package uses no UI framework; Satori lays the card out and resvg rasterizes
it. resvg here is the native Node addon, so cards are drawn on Node or Bun, at build time or in a
Node server, not inside a Cloudflare Worker.

```ts
import { createShareCards } from "@jfalava/ui-og";

const draw = await createShareCards({ url: "https://clanka.jfa.dev", name: "CLANKA" });

const png = await draw({
  path: "/souls/traits/",
  title: "Traits and persona changes",
  section: "Souls",
  description: "What a soul.md holds, what each trait does, and what happens when you edit it.",
});
```

`draw` returns the PNG's bytes: write them to a file, or return `new Response(png, { headers:
{ "Content-Type": "image/png" } })` from a route. The panel shows the site's name followed by
"by JFA"; pass `byline` to change that text, or `byline: false` for the name alone.

A site that is one part of a larger one, such as an app on jfa.dev, sets `home: "JFA.dev"`. Its own
card, at its root path (`/`, or `/docs/` for `https://jfa.dev/docs`), is then titled with `name`,
whatever `title` says, and its panel shows `home` alone; its pages' cards are unchanged. Sites that
stand on their own, such as the Nimbus docs sites, leave it unset.

## In a Vite app

`@jfalava/ui-og/vite` draws the cards during `vite build` and emits them with the client's assets,
at `<base>og/<path>.png`, so any Vite app (React, Solid, TanStack Start and so on) serves them as
static files. The app lists its pages, with paths relative to `base` as its router sees them;
`cardFile(path)`, from the dependency-free `@jfalava/ui-og/paths`, gives the file to put in each page's `og:image`. The dev server draws no cards.

```ts
// vite.config.ts
import { shareCards } from "@jfalava/ui-og/vite";

export default defineConfig({
  base: "/docs/",
  plugins: [
    shareCards({
      site: { url: "https://jfa.dev", name: "DOCS" },
      pages: async () => [{ path: "/", title: "Docs", description: "Everything on jfa.dev." }],
    }),
  ],
});
```

```ts
// a route's head: /docs/og/index.png
import { cardFile } from "@jfalava/ui-og/paths";

const ogImage = `https://jfa.dev/docs/${cardFile("/")}`;
```

## In a Nimbus docs site

```ts
// src/pages/og/_card.ts
import { createShareCards } from "@jfalava/ui-og";
import { config } from "virtual:nimbus/config";

export const drawCard = await createShareCards({ url: config.site, name: "CLANKA" });
```

```ts
// src/pages/og/[...slug].ts
import { getOgImagePages, getPageSection } from "@cloudflare/nimbus-docs/runtime";
import type { APIRoute, GetStaticPaths } from "astro";
import { drawCard } from "./_card";

export const prerender = true;

export const getStaticPaths = (async () =>
  Object.entries(await getOgImagePages()).map(([slug, page]) => ({
    params: { slug },
    props: { page },
  }))) satisfies GetStaticPaths;

type Page = Awaited<ReturnType<typeof getOgImagePages>>[string];

export const GET: APIRoute<{ page: Page }> = async ({ props: { page } }) =>
  new Response(
    await drawCard({
      path: page.url,
      title: page.title,
      section: await getPageSection(page),
      description: page.description,
    }),
    { headers: { "Content-Type": "image/png" } },
  );
```
