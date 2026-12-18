/**
 * The share cards the Cards section shows, which `vite.config.ts` draws with og/ during
 * `vite build` beside the site's own card. Plain data, so the config and the page share it.
 */
export const cardSpecimens = {
  site: "jfalava's brand and the UI built on it, for the web, terminals and share cards.",
  pages: [
    {
      path: "/cards/page",
      title: "Weekend groceries",
      section: "Lists",
      description: "A page card: the section joins the crumb, and the description takes two lines.",
    },
    {
      path: "/cards/long-title",
      title: "Shared shopping lists that friends tick off together, live",
      description: "Long titles shrink to fit three lines.",
    },
  ],
};
