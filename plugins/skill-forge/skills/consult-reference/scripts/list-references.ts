/**
 * Lists the Reference skills (`metadata.kind: reference`) available to the
 * Consultor: those of installed plugins and those of the current repository.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";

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
  let data: {
    plugins?: Record<string, { installPath?: string; projectPath?: string }[]>;
  };
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    warnings.push(`${file}: cannot read installed plugins (${String(err)})`);
    return [];
  }
  const seen = new Set<string>();
  const found: Candidate[] = [];
  for (const [key, entries] of Object.entries(data.plugins ?? {})) {
    for (const entry of entries) {
      if (!entry.installPath || seen.has(entry.installPath)) continue;
      if (entry.projectPath && resolve(entry.projectPath) !== repoDir) continue;
      seen.add(entry.installPath);
      found.push({
        pluginDir: entry.installPath,
        plugin: key.split("@")[0] ?? key,
        origin: "installed",
      });
    }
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
      let fm:
        | {
            name?: unknown;
            description?: unknown;
            metadata?: { kind?: unknown };
          }
        | undefined;
      try {
        fm = match ? (parseYaml(match[1] ?? "") as typeof fm) : undefined;
      } catch {
        fm = undefined;
      }
      if (!fm || typeof fm !== "object") {
        warnings.push(`${file}: unreadable frontmatter`);
        continue;
      }
      if (fm.metadata?.kind !== "reference") continue;
      const key = `${plugin}/${skill}`;
      if (byKey.has(key)) continue;
      byKey.set(key, {
        name: skill,
        plugin,
        description: typeof fm.description === "string" ? fm.description : "",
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
  const flag = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const { references, warnings } = listReferences({
    installedFile:
      flag("--installed") ??
      join(homedir(), ".claude", "plugins", "installed_plugins.json"),
    repoDir: flag("--repo") ?? process.cwd(),
  });
  for (const warning of warnings) console.error(`warning: ${warning}`);
  console.log(JSON.stringify(references, null, 2));
}

if (import.meta.main) main(process.argv.slice(2));
