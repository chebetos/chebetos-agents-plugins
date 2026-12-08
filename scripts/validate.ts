#!/usr/bin/env bun
/**
 * Repository validation: manifests, SKILL.md frontmatter, marketplace and
 * release-please consistency. Runs with `bun` or `pnpx tsx`.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml } from "yaml";
import {
  RUNTIME_FILES,
  claudeMcpConfig,
  mcpProblems,
  listDirs,
  pluginHasScripts,
  entryHooks,
  skillEntrypoints,
  skillNativeScripts,
} from "./lib/plugins.ts";
import { cachedFetchSchema } from "./lib/schema-cache.ts";

export type FetchSchema = (url: string) => Promise<object>;

export interface ValidateOptions {
  fetchSchema?: FetchSchema;
  /** Receives non-fatal findings (e.g. documents above the length target). */
  warnings?: string[];
}

const SKILL_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FULL_SHA = /^[0-9a-f]{40}$/;
const MAX_DOC_LINES_OK = 300;
const MAX_DOC_LINES = 500;
const AGENT_COLORS = ["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"];
const AGENT_DIR = "com.claude-code/agents";
const IGNORED_AGENT_FIELDS = ["hooks", "permissionMode", "mcpServers"];
const REFERENCE_FILES = ["SOURCES.md", "DECISIONS.md", "HISTORY.md"];
const PLUGIN_VARIABLE = /\$\{CLAUDE_PLUGIN_(?:ROOT|DATA)\}/;
const RUNTIME_CALL_WITHOUT_DATA =
  /(?:scripts\/run\.sh|init\.sh)[ \t]+(?!--data "\$\{CLAUDE_PLUGIN_DATA\}"|--detect|--check)[^\s`]/;
const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name === ".git") return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

function stripFences(text: string): string {
  return text.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}

function hasHint(line: string): boolean {
  return (line.replace(/\[[^\]]*\]\([^)]*\)/g, "").match(/\p{L}{2,}/gu) ?? []).length >= 3;
}

function linksOf(text: string): { target: string; hint: boolean }[] {
  return stripFences(text)
    .split(/\r?\n/)
    .flatMap((line) => [...line.matchAll(LINK)].map((m) => ({ target: m[1] ?? "", hint: hasHint(line) })));
}

function isLocal(target: string): boolean {
  return !/^([a-z][a-z0-9+.-]*:|#)/i.test(target);
}

function importsModule(source: string, specifier: string): boolean {
  const escaped = specifier.replace(/[.]/g, "\\.");
  return new RegExp(`^\\s*(?:import\\s+|(?:import[^"']*|\\})\\s*from\\s+)["']${escaped}["']`, "m").test(source);
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * Validate the repository rooted at `root`.
 *
 * @param root Repository root directory.
 * @param options Optional overrides (schema fetcher, used by tests).
 * @returns A list of human-readable errors; empty when the repo is valid.
 */
export async function validate(root: string, options: ValidateOptions = {}): Promise<string[]> {
  const errors: string[] = [];
  const fetchSchema = options.fetchSchema ?? cachedFetchSchema({ cacheDir: join(root, ".cache", "schemas") });
  const validators = new Map<string, ValidateFunction | Error>();
  const rel = (path: string): string => relative(root, path);

  async function getValidator(url: string): Promise<ValidateFunction | Error> {
    const known = validators.get(url);
    if (known) return known;
    let result: ValidateFunction | Error;
    try {
      const ajv = new Ajv2020({ strict: false, allErrors: true });
      addFormats(ajv);
      result = ajv.compile(await fetchSchema(url));
    } catch (err) {
      result = err instanceof Error ? err : new Error(String(err));
    }
    validators.set(url, result);
    return result;
  }

  async function checkManifest(path: string): Promise<void> {
    let data: unknown;
    try {
      data = readJson(path);
    } catch (err) {
      errors.push(`${rel(path)}: invalid JSON (${String(err)})`);
      return;
    }
    const url = (data as { $schema?: unknown } | null)?.$schema;
    if (typeof url !== "string") {
      errors.push(`${rel(path)}: missing required "$schema"`);
      return;
    }
    const validator = await getValidator(url);
    if (validator instanceof Error) {
      errors.push(`${rel(path)}: ${validator.message}`);
      return;
    }
    if (!validator(data)) {
      for (const e of validator.errors ?? []) {
        errors.push(`${rel(path)}: ${e.instancePath || "/"} ${e.message ?? "invalid"}`);
      }
    }
  }

  function checkSkill(path: string, dirName: string): Record<string, unknown> | undefined {
    const text = readFileSync(path, "utf8");
    const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    if (!match) {
      errors.push(`${rel(path)}: missing YAML frontmatter`);
      return undefined;
    }
    let fm: Record<string, unknown>;
    try {
      fm = (parseYaml(match[1] ?? "") ?? {}) as Record<string, unknown>;
    } catch (err) {
      errors.push(`${rel(path)}: invalid frontmatter YAML (${String(err)})`);
      return undefined;
    }
    if (RUNTIME_CALL_WITHOUT_DATA.test(text)) {
      errors.push(`${rel(path)}: run.sh and init.sh calls need --data "\${CLAUDE_PLUGIN_DATA}"`);
    }
    const name = fm.name;
    if (typeof name !== "string" || name.length === 0) {
      errors.push(`${rel(path)}: frontmatter "name" is required`);
    } else {
      if (name.length > 64 || !SKILL_NAME.test(name)) {
        errors.push(`${rel(path)}: name "${name}" must be 1-64 chars of a-z, 0-9 and single hyphens`);
      }
      if (name !== dirName) {
        errors.push(`${rel(path)}: name "${name}" must equal its directory "${dirName}"`);
      }
    }
    if (typeof fm.description !== "string" || fm.description.trim() === "") {
      errors.push(`${rel(path)}: frontmatter "description" is required`);
    }
    return fm;
  }

  function checkReferences(skillDir: string, fm: Record<string, unknown>): void {
    const refsDir = join(skillDir, "references");
    const docs = listFiles(refsDir).filter((f) => f.endsWith(".md"));
    for (const doc of docs) {
      const text = readFileSync(doc, "utf8");
      const lineCount = text.split(/\r?\n/).length - (text.endsWith("\n") ? 1 : 0);
      if (lineCount > MAX_DOC_LINES) {
        errors.push(`${rel(doc)}: ${lineCount} lines exceeds ${MAX_DOC_LINES}; split it into a references/<topic>/ folder with an index.md`);
      } else if (lineCount > MAX_DOC_LINES_OK) {
        options.warnings?.push(`${rel(doc)}: ${lineCount} lines exceeds ${MAX_DOC_LINES_OK}; consider splitting it`);
      }
      for (const { target, hint } of linksOf(text)) {
        if (!isLocal(target)) continue;
        const file = resolve(dirname(doc), target.split("#")[0] ?? "");
        if (!existsSync(file)) {
          errors.push(`${rel(doc)}: link to missing file ${target}`);
        } else if (!hint) {
          errors.push(`${rel(doc)}: link to ${target} needs a short hint of when to read it`);
        }
      }
    }
    const dirs = new Set(docs.map((d) => dirname(d)).filter((d) => d !== refsDir));
    for (const dir of dirs) {
      if (!existsSync(join(dir, "index.md"))) errors.push(`${rel(dir)}: split topic needs an index.md`);
    }

    const meta = fm.metadata as { kind?: unknown } | null | undefined;
    if (meta?.kind !== "reference") {
      for (const doc of docs) {
        if (PLUGIN_VARIABLE.test(readFileSync(doc, "utf8"))) {
          errors.push(`${rel(doc)}: plugin variables stay literal outside SKILL.md; name the value there`);
        }
      }
      return;
    }
    const skillFile = join(skillDir, "SKILL.md");
    if (fm["disable-model-invocation"] !== true) {
      errors.push(`${rel(skillFile)}: reference skills require disable-model-invocation: true`);
    }
    for (const file of REFERENCE_FILES) {
      if (!existsSync(join(skillDir, file))) errors.push(`${rel(skillDir)}: reference skill is missing ${file}`);
    }
    const indexed = new Set<string>();
    for (const { target, hint } of linksOf(readFileSync(skillFile, "utf8"))) {
      if (!target.startsWith("references/")) continue;
      const clean = (target.split("#")[0] ?? "").replace(/\/$/, "");
      indexed.add(clean);
      if (!existsSync(join(skillDir, clean))) {
        errors.push(`${rel(skillFile)}: index links to missing file ${target}`);
      } else if (!hint) {
        errors.push(`${rel(skillFile)}: index link to ${target} needs a hint of when to load it`);
      }
    }
    for (const entry of existsSync(refsDir) ? readdirSync(refsDir, { withFileTypes: true }) : []) {
      const expected = entry.isDirectory() ? `references/${entry.name}/index.md` : `references/${entry.name}`;
      if (!entry.isDirectory() && !entry.name.endsWith(".md")) continue;
      const folder = `references/${entry.name}`;
      if (!indexed.has(expected) && !(entry.isDirectory() && indexed.has(folder))) {
        errors.push(`${rel(skillFile)}: ${expected} is not listed in the index`);
      }
    }
  }

  function checkAgents(pluginDir: string, listed: unknown, marketplacePath: string, entryName: unknown): void {
    const paths = (Array.isArray(listed) ? listed : typeof listed === "string" ? [listed] : []).filter(
      (p): p is string => typeof p === "string",
    );
    const files = listFiles(join(pluginDir, AGENT_DIR)).filter((f) => f.endsWith(".md"));
    for (const path of paths) {
      if (!existsSync(resolve(pluginDir, path))) {
        errors.push(`${rel(marketplacePath)}: agent ${path} of "${entryName}" does not exist`);
      }
    }
    for (const file of files) {
      const path = `./${relative(pluginDir, file)}`;
      if (!paths.includes(path)) {
        errors.push(`${rel(marketplacePath)}: "agents" of "${entryName}" must list ${path}`);
      }
      const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, "utf8"));
      let fm: Record<string, unknown> = {};
      try {
        fm = (parseYaml(match?.[1] ?? "") ?? {}) as Record<string, unknown>;
      } catch (err) {
        errors.push(`${rel(file)}: invalid frontmatter YAML (${String(err)})`);
        continue;
      }
      const base = file.slice(file.lastIndexOf("/") + 1, -3);
      if (fm.name !== base) errors.push(`${rel(file)}: name must equal the file name "${base}"`);
      if (typeof fm.description !== "string" || fm.description.trim() === "") {
        errors.push(`${rel(file)}: frontmatter "description" is required`);
      }
      if (typeof fm.model !== "string" || fm.model === "") errors.push(`${rel(file)}: frontmatter "model" is required`);
      if (typeof fm.color !== "string" || !AGENT_COLORS.includes(fm.color)) {
        errors.push(`${rel(file)}: "color" must be one of ${AGENT_COLORS.join(", ")}`);
      }
      if (fm.tools === undefined && fm.disallowedTools === undefined) {
        errors.push(`${rel(file)}: set "tools" or "disallowedTools"; plugin agents must not inherit everything`);
      }
      for (const field of IGNORED_AGENT_FIELDS) {
        if (fm[field] !== undefined) {
          errors.push(`${rel(file)}: "${field}" is ignored for plugin subagents; limit the agent with "tools"`);
        }
      }
    }
  }

  function checkRuntime(pluginDir: string): void {
    if (!pluginHasScripts(pluginDir)) return;
    for (const skill of listDirs(join(pluginDir, "skills"))) {
      const skillDir = join(pluginDir, "skills", skill);
      const entrypoints = skillEntrypoints(skillDir);
      if (entrypoints.length === 0) continue;
      for (const file of ["package.json", "pnpm-lock.yaml"]) {
        if (!existsSync(join(skillDir, file))) {
          errors.push(`${rel(skillDir)}: has scripts but no ${file}`);
        }
      }
      for (const name of entrypoints) {
        const file = join(skillDir, "scripts", `${name}.ts`);
        const schema = `./${name}.schema.ts`;
        if (!existsSync(join(skillDir, "scripts", schema))) {
          errors.push(`${rel(file)}: needs ${name}.schema.ts to validate its external data (ADR 0015)`);
        } else if (!importsModule(readFileSync(file, "utf8"), schema)) {
          errors.push(`${rel(file)}: must import ${schema}`);
        }
      }
      for (const name of skillNativeScripts(skillDir)) {
        if (!entrypoints.includes(name)) {
          errors.push(`${rel(join(skillDir, "package.json"))}: native script "${name}" is not an entrypoint`);
        }
      }
    }
    for (const file of RUNTIME_FILES) {
      const target = join(pluginDir, file);
      const template = join(root, "templates", "runtime", file);
      if (!existsSync(target)) {
        errors.push(`${rel(target)}: runtime file missing (run \`pnpm sync-runtime\`)`);
      } else if (existsSync(template) && readFileSync(target, "utf8") !== readFileSync(template, "utf8")) {
        errors.push(`${rel(target)}: differs from templates/runtime/${file} (run \`pnpm sync-runtime\`)`);
      }
    }
  }

  function checkClaudeMcp(pluginDir: string): void {
    const source = join(pluginDir, "mcp.json");
    const target = join(pluginDir, ".mcp.json");
    let expected: string | undefined;
    try {
      for (const problem of mcpProblems(pluginDir)) errors.push(`${rel(source)}: ${problem}`);
      expected = claudeMcpConfig(pluginDir);
    } catch (error) {
      errors.push(`${rel(source)}: cannot be translated (${(error as Error).message})`);
      return;
    }
    const actual = existsSync(target) ? readFileSync(target, "utf8") : undefined;
    if (expected === actual) return;
    let problem = "differs from mcp.json";
    if (expected === undefined) problem = "has no mcp.json to be generated from";
    else if (actual === undefined) problem = "missing";
    errors.push(`${rel(target)}: ${problem} (run \`pnpm sync-runtime\`)`);
  }

  const pluginsDir = join(root, "plugins");
  const plugins = listDirs(pluginsDir).filter((p) => existsSync(join(pluginsDir, p, "plugin.json")));

  for (const plugin of plugins) {
    const dir = join(pluginsDir, plugin);
    await checkManifest(join(dir, "plugin.json"));
    if (existsSync(join(dir, "mcp.json"))) await checkManifest(join(dir, "mcp.json"));
    checkClaudeMcp(dir);
    for (const skill of listDirs(join(dir, "skills"))) {
      const skillFile = join(dir, "skills", skill, "SKILL.md");
      if (!existsSync(skillFile)) {
        errors.push(`${rel(join(dir, "skills", skill))}: missing SKILL.md`);
        continue;
      }
      const fm = checkSkill(skillFile, skill);
      if (fm) checkReferences(join(dir, "skills", skill), fm);
    }
    for (const file of listFiles(dir)) {
      if (/\.(pdf|epub)$/i.test(file)) {
        errors.push(`${rel(file)}: PDF and EPUB sources must not be committed (ADR 0011)`);
      }
    }
    checkRuntime(dir);
  }

  const manifestVersion = (plugin: string): string | undefined => {
    try {
      const data = readJson(join(pluginsDir, plugin, "plugin.json")) as { version?: unknown };
      return typeof data.version === "string" ? data.version : undefined;
    } catch {
      return undefined;
    }
  };

  const marketplacePath = join(root, ".claude-plugin", "marketplace.json");
  if (!existsSync(marketplacePath)) {
    errors.push(`${rel(marketplacePath)}: file not found`);
  } else {
    const market = readJson(marketplacePath) as {
      plugins?: {
        name?: string;
        source?: string | { sha?: unknown };
        version?: string;
        hooks?: unknown;
        agents?: unknown;
      }[];
    };
    const entries = market.plugins ?? [];
    const listed = new Set<string>();
    for (const entry of entries) {
      if (typeof entry.source === "object" && entry.source !== null) {
        const sha = entry.source.sha;
        if (typeof sha !== "string" || !FULL_SHA.test(sha)) {
          errors.push(`${rel(marketplacePath)}: plugin "${entry.name}" has an external source without a 40-character lowercase "sha"`);
        }
        continue;
      }
      const source = typeof entry.source === "string" ? resolve(root, entry.source) : undefined;
      const manifestPath = source ? join(source, "plugin.json") : undefined;
      if (!source || !manifestPath || !existsSync(manifestPath)) {
        errors.push(`${rel(marketplacePath)}: plugin "${entry.name}" has no plugin.json at its source`);
        continue;
      }
      const manifest = readJson(manifestPath) as { name?: string; version?: string };
      listed.add(relative(pluginsDir, source));
      checkAgents(source, entry.agents, marketplacePath, entry.name);
      if (manifest.name !== entry.name) {
        errors.push(`${rel(marketplacePath)}: name "${entry.name}" differs from plugin.json "${manifest.name}"`);
      }
      if (manifest.version !== entry.version) {
        errors.push(
          `${rel(marketplacePath)}: version of "${entry.name}" is ${entry.version}, plugin.json has ${manifest.version}`,
        );
      }
      let expected: unknown;
      try {
        expected = entryHooks(root, source);
      } catch (error) {
        errors.push(`${rel(source)}: ${(error as Error).message}`);
      }
      if (expected !== undefined || pluginHasScripts(source)) {
        if (JSON.stringify(entry.hooks) !== JSON.stringify(expected)) {
          errors.push(
            `${rel(marketplacePath)}: "hooks" of "${entry.name}" must match the runtime and plugin hooks (run \`pnpm sync-runtime\`)`,
          );
        }
      } else if (entry.hooks !== undefined && (typeof entry.hooks !== "object" || entry.hooks === null)) {
        errors.push(`${rel(marketplacePath)}: "hooks" of "${entry.name}" must be an inline object`);
      }
    }
    for (const plugin of plugins) {
      if (!listed.has(plugin)) {
        errors.push(`${rel(marketplacePath)}: plugin "${plugin}" is missing from the marketplace`);
      }
    }
  }

  const configPath = join(root, "release-please-config.json");
  const manifestPath = join(root, ".release-please-manifest.json");
  const config = existsSync(configPath)
    ? (readJson(configPath) as { packages?: Record<string, unknown> })
    : undefined;
  const manifest = existsSync(manifestPath)
    ? (readJson(manifestPath) as Record<string, string>)
    : undefined;
  if (!config) errors.push(`${rel(configPath)}: file not found`);
  if (!manifest) errors.push(`${rel(manifestPath)}: file not found`);
  for (const plugin of plugins) {
    const key = `plugins/${plugin}`;
    if (config && !config.packages?.[key]) {
      errors.push(`${rel(configPath)}: package "${key}" is not registered`);
    }
    if (manifest) {
      const version = manifestVersion(plugin);
      if (manifest[key] === undefined) {
        errors.push(`${rel(manifestPath)}: package "${key}" is not registered`);
      } else if (manifest[key] !== version) {
        errors.push(`${rel(manifestPath)}: "${key}" is ${manifest[key]}, plugin.json has ${version}`);
      }
    }
  }

  return errors;
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const warnings: string[] = [];
  const errors = await validate(root, { warnings });
  for (const warning of warnings) console.warn(`warning: ${warning}`);
  if (errors.length > 0) {
    for (const error of errors) console.error(`error: ${error}`);
    console.error(`\n${errors.length} problem(s) found`);
    process.exit(1);
  }
  console.log("validation passed");
}
