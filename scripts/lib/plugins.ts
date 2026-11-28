/** Shared helpers to inspect plugins, their skills and runtime entrypoints. */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Files copied from `templates/runtime/` into every plugin that ships scripts. */
export const RUNTIME_FILES = [
  "skills/init/SKILL.md",
  "skills/init/scripts/init.sh",
  "scripts/run.sh",
  "com.claude-code/hooks/hooks.json",
] as const;

/**
 * Read the runtime hooks from the template. Claude Code only loads marketplace
 * `hooks` as an inline object, so the marketplace entry carries a copy of it.
 *
 * @param root Repository root directory.
 * @returns The `hooks` object of `templates/runtime/com.claude-code/hooks/hooks.json`.
 */
export function runtimeHooks(root: string): unknown {
  const file = join(root, "templates", "runtime", "com.claude-code", "hooks", "hooks.json");
  return (JSON.parse(readFileSync(file, "utf8")) as { hooks: unknown }).hooks;
}

/**
 * List the immediate subdirectories of `dir`.
 *
 * @param dir Directory to scan.
 * @returns Sorted directory names; empty when `dir` does not exist.
 */
export function listDirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((entry) => statSync(join(dir, entry)).isDirectory())
    .sort();
}

/**
 * List the script entrypoints of a skill: `scripts/*.ts` files, excluding tests.
 *
 * @param skillDir Absolute path of the skill directory.
 * @returns Entrypoint names without extension.
 */
export function skillEntrypoints(skillDir: string): string[] {
  const dir = join(skillDir, "scripts");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith(".d.ts"))
    .filter((f) => statSync(join(dir, f)).isFile())
    .map((f) => f.slice(0, -3))
    .sort();
}

/**
 * Read the scripts a skill opts in to native compilation (`chebetos.native`).
 *
 * @param skillDir Absolute path of the skill directory.
 * @returns Script names declared as native; empty when none.
 */
export function skillNativeScripts(skillDir: string): string[] {
  const file = join(skillDir, "package.json");
  if (!existsSync(file)) return [];
  const pkg = JSON.parse(readFileSync(file, "utf8")) as { chebetos?: { native?: string[] } };
  return pkg.chebetos?.native ?? [];
}

/**
 * Tell whether a plugin ships TypeScript scripts and therefore needs the runtime.
 *
 * @param pluginDir Absolute path of the plugin directory.
 * @returns True when any skill has at least one entrypoint.
 */
export function pluginHasScripts(pluginDir: string): boolean {
  return listDirs(join(pluginDir, "skills")).some(
    (skill) => skillEntrypoints(join(pluginDir, "skills", skill)).length > 0,
  );
}
