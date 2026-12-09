/**
 * Lists the Reference skills (`metadata.kind: reference`) available to the
 * Consultor: those of installed plugins and those of the current repository.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import * as v from "valibot";
import { parse as parseYaml } from "yaml";
import {
  Frontmatter,
  InstalledEntries,
  InstalledEntry,
  InstalledPlugins,
  ReferenceFrontmatter,
  parseInput,
  type Input,
} from "./list-references.schema.ts";

export interface Reference {
  name: string;
  plugin: string;
  description: string;
  path: string;
  origin: "installed" | "repo";
}

export interface ListOptions {
  installedFile: string;
  repoDir: string;
}

export interface ListResult {
  references: Reference[];
  warnings: string[];
}

interface Candidate {
  pluginDir: string;
  plugin: string;
  origin: Reference["origin"];
}

function subdirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

function installedCandidates(
  file: string,
  repoDir: string,
  warnings: string[],
): Candidate[] {
  if (!existsSync(file)) return [];
  let data: v.InferOutput<typeof InstalledPlugins>;
  try {
    data = v.parse(InstalledPlugins, JSON.parse(readFileSync(file, "utf8")));
  } catch (err) {
    warnings.push(`${file}: cannot read installed plugins (${String(err)})`);
    return [];
  }
  const seen = new Set<string>();
  const found: Candidate[] = [];
  for (const [key, value] of Object.entries(data.plugins ?? {})) {
    const list = v.safeParse(InstalledEntries, value);
    if (!list.success) {
      warnings.push(`${file}: ${key}: ${list.issues[0].message}`);
      continue;
    }
    list.output.forEach((raw, index) => {
      const entry = v.safeParse(InstalledEntry, raw);
      if (!entry.success) {
        warnings.push(`${file}: ${key}[${index}]: ${entry.issues[0].message}`);
        return;
      }
      const { installPath, projectPath } = entry.output;
      if (seen.has(installPath)) return;
      if (projectPath && resolve(projectPath) !== repoDir) return;
      seen.add(installPath);
      found.push({ pluginDir: installPath, plugin: key.split("@")[0] ?? key, origin: "installed" });
    });
  }
  return found;
}

/**
 * Collect the Reference skills of installed plugins and of `plugins/*` in the repo.
 *
 * @param options Path of `installed_plugins.json` and of the repository root.
 * @returns The references sorted by plugin and name, plus non-fatal warnings.
 */
export function listReferences(options: ListOptions): ListResult {
  const repoDir = resolve(options.repoDir);
  const warnings: string[] = [];
  const repoPlugins = subdirs(join(repoDir, "plugins")).map(
    (plugin): Candidate => ({
      pluginDir: join(repoDir, "plugins", plugin),
      plugin,
      origin: "repo",
    }),
  );
  const candidates = [
    ...repoPlugins,
    ...installedCandidates(options.installedFile, repoDir, warnings),
  ];
  const byKey = new Map<string, Reference>();

  for (const { pluginDir, plugin, origin } of candidates) {
    for (const skill of subdirs(join(pluginDir, "skills"))) {
      const skillDir = join(pluginDir, "skills", skill);
      const file = join(skillDir, "SKILL.md");
      if (!existsSync(file)) continue;
      const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(
        readFileSync(file, "utf8"),
      );
      let raw: unknown;
      try {
        raw = match ? parseYaml(match[1] ?? "") : undefined;
      } catch {
        raw = undefined;
      }
      const fm = v.safeParse(Frontmatter, raw);
      if (!fm.success) {
        warnings.push(`${file}: unreadable frontmatter`);
        continue;
      }
      if (fm.output.metadata?.kind !== "reference") continue;
      const reference = v.safeParse(ReferenceFrontmatter, fm.output);
      if (!reference.success) {
        warnings.push(`${file}: ${reference.issues[0].message}`);
        continue;
      }
      const key = `${plugin}/${skill}`;
      if (byKey.has(key)) continue;
      byKey.set(key, {
        name: skill,
        plugin,
        description: reference.output.description,
        path: skillDir,
        origin,
      });
    }
  }
  const references = [...byKey.values()].sort(
    (a, b) => a.plugin.localeCompare(b.plugin) || a.name.localeCompare(b.name),
  );
  return { references, warnings };
}

/**
 * Print the references as JSON on stdout and warnings on stderr.
 *
 * @param argv Optional `--installed ${file}` and `--repo ${dir}`.
 */
export function main(argv: string[]): void {
  let input: Input;
  try {
    input = parseInput(argv);
  } catch (error) {
    console.error(`error: ${(error as Error).message}`);
    process.exitCode = 2;
    return;
  }
  const { references, warnings } = listReferences(input);
  for (const warning of warnings) console.error(`warning: ${warning}`);
  console.log(JSON.stringify(references, null, 2));
}

if (import.meta.main) main(process.argv.slice(2));
