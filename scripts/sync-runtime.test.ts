import { afterEach, beforeEach, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { RUNTIME_FILES } from "./lib/plugins.ts";
import { syncRuntime } from "./sync-runtime.ts";

let root: string;

function write(path: string, content: string): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sync-"));
  cpSync(resolve(import.meta.dir, "..", "templates"), join(root, "templates"), { recursive: true });
  write("plugins/a/plugin.json", '{"name":"a","version":"1.0.0"}');
  write("plugins/a/skills/s/scripts/run.ts", "export {};\n");
  write("plugins/b/plugin.json", '{"name":"b","version":"1.0.0"}');
  write("plugins/b/skills/s/SKILL.md", "---\nname: s\ndescription: x\n---\n");
  write(
    ".claude-plugin/marketplace.json",
    JSON.stringify({ name: "m", plugins: [{ name: "a", source: "./plugins/a" }, { name: "b", source: "./plugins/b" }] }),
  );
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("copies the template only into plugins with scripts", () => {
  expect(syncRuntime(root)).toEqual(["a"]);
  for (const file of RUNTIME_FILES) {
    expect(existsSync(join(root, "plugins/a", file))).toBe(true);
    expect(existsSync(join(root, "plugins/b", file))).toBe(false);
  }
  expect(statSync(join(root, "plugins/a/scripts/run.sh")).mode & 0o111).not.toBe(0);
});

test("registers the hook in the marketplace entry of synced plugins only", () => {
  syncRuntime(root);
  const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
  expect(market.plugins[0].hooks.SessionStart[0].hooks[0].command).toContain("run.sh");
  expect(market.plugins[1].hooks).toBeUndefined();
});

test("is idempotent", () => {
  syncRuntime(root);
  const first = readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8");
  syncRuntime(root);
  expect(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8")).toBe(first);
});

const GUARD = { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "python3", args: ["guard.py"] }] }] };

test("merges the plugin's own hooks with the runtime hooks, event by event", () => {
  write("plugins/a/com.claude-code/hooks/plugin-hooks.json", JSON.stringify({ hooks: GUARD }));
  syncRuntime(root);
  const hooks = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8")).plugins[0].hooks;
  expect(hooks.SessionStart[0].hooks[0].command).toContain("run.sh");
  expect(hooks.PreToolUse).toEqual(GUARD.PreToolUse);
});

test("registers the own hooks of a plugin without scripts", () => {
  write("plugins/b/com.claude-code/hooks/plugin-hooks.json", JSON.stringify({ hooks: GUARD }));
  expect(syncRuntime(root)).toEqual(["a"]);
  const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
  expect(market.plugins[1].hooks).toEqual(GUARD);
});
