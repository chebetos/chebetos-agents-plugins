/** Validation of the external data of `list-references` (ADR 0015). */
import { homedir } from "node:os";
import { join } from "node:path";
import * as v from "valibot";

const FLAGS = ["--installed", "--repo"] as const;

const Flag = v.picklist(FLAGS, (issue) => `unknown argument ${issue.received}; use ${FLAGS.join(" or ")}`);
const Text = v.pipe(v.string(), v.nonEmpty());

export const InstalledPlugins = v.looseObject({
  plugins: v.optional(v.record(v.string(), v.unknown())),
});

export const InstalledEntries = v.array(v.unknown(), "must be a list of installs");

export const InstalledEntry = v.looseObject({
  installPath: v.pipe(v.string("installPath must be a text"), v.nonEmpty("installPath must not be empty")),
  projectPath: v.optional(Text),
});

export const Frontmatter = v.looseObject({
  metadata: v.nullish(v.looseObject({ kind: v.optional(v.unknown()) })),
});

export const ReferenceFrontmatter = v.looseObject({
  description: v.pipe(v.string("description must be a text"), v.nonEmpty("description must not be empty")),
});

export interface Input {
  installedFile: string;
  repoDir: string;
}

/**
 * Validate the arguments of `list-references`.
 *
 * @param argv Optional `--installed ${file}` and `--repo ${dir}`.
 * @returns Both paths, with their defaults.
 * @throws On unknown or repeated flags, or a flag without a value.
 */
export function parseInput(argv: string[]): Input {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const flag = v.parse(Flag, argv[i]);
    if (values.has(flag)) throw new Error(`${flag} given twice`);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error(`${flag} needs a value`);
    values.set(flag, value);
  }
  return {
    installedFile: values.get("--installed") ?? join(homedir(), ".claude", "plugins", "installed_plugins.json"),
    repoDir: values.get("--repo") ?? process.cwd(),
  };
}
