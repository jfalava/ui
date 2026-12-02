# @jfalava/ui-astro

The UI components of [Nimbus](https://nimbus-docs.com), Cloudflare's Astro docs starter, with
jfalava's brand, for docs sites built on `@cloudflare/nimbus-docs`.

- `nimbus/` is the starter's `src/components/ui/`, `src/lib/` helpers and `src/styles/` from the
  tag in `nimbus/upstream.json`, unchanged except that its `@/` imports are relative. It is
  Cloudflare's code (MIT, `nimbus/LICENSE`), so it is not linted or formatted here.
- `theme.css` imports Tailwind, Nimbus's theme and prose styles and `@jfalava/ui-brand`'s fonts and
  tokens, then maps Nimbus's `--nb-*` tokens onto the brand's `--jfa-*` ones. jfa.dev is the canon:
  page and section titles follow its `type-page-title` and `type-section-title`.

## Use it in a Nimbus site

Replace the site's own copies: delete `src/components/ui/`, `src/lib/cn.ts`, `src/lib/variants.ts`,
`src/lib/shortcuts.ts` and `src/styles/`, then import from the package.

```astro
---
// src/layouts/BaseLayout.astro, in place of ../styles/globals.css and ../styles/prose.css
import "@jfalava/ui-astro/theme.css";
import { SearchDialog } from "@jfalava/ui-astro/ui/search";
---
```

| Import                                   | What                                              |
| ---------------------------------------- | ------------------------------------------------- |
| `@jfalava/ui-astro/theme.css`            | Tailwind, Nimbus's styles and the brand           |
| `@jfalava/ui-astro/ui/<name>`            | A component folder's exports, such as `ui/tabs`   |
| `@jfalava/ui-astro/components/ui/<file>` | One file, such as `ui/search/SearchTrigger.astro` |
| `@jfalava/ui-astro/lib/<name>`           | `cn`, `variants` and `shortcuts`                  |

The site keeps its layouts, `Header.astro` and pages, and needs `@cloudflare/nimbus-docs`, `astro`,
`tailwindcss` and `@iconify-json/ph`. `theme.css` tells Tailwind to scan the package, so no
`@source` is needed.

## Share cards

`@jfalava/ui-astro/og` draws each page's 1200 × 630 share card at build time with Nimbus's card
renderer: the section, title and description on paper, and a panel of blurred brand colours behind
a wave edge with the site's name. The panel is seeded from the page's address, so every page gets
its own card and every build draws the same one. The site needs `satori` and `@resvg/resvg-js`.

```ts
// src/pages/og/_card.ts
import { createShareCards } from "@jfalava/ui-astro/og";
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

## Upgrade Nimbus

```sh
bun run sync:nimbus                    # the newest templates-v* tag
bun run sync:nimbus templates-v0.9.1   # a given tag
```

The script replaces `nimbus/` with that tag's files. Review the diff, check that `theme.css` still
names tokens Nimbus declares (`bun run test` fails otherwise), and build a site against it.
