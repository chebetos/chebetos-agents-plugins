#!/usr/bin/env bun
/**
 * Repository validation: manifests, SKILL.md frontmatter, marketplace and
 * release-please consistency. Runs with `bun` or `pnpx tsx`.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse as parseYaml } from "yaml";
import {
  RUNTIME_FILES,
  listDirs,
  pluginHasScripts,
  runtimeHooks,
  skillEntrypoints,
  skillNativeScripts,
} from "./lib/plugins.ts";

export type FetchSchema = (url: string) => Promise<object>;

export interface ValidateOptions {
  fetchSchema?: FetchSchema;
}

const SKILL_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function cachedFetchSchema(root: string): FetchSchema {
  const cacheDir = join(root, ".cache", "schemas");
  return async (url) => {
    const file = join(cacheDir, `${createHash("sha256").update(url).digest("hex")}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as object;
    let text: string;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      text = await res.text();
    } catch (err) {
      throw new Error(`cannot download schema ${url} and no cached copy exists (${String(err)})`);
    }
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(file, text);
    return JSON.parse(text) as object;
  };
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
  const fetchSchema = options.fetchSchema ?? cachedFetchSchema(root);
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

  function checkSkill(path: string, dirName: string): void {
    const text = readFileSync(path, "utf8");
    const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    if (!match) {
      errors.push(`${rel(path)}: missing YAML frontmatter`);
      return;
    }
    let fm: Record<string, unknown>;
    try {
      fm = (parseYaml(match[1] ?? "") ?? {}) as Record<string, unknown>;
    } catch (err) {
      errors.push(`${rel(path)}: invalid frontmatter YAML (${String(err)})`);
      return;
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

  const pluginsDir = join(root, "plugins");
  const plugins = listDirs(pluginsDir).filter((p) => existsSync(join(pluginsDir, p, "plugin.json")));

  for (const plugin of plugins) {
    const dir = join(pluginsDir, plugin);
    await checkManifest(join(dir, "plugin.json"));
    if (existsSync(join(dir, "mcp.json"))) await checkManifest(join(dir, "mcp.json"));
    for (const skill of listDirs(join(dir, "skills"))) {
      const skillFile = join(dir, "skills", skill, "SKILL.md");
      if (!existsSync(skillFile)) {
        errors.push(`${rel(join(dir, "skills", skill))}: missing SKILL.md`);
        continue;
      }
      checkSkill(skillFile, skill);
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
      plugins?: { name?: string; source?: string; version?: string; hooks?: unknown }[];
    };
    const entries = market.plugins ?? [];
    const listed = new Set<string>();
    for (const entry of entries) {
      const source = typeof entry.source === "string" ? resolve(root, entry.source) : undefined;
      const manifestPath = source ? join(source, "plugin.json") : undefined;
      if (!source || !manifestPath || !existsSync(manifestPath)) {
        errors.push(`${rel(marketplacePath)}: plugin "${entry.name}" has no plugin.json at its source`);
        continue;
      }
      const manifest = readJson(manifestPath) as { name?: string; version?: string };
      listed.add(relative(pluginsDir, source));
      if (manifest.name !== entry.name) {
        errors.push(`${rel(marketplacePath)}: name "${entry.name}" differs from plugin.json "${manifest.name}"`);
      }
      if (manifest.version !== entry.version) {
        errors.push(
          `${rel(marketplacePath)}: version of "${entry.name}" is ${entry.version}, plugin.json has ${manifest.version}`,
        );
      }
      if (pluginHasScripts(source)) {
        const expected = existsSync(join(root, "templates", "runtime")) ? runtimeHooks(root) : undefined;
        if (JSON.stringify(entry.hooks) !== JSON.stringify(expected)) {
          errors.push(
            `${rel(marketplacePath)}: "hooks" of "${entry.name}" must match templates/runtime hooks (run \`pnpm sync-runtime\`)`,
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
  const errors = await validate(root);
  if (errors.length > 0) {
    for (const error of errors) console.error(`error: ${error}`);
    console.error(`\n${errors.length} problem(s) found`);
    process.exit(1);
  }
  console.log("validation passed");
}
