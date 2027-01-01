import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

const packageRoot = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(path, "utf8");
const theme = read(join(packageRoot, "theme.css"));

const names = (css: string, pattern: RegExp) =>
  new Set([...css.matchAll(pattern)].map((match) => match[1] ?? ""));

const filesUnder = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => filesUnder(join(path, name)))
    : [path];

describe("theme.css", () => {
  it("reads only tokens @jfalava/ui-brand declares", () => {
    const require = createRequire(import.meta.url);
    const tokens =
      read(require.resolve("@jfalava/ui-brand/tokens.css")) +
      read(require.resolve("@jfalava/ui-brand/grain.css"));
    const declared = names(tokens, /^\s*(--jfa-[\w-]+):/gm);
    const missing = [...names(theme, /var\((--jfa-[\w-]+)\)/g)].filter(
      (name) => !declared.has(name),
    );
    expect(missing).toEqual([]);
  });

  // An upstream rename would otherwise leave the override setting a token nothing reads.
  it("overrides only tokens Nimbus's theme declares", () => {
    const declared = names(read(join(packageRoot, "nimbus/styles/globals.css")), /(--nb-[\w-]+):/g);
    const unknown = [...names(theme, /^\s*(--nb-[\w-]+):/gm)].filter((name) => !declared.has(name));
    expect(unknown).toEqual([]);
  });
});

describe("nimbus/", () => {
  // scripts/sync-nimbus.ts rewrites the starter's `@/` alias, which a package cannot resolve.
  it("imports its own files by relative paths that exist", () => {
    const sources = filesUnder(join(packageRoot, "nimbus")).filter((file) =>
      /\.(astro|ts)$/.test(file),
    );
    const resolves = (file: string, specifier: string) => {
      const target = join(dirname(file), specifier);
      return [target, `${target}.ts`, join(target, "index.ts")].some(
        (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
      );
    };
    const broken = sources.flatMap((file) =>
      [...read(file).matchAll(/(?:from|import)\s+["']((?:\.{1,2}|@)\/[^"']+)["']/g)].flatMap(
        ([, specifier = ""]) =>
          specifier.startsWith("@/") || !resolves(file, specifier) ? [`${file}: ${specifier}`] : [],
      ),
    );
    expect(sources.length).toBeGreaterThan(0);
    expect(broken).toEqual([]);
  });
});
