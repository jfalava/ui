/**
 * Effect CLI help that keeps the built-in layout and adds, to each leaf command, its parent's
 * command list, so `tool nix update --help` also shows `nix build` and the rest. Ported from
 * outfitting-manager.
 */
import { CliOutput } from "effect/cli";
import type { Command } from "effect/cli";

export interface CommandHelpOptions {
  /** Default: Effect's terminal detection. */
  readonly colors?: boolean | undefined;
  /** Default: `RELATED COMMANDS`. */
  readonly relatedHeading?: string | undefined;
}

/** Leaf command path → the help text to append to it. */
const relatedSections = (root: Command.Command.Any, heading: string): Map<string, string> => {
  const related = new Map<string, string>();

  const visit = (parent: Command.Command.Any, path: readonly string[]) => {
    const children = parent.subcommands.flatMap((group) => group.commands);
    const rows = children
      .filter((command) => !command.unlisted)
      .map((command) => ({
        name: [...path.slice(1), command.name].join(" "),
        description: (command.shortDescription ?? command.description ?? "")
          .replaceAll(/\s+/g, " ")
          .trim(),
      }));
    const width = Math.max(0, ...rows.map((row) => row.name.length));
    const listing = rows
      .map((row) => `  ${row.name.padEnd(width)}    ${row.description}`)
      .join("\n");

    for (const child of children) {
      const childPath = [...path, child.name];

      if (child.subcommands.length > 0) {
        visit(child, childPath);
      } else if (listing) {
        related.set(childPath.join(" "), `\n\n${heading}\n${listing}`);
      }
    }
  };

  visit(root, [root.name]);

  return related;
};

/** The default formatter with related commands appended to leaf help. */
export const makeCommandHelpFormatter = (
  root: Command.Command.Any,
  options: CommandHelpOptions = {},
): CliOutput.Formatter => {
  const base = CliOutput.defaultFormatter({ colors: options.colors });
  const bold = options.colors === true ? (text: string) => `\u001b[1m${text}\u001b[0m` : undefined;
  const heading = options.relatedHeading ?? "RELATED COMMANDS";
  const related = [...relatedSections(root, bold ? bold(heading) : heading)];

  return {
    // oxlint-disable-next-line typescript/no-misused-spread -- defaultFormatter() returns a plain object of function properties, not a class instance.
    ...base,
    formatHelpDoc: (doc) => {
      // Built-in usage starts with the canonical command path, even for aliases.
      const section = related.find(
        ([path]) => doc.usage === path || doc.usage.startsWith(`${path} `),
      );

      return base.formatHelpDoc(doc) + (section?.[1] ?? "");
    },
  };
};

/** Provide this where the command runs: `Command.runWith(root, …)(args).pipe(Effect.provide(…))`. */
export const commandHelpLayer = (root: Command.Command.Any, options: CommandHelpOptions = {}) =>
  CliOutput.layer(makeCommandHelpFormatter(root, options));
