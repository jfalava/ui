# @jfalava/ui-astro

The UI components of [Nimbus](https://nimbus-docs.com), Cloudflare's Astro docs starter, with
jfalava's brand, for docs sites built on `@cloudflare/nimbus-docs`.

- `nimbus/` is the starter's `src/components/ui/`, `src/lib/` helpers and `src/styles/` from the
  tag in `nimbus/upstream.json`, unchanged except that its `@/` imports are relative. It is
  Cloudflare's code (MIT, `nimbus/LICENSE`), so it is not linted or formatted here.
- `theme.css` imports Tailwind, Nimbus's theme and prose styles and `@jfalava/ui-brand`'s fonts and
  tokens, then maps Nimbus's `--nb-*` tokens onto the brand's `--jfa-*` ones. jfa.dev is the canon:
  page and section titles follow its `type-page-title` and `type-section-title`.
- Paper and Charcoal grain cover `main#main-content`, its cards, code blocks and pagination,
  and the dialog panel. Keep the sidebar outside `main` so it stays flat.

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

## Upgrade Nimbus

```sh
bun run sync:nimbus                    # the newest templates-v* tag
bun run sync:nimbus templates-v0.9.1   # a given tag
```

The script replaces `nimbus/` with that tag's files. Review the diff, check that `theme.css` still
names tokens Nimbus declares (`bun run test` fails otherwise), and build a site against it.
