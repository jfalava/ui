import { Schema } from "effect";

/** This repository's packages, as the Omnibar and Ledger demos list them. */

export const Stack = Schema.Literals(["web", "terminal", "native"]);
export type Stack = typeof Stack.Type;

export const stackLabels: Record<Stack, string> = {
  web: "Web",
  terminal: "Terminal",
  native: "Native",
};

export type Package = Readonly<{
  name: string;
  folder: string;
  stack: Stack;
  registry: "npm" | "crates.io" | "git";
  summary: string;
}>;

export const packages: ReadonlyArray<Package> = [
  {
    name: "@jfalava/ui-brand",
    folder: "brand",
    stack: "web",
    registry: "npm",
    summary: "Tokens, fonts and type roles",
  },
  {
    name: "@jfalava/ui-effect-ui",
    folder: "effect-ui",
    stack: "web",
    registry: "npm",
    summary: "Unstyled Effect UI blocks",
  },
  {
    name: "@jfalava/ui-look",
    folder: "look",
    stack: "web",
    registry: "npm",
    summary: "The blocks' look",
  },
  {
    name: "@jfalava/ui-og",
    folder: "og",
    stack: "web",
    registry: "npm",
    summary: "Share cards",
  },
  {
    name: "@jfalava/ui-astro",
    folder: "astro",
    stack: "web",
    registry: "npm",
    summary: "Nimbus docs for Astro",
  },
  {
    name: "@jfalava/ui-effect-cli",
    folder: "effect-cli",
    stack: "terminal",
    registry: "npm",
    summary: "Terminal UI for Effect CLIs",
  },
  {
    name: "jfalava-ui-clap",
    folder: "clap",
    stack: "terminal",
    registry: "crates.io",
    summary: "Terminal UI for clap CLIs",
  },
  {
    name: "jfalava-ui-rune",
    folder: "rune",
    stack: "native",
    registry: "git",
    summary: "The brand for Rune apps",
  },
];
