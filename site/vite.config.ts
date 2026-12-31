import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

// The packages are read from their source, not their unbuilt dist: relative imports here, which
// run in Node while Vite builds, and an alias for the app's own imports of effect-ui.
import { themeModeScript } from "../effect-ui/src/preferences.ts";
import { shareCards } from "../og/src/vite.ts";
import { cardSpecimens } from "./src/cards.ts";
import { SITE_URL, sectionCards, sectionPages } from "./section-pages.ts";
import { terminalSpecimensModule } from "./terminal-specimens.ts";

const effectUiSource = fileURLToPath(new URL("../effect-ui/src/", import.meta.url));

/** Paints the stored colour mode before first paint, with the key `src/App.ts` saves under. */
const themeMode = (): Plugin => ({
  name: "ui-site:theme-mode",
  transformIndexHtml: () => [
    { tag: "script", children: themeModeScript(), injectTo: "head-prepend" },
  ],
});

export default defineConfig({
  base: "/",
  plugins: [
    tailwindcss(),
    themeMode(),
    terminalSpecimensModule(),
    sectionPages(),
    shareCards({
      site: { url: SITE_URL, name: "BRANDING" },
      night: true,
      pages: () => [...sectionCards, ...cardSpecimens.pages],
    }),
  ],
  resolve: {
    alias: [
      // effect-ui's modules, but not its stylesheet, which the package ships as it is.
      {
        find: /^@jfalava\/ui-effect-ui\/(?!layout\.css$)(.+)$/u,
        replacement: `${effectUiSource}$1.ts`,
      },
    ],
  },
  build: {
    // ui-brand's font subsets stay files, so a page loads only the ones it uses.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
  },
  server: { port: 5180, strictPort: false },
});
