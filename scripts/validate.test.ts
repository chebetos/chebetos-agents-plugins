import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { syncRuntime } from "./sync-runtime.ts";
import { validate } from "./validate.ts";

const SCHEMA_URL = "https://example.test/plugin.schema.json";
const PLUGIN_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: ["$schema", "name", "version"],
  properties: {
    $schema: { type: "string" },
    name: { type: "string", pattern: "^[a-z0-9.-]+$" },
    version: { type: "string" },
  },
  additionalProperties: false,
};
const fetchSchema = async (): Promise<object> => PLUGIN_SCHEMA;

let root: string;

function write(path: string, content: unknown): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, typeof content === "string" ? content : JSON.stringify(content, null, 2));
}

function makeRepo(version = "0.1.0"): void {
  write("plugins/demo/plugin.json", { $schema: SCHEMA_URL, name: "demo", version });
  write(
    "plugins/demo/skills/demo/SKILL.md",
    "---\nname: demo\ndescription: Demo skill.\n---\nBody\n",
  );
  write(".claude-plugin/marketplace.json", {
    name: "m",
    plugins: [{ name: "demo", source: "./plugins/demo", version }],
  });
  write("release-please-config.json", { packages: { "plugins/demo": { component: "demo" } } });
  write(".release-please-manifest.json", { "plugins/demo": version });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "validate-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("validate", () => {
  test("accepts a consistent repo", async () => {
    makeRepo();
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects unknown plugin.json fields", async () => {
    makeRepo();
    write("plugins/demo/plugin.json", {
      $schema: SCHEMA_URL,
      name: "demo",
      version: "0.1.0",
      hooks: {},
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("plugins/demo/plugin.json"))).toBe(true);
  });

  test("rejects a plugin.json without $schema", async () => {
    makeRepo();
    write("plugins/demo/plugin.json", { name: "demo", version: "0.1.0" });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("$schema"))).toBe(true);
  });

  test("rejects a runtime call in a skill without the plugin data directory", async () => {
    makeRepo();
    for (const call of [
      "---\nname: demo\ndescription: D.\nallowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh demo hi)\n---\n",
      "---\nname: demo\ndescription: D.\n---\nRun `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh demo hi`.\n",
      "---\nname: demo\ndescription: D.\n---\nRun `init.sh js`.\n",
    ]) {
      write("plugins/demo/skills/demo/SKILL.md", call);
      const errors = await validate(root, { fetchSchema });
      expect(errors.some((e) => e.includes("--data"))).toBe(true);
    }
  });

  test("accepts runtime calls with the data directory and plain mentions", async () => {
    makeRepo();
    write(
      "plugins/demo/skills/demo/SKILL.md",
      '---\nname: demo\ndescription: D.\n---\nRun `scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" demo hi`, then `init.sh --detect`; `init.sh` installs.\n',
    );
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects plugin variables in the references of a skill that is not a Reference skill", async () => {
    makeRepo();
    for (const variable of ["${CLAUDE_PLUGIN_ROOT}", "${CLAUDE_PLUGIN_DATA}"]) {
      write("plugins/demo/skills/demo/references/a.md", `Write to ${variable}/staging.\n`);
      const errors = await validate(root, { fetchSchema });
      expect(errors.some((e) => e.includes("references/a.md") && e.includes("literal"))).toBe(true);
    }
  });

  test("allows a Reference skill to document the plugin variables", async () => {
    makeRepo();
    write(
      "plugins/demo/skills/demo/SKILL.md",
      "---\nname: demo\ndescription: D.\ndisable-model-invocation: true\nmetadata:\n  kind: reference\n---\nRead [a](references/a.md) when asking about variables.\n",
    );
    for (const file of ["SOURCES.md", "DECISIONS.md", "HISTORY.md"]) write(`plugins/demo/skills/demo/${file}`, "x\n");
    write("plugins/demo/skills/demo/references/a.md", "`${CLAUDE_PLUGIN_DATA}` keeps state.\n");
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects a skill name that differs from its directory", async () => {
    makeRepo();
    write(
      "plugins/demo/skills/demo/SKILL.md",
      "---\nname: other\ndescription: Demo skill.\n---\n",
    );
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("SKILL.md") && e.includes("name"))).toBe(true);
  });

  test("rejects a skill without description", async () => {
    makeRepo();
    write("plugins/demo/skills/demo/SKILL.md", "---\nname: demo\n---\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("description"))).toBe(true);
  });

  test("rejects an invalid skill name", async () => {
    makeRepo();
    write("plugins/demo/skills/Bad_Name/SKILL.md", "---\nname: Bad_Name\ndescription: x\n---\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("Bad_Name"))).toBe(true);
  });

  test("rejects marketplace version drift", async () => {
    makeRepo();
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [{ name: "demo", source: "./plugins/demo", version: "0.2.0" }],
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("marketplace.json") && e.includes("version"))).toBe(true);
  });

  test("rejects a plugin missing from the marketplace", async () => {
    makeRepo();
    write(".claude-plugin/marketplace.json", { name: "m", plugins: [] });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("demo") && e.includes("marketplace"))).toBe(true);
  });

  test("reports a malformed plugin.json once and keeps the plugin listed", async () => {
    makeRepo();
    write("plugins/demo/plugin.json", "{ not json");
    const errors = await validate(root, { fetchSchema });
    expect(errors.filter((e) => e.includes("plugins/demo/plugin.json"))).toHaveLength(1);
    expect(errors.some((e) => e.includes("missing from the marketplace"))).toBe(false);
  });

  test("reports one problem for an empty skill name", async () => {
    makeRepo();
    write("plugins/demo/skills/demo/SKILL.md", '---\nname: ""\ndescription: Demo skill.\n---\nBody\n');
    const errors = await validate(root, { fetchSchema });
    expect(errors.filter((e) => e.includes("name"))).toHaveLength(1);
  });

  test("rejects a marketplace source that is a list", async () => {
    makeRepo();
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [{ name: "demo", source: [], version: "0.1.0" }],
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("plugins.0.source"))).toBe(true);
    expect(errors.some((e) => e.includes("external source"))).toBe(false);
  });

  test("rejects a release-please package that is a list", async () => {
    makeRepo();
    write("release-please-config.json", { packages: { "plugins/demo": [] } });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("release-please-config.json") && e.includes("plugins/demo"))).toBe(true);
  });

  test("rejects marketplace hooks that are not an inline object", async () => {
    makeRepo();
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [
        { name: "demo", source: "./plugins/demo", version: "0.1.0", hooks: "./missing/hooks.json" },
      ],
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("hooks"))).toBe(true);
  });

  test("requires release-please registration", async () => {
    makeRepo();
    rmSync(join(root, "release-please-config.json"));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("release-please-config.json"))).toBe(true);
  });

  test("rejects release-please manifest version drift", async () => {
    makeRepo();
    write(".release-please-manifest.json", { "plugins/demo": "0.0.9" });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes(".release-please-manifest.json"))).toBe(true);
  });

  const MCP_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json";
  const stdio = (server: object) => ({
    $schema: MCP_SCHEMA,
    mcpServers: { s: { type: "stdio", command: "node", ...server } },
  });
  const MCP = stdio({ args: ["${PLUGIN_ROOT}/s.js"] });
  const anySchema = async (url: string) => (url === SCHEMA_URL ? PLUGIN_SCHEMA : { type: "object" });
  const mcpErrors = async () => validate(root, { fetchSchema: anySchema });
  const sourceErrors = async (source: unknown) => {
    makeRepo();
    write("plugins/demo/mcp.json", source);
    syncRuntime(root);
    return mcpErrors();
  };

  test.each([
    ["a command with a path", { command: "bin/s" }, '"command"'],
    ["an absolute command", { command: "/usr/bin/s" }, '"command"'],
    ["a command that leaves the plugin", { command: "./../s" }, ".."],
    ["a relative cwd without ./", { cwd: "data" }, '"cwd"'],
    ["a cwd that leaves the plugin", { cwd: "${PLUGIN_ROOT}/../x" }, ".."],
    ["a variable in command", { command: "${PLUGIN_ROOT}" }, "variables"],
    ["another variable in args", { args: ["${HOME}"] }, "variables"],
    ["another variable in env", { env: { A: "${TOKEN:-x}" } }, "variables"],
    ["a variable in url", { type: "sse", command: undefined, url: "https://x.test/${PLUGIN_ROOT}" }, "variables"],
    ["a variable in headers", { type: "sse", command: undefined, headers: { A: "${TOKEN}" } }, "variables"],
  ])("rejects %s in mcp.json", async (_, server, text) => {
    const errors = await sourceErrors(stdio(server));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((e) => e.startsWith('plugins/demo/mcp.json: server "s"'))).toBe(true);
    expect(errors.join("\n")).toContain(text);
  });

  test.each([
    { command: "./bin/s", cwd: "./data" },
    { cwd: "${PLUGIN_DATA}" },
    { cwd: "${PLUGIN_ROOT}/a", env: { A: "${PLUGIN_DATA}/b" } },
  ])("accepts %o in mcp.json", async (server) => {
    expect(await sourceErrors(stdio(server))).toEqual([]);
  });

  test("requires the canonical $schema in mcp.json", async () => {
    const errors = await sourceErrors({ ...MCP, $schema: "https://example.test/other.json" });
    expect(errors).toEqual([`plugins/demo/mcp.json: "$schema" must be ${MCP_SCHEMA}`]);
  });

  test.each(["{", { $schema: MCP_SCHEMA, mcpServers: null }])(
    "reports an mcp.json it cannot translate: %o",
    async (source) => {
      makeRepo();
      write("plugins/demo/mcp.json", source);
      write("plugins/demo/.mcp.json", { mcpServers: {} });
      const errors = await mcpErrors();
      expect(errors.some((e) => e.startsWith("plugins/demo/mcp.json: cannot be translated"))).toBe(true);
    },
  );

  test("requires the .mcp.json generated from mcp.json", async () => {
    makeRepo();
    write("plugins/demo/mcp.json", MCP);
    expect(await mcpErrors()).toEqual(["plugins/demo/.mcp.json: missing (run `pnpm sync-runtime`)"]);
    write("plugins/demo/.mcp.json", MCP);
    expect(await mcpErrors()).toEqual(["plugins/demo/.mcp.json: differs from mcp.json (run `pnpm sync-runtime`)"]);
    syncRuntime(root);
    expect(await mcpErrors()).toEqual([]);
  });

  test("rejects a .mcp.json without mcp.json", async () => {
    makeRepo();
    write("plugins/demo/.mcp.json", { mcpServers: {} });
    expect(await mcpErrors()).toEqual(["plugins/demo/.mcp.json: has no mcp.json to be generated from (run `pnpm sync-runtime`)"]);
  });

  test("validates mcp.json when present", async () => {
    makeRepo();
    write("plugins/demo/mcp.json", { $schema: SCHEMA_URL, name: "x", version: "1", extra: 1 });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("mcp.json"))).toBe(true);
  });
});

describe("runtime checks", () => {
  const TEMPLATES = resolve(import.meta.dir, "..", "templates");

  function makeRuntimeRepo(): void {
    makeRepo();
    cpSync(TEMPLATES, join(root, "templates"), { recursive: true });
    cpSync(join(TEMPLATES, "runtime"), join(root, "plugins/demo"), { recursive: true });
    write("plugins/demo/skills/demo/scripts/hi.ts", 'import { parseInput } from "./hi.schema.ts";\n');
    write("plugins/demo/skills/demo/scripts/hi.schema.ts", "export const parseInput = (): void => {};\n");
    write("plugins/demo/skills/demo/package.json", { name: "demo-skill", private: true });
    write("plugins/demo/skills/demo/pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [
        {
          name: "demo",
          source: "./plugins/demo",
          version: "0.1.0",
          hooks: JSON.parse(
            readFileSync(join(TEMPLATES, "runtime/com.claude-code/hooks/hooks.json"), "utf8"),
          ).hooks,
        },
      ],
    });
  }

  test("accepts a plugin with scripts and a synced runtime", async () => {
    makeRuntimeRepo();
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("requires package.json and a lockfile next to scripts", async () => {
    makeRuntimeRepo();
    rmSync(join(root, "plugins/demo/skills/demo/pnpm-lock.yaml"));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("pnpm-lock.yaml"))).toBe(true);
  });

  test("requires a schema module for every entrypoint", async () => {
    makeRuntimeRepo();
    rmSync(join(root, "plugins/demo/skills/demo/scripts/hi.schema.ts"));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("hi.ts") && e.includes("hi.schema.ts"))).toBe(true);
  });

  const IMPORTS: [string, string, boolean][] = [
    ["a value import", 'import { parseInput } from "./hi.schema.ts";', true],
    ["a multi-line import", 'import {\n  Other,\n  parseInput,\n  type Input,\n} from "./hi.schema.ts";', true],
    ["a renamed import", 'import { parseInput as parse } from "./hi.schema.ts";', true],
    ["a type-only import", 'import type { parseInput } from "./hi.schema.ts";', false],
    ["a type-only name", 'import { type parseInput } from "./hi.schema.ts";', false],
    ["a bare import", 'import "./hi.schema.ts";', false],
    ["another name", 'import { Other } from "./hi.schema.ts";', false],
    ["a line comment", '// import { parseInput } from "./hi.schema.ts";', false],
    ["a block comment", '/*\nimport { parseInput } from "./hi.schema.ts";\n*/', false],
    ["another module", 'import { parseInput } from "./other.schema.ts";', false],
  ];

  for (const [name, source, accepted] of IMPORTS) {
    test(`${accepted ? "accepts" : "rejects"} ${name} of the schema module`, async () => {
      makeRuntimeRepo();
      write("plugins/demo/skills/demo/scripts/hi.ts", `${source}\nexport {};\n`);
      const errors = await validate(root, { fetchSchema });
      expect(errors.some((e) => e.includes("hi.ts") && e.includes("parseInput"))).toBe(!accepted);
    });
  }

  test("requires the runtime files", async () => {
    makeRuntimeRepo();
    rmSync(join(root, "plugins/demo/scripts/run.sh"));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("scripts/run.sh"))).toBe(true);
  });

  test("rejects runtime copies that differ from the template", async () => {
    makeRuntimeRepo();
    write("plugins/demo/scripts/run.sh", "#!/bin/sh\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("scripts/run.sh") && e.includes("template"))).toBe(true);
  });

  test("requires the marketplace hooks entry", async () => {
    makeRuntimeRepo();
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [{ name: "demo", source: "./plugins/demo", version: "0.1.0" }],
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("hooks"))).toBe(true);
  });

  const OWN_HOOKS = {
    PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "python3", args: ["guard.py"] }] }],
  };

  function runtimeHooksOf(): Record<string, unknown> {
    return JSON.parse(readFileSync(join(TEMPLATES, "runtime/com.claude-code/hooks/hooks.json"), "utf8")).hooks;
  }

  function setEntryHooks(hooks: unknown): void {
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [{ name: "demo", source: "./plugins/demo", version: "0.1.0", hooks }],
    });
  }

  test("accepts entry hooks merged from the runtime and the plugin's own hooks", async () => {
    makeRuntimeRepo();
    write("plugins/demo/com.claude-code/hooks/plugin-hooks.json", { hooks: OWN_HOOKS });
    setEntryHooks({ ...runtimeHooksOf(), ...OWN_HOOKS });
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects entry hooks that lack the plugin's own hooks", async () => {
    makeRuntimeRepo();
    write("plugins/demo/com.claude-code/hooks/plugin-hooks.json", { hooks: OWN_HOOKS });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("hooks") && e.includes("sync-runtime"))).toBe(true);
  });

  test("rejects an unparseable plugin-hooks.json", async () => {
    makeRuntimeRepo();
    write("plugins/demo/com.claude-code/hooks/plugin-hooks.json", "{ not json");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("plugin-hooks.json"))).toBe(true);
  });

  test("requires the own hooks of a plugin without scripts in its entry", async () => {
    makeRepo();
    write("plugins/demo/com.claude-code/hooks/plugin-hooks.json", { hooks: OWN_HOOKS });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("hooks") && e.includes("sync-runtime"))).toBe(true);
    setEntryHooks(OWN_HOOKS);
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects native names that are not entrypoints", async () => {
    makeRuntimeRepo();
    write("plugins/demo/skills/demo/package.json", {
      name: "demo-skill",
      private: true,
      chebetos: { native: ["missing"] },
    });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("missing"))).toBe(true);
  });
});

describe("external marketplace entries", () => {
  const SHA = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0";

  function withExternal(source: unknown): void {
    makeRepo();
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [
        { name: "demo", source: "./plugins/demo", version: "0.1.0" },
        { name: "ext", source },
      ],
    });
  }

  test("accepts a github entry pinned by sha without plugin.json", async () => {
    withExternal({ source: "github", repo: "o/r", sha: SHA });
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("accepts a git-subdir entry pinned by sha", async () => {
    withExternal({ source: "git-subdir", url: "o/r", path: "p/x", sha: SHA });
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("requires a sha on external entries", async () => {
    withExternal({ source: "github", repo: "o/r", ref: "main" });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes('"ext"') && e.includes("sha"))).toBe(true);
  });

  test("rejects a short or uppercase sha", async () => {
    withExternal({ source: "github", repo: "o/r", sha: "ABC123" });
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes('"ext"') && e.includes("sha"))).toBe(true);
  });
});

describe("reference skills", () => {
  const SKILL = "plugins/demo/skills/ref";
  const FM = "---\nname: ref\ndescription: Reference for X.\ndisable-model-invocation: true\nmetadata:\n  kind: reference\n---\n";
  const INDEX = "# Ref\n\n- [guide](references/guide.md) - load when you need the usage guide.\n";

  function makeRef(): void {
    makeRepo();
    write(`${SKILL}/SKILL.md`, FM + INDEX);
    write(`${SKILL}/references/guide.md`, "# Guide\n");
    for (const f of ["SOURCES", "DECISIONS", "HISTORY"]) write(`${SKILL}/${f}.md`, `# ${f}\n`);
  }

  const lines = (n: number): string => `# Doc\n${"line\n".repeat(n - 1)}`;

  test("accepts a complete reference skill", async () => {
    makeRef();
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test.each(["SOURCES.md", "DECISIONS.md", "HISTORY.md"])("requires %s", async (file) => {
    makeRef();
    rmSync(join(root, SKILL, file));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes(file))).toBe(true);
  });

  test("requires disable-model-invocation: true", async () => {
    makeRef();
    write(`${SKILL}/SKILL.md`, FM.replace("disable-model-invocation: true\n", "") + INDEX);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("disable-model-invocation"))).toBe(true);
  });

  test("requires every top-level reference to be indexed in SKILL.md", async () => {
    makeRef();
    write(`${SKILL}/references/extra.md`, "# Extra\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("extra.md") && e.includes("index"))).toBe(true);
  });

  test("rejects index links to missing files", async () => {
    makeRef();
    write(`${SKILL}/SKILL.md`, `${FM}${INDEX}- [gone](references/gone.md) - load when gone.\n`);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("gone.md"))).toBe(true);
  });

  test("requires a when-to-load hint on index links", async () => {
    makeRef();
    write(`${SKILL}/SKILL.md`, `${FM}# Ref\n\n- [guide](references/guide.md)\n`);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("guide.md") && e.includes("when"))).toBe(true);
  });

  test("indexes a split topic through its index.md", async () => {
    makeRef();
    write(`${SKILL}/SKILL.md`, `${FM}# Ref\n\n- [patterns](references/patterns/index.md) - load for any pattern question.\n`);
    rmSync(join(root, SKILL, "references/guide.md"));
    write(`${SKILL}/references/patterns/index.md`, "# Patterns\n");
    write(`${SKILL}/references/patterns/a.md`, "# A\n");
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("requires index.md in reference subfolders", async () => {
    makeRef();
    write(`${SKILL}/references/patterns/a.md`, "# A\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("patterns") && e.includes("index.md"))).toBe(true);
  });

  test("accepts a document of 300 lines without warnings", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, lines(300));
    const warnings: string[] = [];
    expect(await validate(root, { fetchSchema, warnings })).toEqual([]);
    expect(warnings).toEqual([]);
  });

  test("warns above 300 lines", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, lines(301));
    const warnings: string[] = [];
    expect(await validate(root, { fetchSchema, warnings })).toEqual([]);
    expect(warnings.some((w) => w.includes("guide.md") && w.includes("301"))).toBe(true);
  });

  test("fails above 500 lines", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, lines(501));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("guide.md") && e.includes("501"))).toBe(true);
  });

  test("applies the length limit to references of ordinary skills", async () => {
    makeRepo();
    write("plugins/demo/skills/demo/references/big.md", lines(501));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("big.md"))).toBe(true);
  });

  test("accepts a cross-document link with a when-to-read hint", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, "# Guide\n\nFor smells read [smells](smells.md) when reviewing code.\n");
    write(`${SKILL}/references/smells.md`, "# Smells\n");
    write(`${SKILL}/SKILL.md`, `${FM}${INDEX}- [smells](references/smells.md) - load when reviewing code.\n`);
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects a broken cross-document link", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, "# Guide\n\nRead [x](nowhere.md) when you are curious.\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("guide.md") && e.includes("nowhere.md"))).toBe(true);
  });

  test("requires a when-to-read hint on cross-document links", async () => {
    makeRef();
    write(`${SKILL}/references/guide.md`, "# Guide\n\n[smells](smells.md)\n");
    write(`${SKILL}/references/smells.md`, "# Smells\n");
    write(`${SKILL}/SKILL.md`, `${FM}${INDEX}- [smells](references/smells.md) - load when reviewing code.\n`);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("guide.md") && e.includes("when"))).toBe(true);
  });

  test("ignores links inside code fences and external links", async () => {
    makeRef();
    write(
      `${SKILL}/references/guide.md`,
      "# Guide\n\n```md\n[x](nowhere.md)\n```\n\nSee [site](https://example.com).\n",
    );
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects committed PDF and EPUB files", async () => {
    makeRef();
    write(`${SKILL}/book.pdf`, "x");
    write(`${SKILL}/book.EPUB`, "x");
    const errors = await validate(root, { fetchSchema });
    expect(errors.filter((e) => e.includes("book."))).toHaveLength(2);
  });
});

describe("plugin subagents", () => {
  const AGENT = "---\nname: helper\ndescription: Does a thing.\nmodel: sonnet\ncolor: purple\ntools: Read, Grep\n---\nBody\n";

  function withAgent(agent: string, listed: string[] | null = ["./com.claude-code/agents/helper.md"]): void {
    makeRepo();
    write("plugins/demo/com.claude-code/agents/helper.md", agent);
    write(".claude-plugin/marketplace.json", {
      name: "m",
      plugins: [{ name: "demo", source: "./plugins/demo", version: "0.1.0", ...(listed ? { agents: listed } : {}) }],
    });
  }

  test("accepts a listed, well-formed agent", async () => {
    withAgent(AGENT);
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test("rejects an agent that is not listed in the marketplace entry", async () => {
    withAgent(AGENT, null);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("helper.md") && e.includes("agents"))).toBe(true);
  });

  test("rejects a listed agent file that does not exist", async () => {
    withAgent(AGENT, ["./com.claude-code/agents/helper.md", "./com.claude-code/agents/ghost.md"]);
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("ghost.md"))).toBe(true);
  });

  test("rejects a name that differs from the file name", async () => {
    withAgent(AGENT.replace("name: helper", "name: other"));
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("helper.md") && e.includes("name"))).toBe(true);
  });

  test("rejects a missing model, an invalid color and missing tools", async () => {
    withAgent("---\nname: helper\ndescription: Does a thing.\ncolor: teal\n---\n");
    const errors = await validate(root, { fetchSchema });
    expect(errors.some((e) => e.includes("model"))).toBe(true);
    expect(errors.some((e) => e.includes("color"))).toBe(true);
    expect(errors.some((e) => e.includes("tools"))).toBe(true);
  });

  test("accepts disallowedTools instead of tools", async () => {
    withAgent(AGENT.replace("tools: Read, Grep", "disallowedTools: Write"));
    expect(await validate(root, { fetchSchema })).toEqual([]);
  });

  test.each(["hooks: {}", "permissionMode: plan", "mcpServers: {}"])(
    "rejects %s, which plugin subagents ignore",
    async (field) => {
      withAgent(AGENT.replace("tools: Read, Grep", `tools: Read, Grep\n${field}`));
      const errors = await validate(root, { fetchSchema });
      expect(errors.some((e) => e.includes("ignored"))).toBe(true);
    },
  );
});
