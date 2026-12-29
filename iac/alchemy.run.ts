import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";

/**
 * Branding, site/, at ui.jfa.dev: its build served as static assets by one Worker with no code of
 * its own. Deploys run on Workers Builds (`bun run ci:deploy` at the root).
 */
export const Branding = Cloudflare.Website.StaticSite("Branding", {
  name: "jfalava-ui-branding",
  cwd: "../site",
  command: "bun run build",
  outdir: "dist",
  domain: "ui.jfa.dev",
  workersDev: false,
  compatibility: { date: "2026-12-01" },
  assets: {
    // /cards serves cards.html, as Cloudflare does by default; any other path gets 404.html.
    notFoundHandling: "404-page",
    // Vite fingerprints every file under assets/, so a browser keeps each one for good.
    headers: "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n",
  },
});

export default Alchemy.Stack(
  "JfalavaUi",
  { providers: Cloudflare.providers(), state: Cloudflare.state() },
  Effect.gen(function* () {
    const branding = yield* Branding;
    return { url: branding.url };
  }),
);
