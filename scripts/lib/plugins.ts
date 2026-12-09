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
 * List the script entrypoints of a skill: `scripts/*.ts` files, excluding tests and schema modules.
 *
 * @param skillDir Absolute path of the skill directory.
 * @returns Entrypoint names without extension.
 */
export function skillEntrypoints(skillDir: string): string[] {
  const dir = join(skillDir, "scripts");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.endsWith(".d.ts") && !f.endsWith(".schema.ts"))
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
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  url?: string;
  headers?: Record<string, string>;
}

interface McpFile {
  $schema?: string;
  mcpServers?: Record<string, McpServer>;
}

const MCP_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json";
const STANDARD_VARIABLE = /\$\{PLUGIN_(ROOT|DATA)\}/g;
const IN_DIRECTORY = ["-c", 'cd "$1" && shift && exec "$@"', "sh"];

const toClaudeVariables = (value: string): string => value.replace(STANDARD_VARIABLE, "${CLAUDE_PLUGIN_$1}");
const toClaudePath = (path: string): string => toClaudeVariables(path.replace(/^\.\//, "${PLUGIN_ROOT}/"));

function readMcp(pluginDir: string): McpFile | undefined {
  const source = join(pluginDir, "mcp.json");
  if (!existsSync(source)) return undefined;
  try {
    return JSON.parse(readFileSync(source, "utf8")) as McpFile;
  } catch (error) {
    throw new Error(`${source}: invalid JSON: ${(error as Error).message}`);
  }
}

function toClaudeServer(server: McpServer): McpServer {
  const { cwd, ...rest } = server;
  if (rest.type === "streamable-http") rest.type = "http";
  if (rest.type !== "stdio") return rest;
  const directory = toClaudePath(cwd ?? "${PLUGIN_ROOT}");
  const command = toClaudePath(rest.command ?? "");
  const env = Object.entries(rest.env ?? {}).map(([key, value]) => [key, toClaudeVariables(value)]);
  return {
    ...rest,
    command: "sh",
    args: [...IN_DIRECTORY, directory, command, ...(rest.args ?? []).map(toClaudeVariables)],
    env: { ...Object.fromEntries(env), PLUGIN_ROOT: "${CLAUDE_PLUGIN_ROOT}", PLUGIN_DATA: "${CLAUDE_PLUGIN_DATA}" },
  };
}

/**
 * Translate the standard `mcp.json` of a plugin into the `.mcp.json` Claude Code reads.
 *
 * @param pluginDir Plugin directory.
 * @returns The content of `.mcp.json`, or `undefined` when the plugin has no `mcp.json`.
 * @throws Error when `mcp.json` is not valid JSON or has no server map.
 */
export function claudeMcpConfig(pluginDir: string): string | undefined {
  const source = readMcp(pluginDir);
  if (!source) return undefined;
  const { mcpServers = {} } = source;
  const servers = Object.entries(mcpServers).map(([name, server]) => [name, toClaudeServer(server)]);
  return `${JSON.stringify({ mcpServers: Object.fromEntries(servers) }, null, 2)}\n`;
}

/**
 * Check the rules of the standard that the translation relies on.
 *
 * @param pluginDir Plugin directory.
 * @returns One message per broken rule; empty when there is no `mcp.json`.
 * @throws Error when `mcp.json` cannot be read as a server map.
 */
export function mcpProblems(pluginDir: string): string[] {
  const source = readMcp(pluginDir);
  if (!source) return [];
  const problems: string[] = [];
  if (source.$schema !== MCP_SCHEMA) problems.push(`"$schema" must be ${MCP_SCHEMA}`);
  for (const [name, server] of Object.entries(source.mcpServers ?? {})) {
    const fail = (message: string) => problems.push(`server "${name}": ${message}`);
    const { command, cwd, url, headers = {}, args = [], env = {} } = server;
    if (command?.includes("/") && !command.startsWith("./")) fail('"command" must be a bare name or start with ./');
    if (cwd !== undefined && !/^(\.\/|\$\{PLUGIN_(ROOT|DATA)\}(\/|$))/.test(cwd)) {
      fail('"cwd" must start with ./, ${PLUGIN_ROOT} or ${PLUGIN_DATA}');
    }
    if ([command, cwd].some((path) => path?.split("/").includes(".."))) fail('"command" and "cwd" must not contain ..');
    const literal = [command, url, ...Object.values(headers)];
    const expandable = [cwd, ...args, ...Object.values(env)].map((value) => value?.replace(STANDARD_VARIABLE, ""));
    if ([...literal, ...expandable].some((value) => value?.includes("${"))) {
      fail("variables: only ${PLUGIN_ROOT} and ${PLUGIN_DATA}, and only in args, env and cwd");
    }
  }
  return problems;
}
