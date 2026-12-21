// Copies Nimbus's UI components, their helpers and its theme CSS from a `templates-v*` tag of
// cloudflare/nimbus into nimbus/, replacing what is there. Nothing in nimbus/ is edited by hand:
// this script turns the starter's `@/` alias into relative imports, which a package cannot
// resolve, and applies the `fixes` below. jfalava's changes live outside nimbus/, so an upgrade
// is this script and a review of the diff.
//
// Usage: bun run sync:nimbus [templates-vX.Y.Z]   (default: the newest tag)

import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";

const repository = "https://github.com/cloudflare/nimbus";
const packageRoot = join(import.meta.dirname, "..");
const destination = join(packageRoot, "nimbus");

// Paths under the starter's src/. Everything else in the starter (layouts, pages, Header) is
// site-specific and stays out of the package.
const sources = [
  "components/ui",
  "lib/cn.ts",
  "lib/shortcuts.ts",
  "lib/variants.ts",
  "styles/globals.css",
  "styles/prose.css",
];

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();

const versionOf = (tag: string): number[] =>
  tag
    .replace("templates-v", "")
    .split(".")
    .map((part) => Number.parseInt(part, 10));

const newer = (left: string, right: string): number => {
  const [a, b] = [versionOf(left), versionOf(right)];
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (b[index] ?? 0) - (a[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
};

const latestTag = (): string => {
  const tags = git("ls-remote", "--tags", "--refs", repository, "templates-v*")
    .split("\n")
    .map((line) => line.replace(/^.*refs\/tags\//, ""))
    .filter((tag) => /^templates-v\d+\.\d+\.\d+$/.test(tag))
    .toSorted(newer);
  const [tag] = tags;
  if (tag === undefined) {
    throw new Error(`No templates-v* tag in ${repository}`);
  }
  return tag;
};

const filesUnder = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => filesUnder(join(path, name)))
    : [path];

// `@/lib/cn` in nimbus/components/ui/aside/Aside.astro becomes `../../../lib/cn`.
const relativeImports = (file: string, source: string): string => {
  const rewritten = source.replaceAll(/(["'])@\/([^"']+)\1/g, (_match, quote: string, path) => {
    const target = relative(dirname(file), join(destination, String(path)));
    return `${quote}${target.startsWith(".") ? target : `./${target}`}${quote}`;
  });
  if (rewritten.includes('"@/') || rewritten.includes("'@/")) {
    throw new Error(`${file} still imports through @/`);
  }
  return rewritten;
};

// Consumers type check the helpers in lib/ with their own flags, and the starter's do not pass
// `noUncheckedIndexedAccess`, which tsconfig.json now holds them to. Each fix replaces exact
// upstream text, so a tag that changes it fails the sync instead of dropping the fix.
const fixes = new Map<string, [from: string, to: string][]>([
  [
    "lib/variants.ts",
    [
      [
        `      const table = config.variants[key];
      return table[picked[key]] ?? table[config.defaults[key] as string];`,
        `      const table = config.variants[key] ?? {};
      const choice = picked[key];
      return (choice === undefined ? undefined : table[choice]) ?? table[config.defaults[key] as string];`,
      ],
    ],
  ],
]);

const fixed = (file: string, source: string): string =>
  (fixes.get(relative(destination, file)) ?? []).reduce((text, [from, to]) => {
    if (!text.includes(from)) {
      throw new Error(`${file} no longer has the text a fix replaces; review the fix`);
    }
    return text.replace(from, to);
  }, source);

const tag = process.argv[2] ?? latestTag();
const checkout = mkdtempSync(join(tmpdir(), "nimbus-"));
try {
  git(
    "-c",
    "advice.detachedHead=false",
    "clone",
    "--quiet",
    "--depth=1",
    "--branch",
    tag,
    repository,
    checkout,
  );
  const commit = git("-C", checkout, "rev-parse", "HEAD");
  const starter = join(checkout, "template", "src");

  rmSync(destination, { recursive: true, force: true });
  for (const source of sources) {
    const target = join(destination, source);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(starter, source), target, { recursive: true });
  }
  // Nimbus is MIT; its notice travels with the copied files.
  cpSync(join(checkout, "LICENSE"), join(destination, "LICENSE"));
  for (const file of filesUnder(destination)) {
    if (/\.(astro|ts)$/.test(file)) {
      writeFileSync(file, fixed(file, relativeImports(file, readFileSync(file, "utf8"))));
    }
  }
  writeFileSync(
    join(destination, "upstream.json"),
    `${JSON.stringify({ repository, tag, commit, sources }, undefined, 2)}\n`,
  );
  process.stdout.write(`nimbus/ is now ${tag} (${commit.slice(0, 7)})\n`);
} finally {
  rmSync(checkout, { recursive: true, force: true });
}
