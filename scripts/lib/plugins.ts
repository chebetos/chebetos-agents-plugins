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

/** Hooks object: event name to its list of hook groups. */
type HookMap = Record<string, unknown[]>;

/** Relative path of the optional file with a plugin's own hooks. */
export const PLUGIN_HOOKS_FILE = "com.claude-code/hooks/plugin-hooks.json";

/**
 * Compute the `hooks` object the marketplace entry of a plugin must carry: the
 * runtime hooks (when the plugin ships scripts) merged event by event with the
 * hooks in `com.claude-code/hooks/plugin-hooks.json`.
 *
 * @param root Repository root directory.
 * @param pluginDir Absolute path of the plugin directory.
 * @returns The merged hooks, or undefined when the plugin has none.
 * @throws When `plugin-hooks.json` is not valid JSON with a `hooks` object.
 */
export function entryHooks(root: string, pluginDir: string): HookMap | undefined {
  const merged: HookMap = {};
  const add = (hooks: unknown): void => {
    for (const [event, groups] of Object.entries(hooks as HookMap)) {
      merged[event] = [...(merged[event] ?? []), ...groups];
    }
  };
  if (pluginHasScripts(pluginDir) && existsSync(join(root, "templates", "runtime"))) add(runtimeHooks(root));
  const file = join(pluginDir, PLUGIN_HOOKS_FILE);
  if (existsSync(file)) {
    let parsed: { hooks?: unknown };
    try {
      parsed = JSON.parse(readFileSync(file, "utf8")) as { hooks?: unknown };
    } catch (error) {
      throw new Error(`${PLUGIN_HOOKS_FILE} is not valid JSON: ${(error as Error).message}`);
    }
    if (typeof parsed.hooks !== "object" || parsed.hooks === null) {
      throw new Error(`${PLUGIN_HOOKS_FILE} must be an object with a "hooks" object`);
    }
    add(parsed.hooks);
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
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

interface McpServer {
  type?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
}

const toClaudeVariables = (value: string): string => value.replace(/\$\{PLUGIN_(ROOT|DATA)\}/g, "${CLAUDE_PLUGIN_$1}");

/**
 * Translate the standard `mcp.json` of a plugin into the `.mcp.json` Claude Code reads.
 *
 * @param pluginDir Plugin directory.
 * @returns The content of `.mcp.json`, or `undefined` when the plugin has no `mcp.json`.
 */
export function claudeMcpConfig(pluginDir: string): string | undefined {
  const source = join(pluginDir, "mcp.json");
  if (!existsSync(source)) return undefined;
  const { mcpServers = {} } = JSON.parse(readFileSync(source, "utf8")) as { mcpServers?: Record<string, McpServer> };
  for (const server of Object.values(mcpServers)) {
    if (server.type === "streamable-http") server.type = "http";
    if (server.args) server.args = server.args.map(toClaudeVariables);
    if (server.env) {
      server.env = Object.fromEntries(Object.entries(server.env).map(([k, v]) => [k, toClaudeVariables(v)]));
    }
    if (server.cwd) server.cwd = toClaudeVariables(server.cwd);
  }
  return `${JSON.stringify({ mcpServers }, null, 2)}\n`;
}
