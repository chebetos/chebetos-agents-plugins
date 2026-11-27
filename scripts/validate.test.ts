import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
    write("plugins/demo/skills/demo/scripts/hi.ts", "export {};\n");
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
