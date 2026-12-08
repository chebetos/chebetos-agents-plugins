#!/usr/bin/env bun
/**
 * Copies `templates/runtime/` into every plugin that ships scripts, registers
 * the runtime hook in the marketplace entry and generates `.mcp.json` from
 * `mcp.json`. Runs with `bun` or `pnpx tsx`.
 */
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RUNTIME_FILES, claudeMcpConfig, entryHooks, listDirs, pluginHasScripts } from "./lib/plugins.ts";
import { Marketplace, check, parseInput } from "./sync-runtime.schema.ts";

/**
 * Sync the runtime template into the plugins of the repository at `root`.
 *
 * @param root Repository root directory.
 * @param log Receives one message per `.mcp.json` written or removed.
 * @returns Names of the plugins that received the runtime files.
 */
export function syncRuntime(root: string, log: (message: string) => void = () => {}): string[] {
  const templateDir = join(root, "templates", "runtime");
  const marketplacePath = join(root, ".claude-plugin", "marketplace.json");
  const market = existsSync(marketplacePath)
    ? check(Marketplace, JSON.parse(readFileSync(marketplacePath, "utf8")), marketplacePath)
    : undefined;
  const synced: string[] = [];
  let changed = false;

  for (const plugin of listDirs(join(root, "plugins"))) {
    const pluginDir = join(root, "plugins", plugin);
    if (!existsSync(join(pluginDir, "plugin.json"))) continue;
    if (pluginHasScripts(pluginDir)) {
      for (const file of RUNTIME_FILES) {
        const target = join(pluginDir, file);
        mkdirSync(dirname(target), { recursive: true });
        cpSync(join(templateDir, file), target);
        if (file.endsWith(".sh")) chmodSync(target, 0o755);
      }
      synced.push(plugin);
    }
    const mcp = claudeMcpConfig(pluginDir);
    const mcpPath = join(pluginDir, ".mcp.json");
    const previous = existsSync(mcpPath) ? readFileSync(mcpPath, "utf8") : undefined;
    if (mcp !== previous) {
      if (mcp) writeFileSync(mcpPath, mcp);
      else rmSync(mcpPath);
      log(`${relative(root, mcpPath)}: ${mcp ? "written" : "removed"}`);
    }
    const hooks = entryHooks(root, pluginDir);
    const entry = market?.plugins?.find((p) => p.name === plugin);
    if (entry && hooks) {
      entry.hooks = hooks;
      changed = true;
    }
  }

  if (market && changed) {
    writeFileSync(marketplacePath, `${JSON.stringify(market, null, 2)}\n`);
  }
  return synced;
}

if (import.meta.main) {
  parseInput(process.argv.slice(2));
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const synced = syncRuntime(root, console.log);
  console.log(synced.length > 0 ? `synced runtime into: ${synced.join(", ")}` : "no plugin needs the runtime");
}
