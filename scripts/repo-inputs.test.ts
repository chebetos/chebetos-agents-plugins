import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { build } from "./build.ts";
import { PluginManifest, parseInput as parseBuild } from "./build.schema.ts";
import { check } from "./lib/schemas.ts";
import { main as filterSarif } from "./filter-sarif.ts";
import { parseInput as parseSarif } from "./filter-sarif.schema.ts";
import { syncRuntime } from "./sync-runtime.ts";
import { Jobs } from "./smoke-gate.schema.ts";
import { parseInput as parseSync } from "./sync-runtime.schema.ts";
import { validate } from "./validate.ts";
import { parseInput as parseValidate } from "./validate.schema.ts";

let root: string;

function write(path: string, content: unknown): string {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, typeof content === "string" ? content : JSON.stringify(content));
  return full;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "inputs-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("arguments", () => {
  test("filter-sarif takes exactly one existing .sarif file", () => {
    const file = write("a.sarif", { runs: [] });
    expect(parseSarif([file])).toEqual({ file });
    expect(() => parseSarif([])).toThrow("usage");
    expect(() => parseSarif([file, file])).toThrow("usage");
    expect(() => parseSarif([write("a.json", {})])).toThrow(".sarif");
    expect(() => parseSarif([join(root, "none.sarif")])).toThrow("does not exist");
  });

  test("build takes exactly one known plugin", () => {
    expect(parseBuild(["a"], ["a", "b"])).toEqual({ plugin: "a" });
    expect(() => parseBuild([], ["a"])).toThrow("usage");
    expect(() => parseBuild(["z"], ["a"])).toThrow("usage");
    expect(() => parseBuild(["a", "b"], ["a", "b"])).toThrow("usage");
  });

  test.each([
    ["sync-runtime", parseSync],
    ["validate", parseValidate],
  ])("%s takes no arguments", (_name, parse) => {
    expect(() => parse([])).not.toThrow();
    expect(() => parse(["--fix"])).toThrow("--fix");
  });
});

describe("files", () => {
  test("filter-sarif rejects a report without runs and leaves it unchanged", () => {
    const file = write("a.sarif", '{"runs":"x"}');
    expect(() => filterSarif([file])).toThrow("runs");
    expect(readFileSync(file, "utf8")).toBe('{"runs":"x"}');
  });

  test.each([
    ['{"name":"../x","version":"1.0.0"}', "name"],
    ['{"name":"demo","version":"one"}', "version"],
  ])("build rejects the manifest %s", async (manifest, field) => {
    write("plugins/demo/plugin.json", manifest);
    await expect(build(root, "demo", { targets: [] })).rejects.toThrow(field);
  });

  test("sync-runtime rejects a marketplace entry without name", () => {
    write("templates/runtime/com.claude-code/hooks/hooks.json", { hooks: {} });
    write(".claude-plugin/marketplace.json", { plugins: [{ source: "./plugins/a" }] });
    expect(() => syncRuntime(root)).toThrow("plugins.0.name");
  });

  test.each([
    [".claude-plugin/marketplace.json", "{ nope"],
    [".claude-plugin/marketplace.json", '{"plugins":{}}'],
    ["release-please-config.json", '{"packages":[1]}'],
    [".release-please-manifest.json", '{"plugins/demo":1}'],
    [".release-please-manifest.json", "{ nope"],
  ])("validate reports a malformed %s instead of crashing: %s", async (file, content) => {
    write(".claude-plugin/marketplace.json", { plugins: [] });
    write("release-please-config.json", { packages: {} });
    write(".release-please-manifest.json", {});
    write(file, content);

    const errors = await validate(root, { fetchSchema: async () => ({}) });

    expect(errors.some((e) => e.startsWith(file))).toBe(true);
  });

  test("validate requires a schema module for the repository scripts", async () => {
    write("scripts/tool.ts", "export {};\n");
    write("scripts/tool.test.ts", "export {};\n");
    write("scripts/lib/helper.ts", "export {};\n");

    const errors = await validate(root, { fetchSchema: async () => ({}) });

    expect(errors.filter((e) => e.includes(".schema.ts"))).toEqual([
      "scripts/tool.ts: needs tool.schema.ts to validate its external data (ADR 0015)",
    ]);
  });
});

describe("boundaries of the shared schemas", () => {
  const manifest = (name: string, version: string) => ({ name, version });

  test.each([
    ["a name of 64 characters", manifest("a".repeat(64), "1.0.0"), true],
    ["a name of 65 characters", manifest("a".repeat(65), "1.0.0"), false],
    ["an uppercase name", manifest("Demo", "1.0.0"), false],
    ["a name with a double hyphen", manifest("a--b", "1.0.0"), false],
    ["a pre-release version", manifest("demo", "1.0.0-rc.1"), true],
    ["a version with build metadata", manifest("demo", "1.0.0+build.5"), true],
    ["a version without a patch", manifest("demo", "1.0"), false],
  ])("plugin.json with %s", (_label, value, accepted) => {
    const run = () => check(PluginManifest, value, "plugin.json");
    if (accepted) expect(run).not.toThrow();
    else expect(run).toThrow("plugin.json");
  });

  const listing = (total_count: number, conclusion: string | null = "success") => ({
    total_count,
    jobs: [{ name: "smoke (ubuntu-latest)", conclusion, runner_name: "runner", steps: [] }],
  });

  test.each([
    ["a known conclusion", listing(1, "failure"), true],
    ["no conclusion yet", listing(1, null), true],
    ["an unknown conclusion", listing(1, "exploded"), false],
    ["a negative total", listing(-1), false],
    ["a fractional total", listing(1.5), false],
    ["a total that differs from the jobs", listing(2), false],
  ])("jobs listing with %s", (_label, value, accepted) => {
    const run = () => check(Jobs, value, "jobs.json");
    if (accepted) expect(run).not.toThrow();
    else expect(run).toThrow("jobs.json");
  });
});
