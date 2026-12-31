# @jfalava/ui-og

jfalava's share cards (OG images): 1200 × 630 JPEGs in the brand, for any site, whatever framework
renders its pages. Atlas Day sets the section, title and description on sand-coloured paper.
Atlas Night uses dark paper and a gold title. Both show a brass sun over engraved dunes beside
the site's name.

The sky is seeded from the page's address, so every page gets its own card and every build draws
the same one: social sites cache a card when it is first shared.

Crawlers don't run JavaScript, so a card is a file a build script writes or a server route returns,
never a component. The package uses no UI framework and no native addons:
[`@jfalava/og`](https://github.com/jfalava/og.blood) draws the card in WebAssembly, on Node, Bun or
Cloudflare Workers. The default renderer loads only Atlas Day, including in a Worker.

`@jfalava/og` knows nothing about the brand. `scripts/card.ts` has the card's design, takes its
colours and fonts from `@jfalava/ui-brand`, and bakes them into `card.bin` and `night.bin`.
Tests and builds bake both files again. Run `bun run bake` to do it by hand.

```ts
import { createShareCards } from "@jfalava/ui-og";

const draw = createShareCards({ url: "https://clanka.jfa.dev", name: "CLANKA" });

const card = draw({
  path: "/souls/traits/",
  title: "Traits and persona changes",
  section: "Souls",
  description: "What a soul.md holds, what each trait does, and what happens when you edit it.",
});
```

`draw` returns the JPEG's bytes: write them to a file, or return `new Response(card, { headers:
{ "Content-Type": "image/jpeg" } })` from a route. The panel shows the site's name followed by
"by JFA"; pass `byline` to change that text, or `byline: false` for the name alone.

A site that is one part of a larger one, such as an app on jfa.dev, sets `home: "JFA.dev"`. Its own
card, at its root path (`/`, or `/docs/` for `https://jfa.dev/docs`), is then titled with `name`,
whatever `title` says, and its panel shows `home` alone; its pages' cards are unchanged. Sites that
stand on their own, such as the Nimbus docs sites, leave it unset.

## In a Vite app

`@jfalava/ui-og/vite` draws the cards during `vite build` and emits them with the client's assets,
at `<base>og/<path>.jpg`, so any Vite app (React, Solid, TanStack Start and so on) serves them as
static files. The app lists its pages, with paths relative to `base` as its router sees them;
`cardFile(path)`, from the dependency-free `@jfalava/ui-og/paths`, gives the file to put in each page's `og:image`. The dev server draws no cards.

Set `night: true` alongside `site` and `pages` to also emit `og/night/<path>.jpg`. Reserve
`og/night/` for these images. Use `cardFile(path, "night")` with the original page path.
For example, Branding serves `/colors` and `/night/colors` with the same content, but each
has its own `og:url` and one `og:image`. Social apps can't reliably select a card by theme.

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
// a route's head: /docs/og/index.jpg
import { cardFile } from "@jfalava/ui-og/paths";

const ogImage = `https://jfa.dev/docs/${cardFile("/")}`;
```

## In a Nimbus docs site

```ts
// src/pages/og/_card.ts
import { createShareCards } from "@jfalava/ui-og";
import { config } from "virtual:nimbus/config";

export const drawCard = createShareCards({ url: config.site, name: "CLANKA" });
```

```ts
// src/pages/og/[...slug].ts
import { getOgImagePages, getPageSection } from "@cloudflare/nimbus-docs/runtime";
import type { APIRoute, GetStaticPaths } from "astro";
import { drawCard } from "./_card";

export const prerender = true;

export const getStaticPaths = (async () =>
  // Nimbus names each card `.png`.
  Object.entries(await getOgImagePages()).map(([slug, page]) => ({
    params: { slug: slug.replace(/\.png$/, ".jpg") },
    props: { page },
  }))) satisfies GetStaticPaths;

type Page = Awaited<ReturnType<typeof getOgImagePages>>[string];

export const GET: APIRoute<{ page: Page }> = async ({ props: { page } }) =>
  new Response(
    drawCard({
      path: page.url,
      title: page.title,
      section: await getPageSection(page),
      description: page.description,
    }),
    { headers: { "Content-Type": "image/jpeg" } },
  );
```
