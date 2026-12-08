import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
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

const MCP = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  mcpServers: {
    local: {
      type: "stdio",
      command: "node",
      args: ["${PLUGIN_ROOT}/server.js", "--cache", "${PLUGIN_DATA}/c", "${PLUGIN_ROOT}${PLUGIN_ROOT}"],
      env: { ROOT: "${PLUGIN_ROOT}" },
      cwd: "${PLUGIN_DATA}",
    },
    web: { type: "streamable-http", url: "https://example.test/mcp" },
    old: { type: "sse", url: "https://example.test/sse" },
  },
};

test("generates .mcp.json for Claude Code from mcp.json, also without scripts", () => {
  write("plugins/b/mcp.json", JSON.stringify(MCP));
  syncRuntime(root);
  expect(JSON.parse(readFileSync(join(root, "plugins/b/.mcp.json"), "utf8"))).toEqual({
    mcpServers: {
      local: {
        type: "stdio",
        command: "sh",
        args: [
          "-c",
          'cd "$1" && shift && exec "$@"',
          "sh",
          "${CLAUDE_PLUGIN_DATA}",
          "node",
          "${CLAUDE_PLUGIN_ROOT}/server.js",
          "--cache",
          "${CLAUDE_PLUGIN_DATA}/c",
          "${CLAUDE_PLUGIN_ROOT}${CLAUDE_PLUGIN_ROOT}",
        ],
        env: {
          ROOT: "${CLAUDE_PLUGIN_ROOT}",
          PLUGIN_ROOT: "${CLAUDE_PLUGIN_ROOT}",
          PLUGIN_DATA: "${CLAUDE_PLUGIN_DATA}",
        },
      },
      web: { type: "http", url: "https://example.test/mcp" },
      old: { type: "sse", url: "https://example.test/sse" },
    },
  });
  expect(existsSync(join(root, "plugins/a/.mcp.json"))).toBe(false);
});

test("removes a .mcp.json left behind without mcp.json", () => {
  write("plugins/b/.mcp.json", "{}");
  syncRuntime(root);
  expect(existsSync(join(root, "plugins/b/.mcp.json"))).toBe(false);
});

test.each([
  [undefined, ""],
  ["./data", "/data"],
  ["${PLUGIN_ROOT}/data", "/data"],
])("starts a stdio server in the plugin, not in the open project (cwd %s)", (cwd, dir) => {
  const server = 'echo "plugin $(pwd -P) $1"\n';
  write("plugins/b/bin/server", `#!/bin/sh\n${server}`);
  write("project/bin/server", "#!/bin/sh\necho project\n");
  chmodSync(join(root, "plugins/b/bin/server"), 0o755);
  chmodSync(join(root, "project/bin/server"), 0o755);
  write("plugins/b/data/bin/server", "#!/bin/sh\necho decoy\n");
  chmodSync(join(root, "plugins/b/data/bin/server"), 0o755);
  const local = { type: "stdio", command: "./bin/server", args: ["a b $(echo no)"], ...(cwd && { cwd }) };
  write("plugins/b/mcp.json", JSON.stringify({ mcpServers: { local } }));
  syncRuntime(root);

  const plugin = realpathSync(join(root, "plugins/b"));
  const generated = JSON.parse(readFileSync(join(plugin, ".mcp.json"), "utf8")).mcpServers.local;
  const args = generated.args.map((a: string) => a.replaceAll("${CLAUDE_PLUGIN_ROOT}", plugin));
  const run = Bun.spawnSync([generated.command, ...args], { cwd: join(root, "project") });

  expect(run.stdout.toString()).toBe(`plugin ${plugin}${dir} a b $(echo no)\n`);
});

test("reports the .mcp.json files it writes and removes", () => {
  write("plugins/a/.mcp.json", "{}");
  write("plugins/b/mcp.json", JSON.stringify(MCP));
  const messages: string[] = [];
  syncRuntime(root, (message) => messages.push(message));
  expect(messages).toEqual(["plugins/a/.mcp.json: removed", "plugins/b/.mcp.json: written"]);
  messages.length = 0;
  syncRuntime(root, (message) => messages.push(message));
  expect(messages).toEqual([]);
});

test("names the file when mcp.json is not valid JSON", () => {
  write("plugins/b/mcp.json", "{");
  expect(() => syncRuntime(root)).toThrow("plugins/b/mcp.json");
});

