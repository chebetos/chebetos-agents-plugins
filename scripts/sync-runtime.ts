#!/usr/bin/env bun
/**
 * Copies `templates/runtime/` into every plugin that ships scripts and
 * registers the runtime hook in the marketplace entry. Runs with `bun` or `pnpx tsx`.
 */
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RUNTIME_FILES, RUNTIME_HOOKS_PATH, listDirs, pluginHasScripts } from "./lib/plugins.ts";

/**
 * Sync the runtime template into the plugins of the repository at `root`.
 *
 * @param root Repository root directory.
 * @returns Names of the plugins that were synced.
 */
export function syncRuntime(root: string): string[] {
  const templateDir = join(root, "templates", "runtime");
  const marketplacePath = join(root, ".claude-plugin", "marketplace.json");
  const market = existsSync(marketplacePath)
    ? (JSON.parse(readFileSync(marketplacePath, "utf8")) as {
        plugins?: { name?: string; hooks?: string }[];
      })
    : undefined;
  const synced: string[] = [];

  for (const plugin of listDirs(join(root, "plugins"))) {
    const pluginDir = join(root, "plugins", plugin);
    if (!existsSync(join(pluginDir, "plugin.json")) || !pluginHasScripts(pluginDir)) continue;
    for (const file of RUNTIME_FILES) {
      const target = join(pluginDir, file);
      mkdirSync(dirname(target), { recursive: true });
      cpSync(join(templateDir, file), target);
      if (file.endsWith(".sh")) chmodSync(target, 0o755);
    }
    const entry = market?.plugins?.find((p) => p.name === plugin);
    if (entry) entry.hooks = RUNTIME_HOOKS_PATH;
    synced.push(plugin);
  }

  if (market && synced.length > 0) {
    writeFileSync(marketplacePath, `${JSON.stringify(market, null, 2)}\n`);
  }
  return synced;
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const synced = syncRuntime(root);
  console.log(synced.length > 0 ? `synced runtime into: ${synced.join(", ")}` : "no plugin needs the runtime");
}
