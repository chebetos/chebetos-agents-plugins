import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { build, hostTarget } from "./build.ts";

let root: string;

function write(path: string, content: string): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

function makeRepo(native: string[]): void {
  write("plugins/demo/plugin.json", '{"name":"demo","version":"1.0.0"}');
  write("plugins/demo/skills/demo/SKILL.md", "---\nname: demo\ndescription: x\n---\n");
  write(
    "plugins/demo/skills/demo/package.json",
    JSON.stringify({ name: "demo-skill", private: true, chebetos: { native } }),
  );
  write(
    "plugins/demo/skills/demo/scripts/hi.ts",
    'export function main(argv: string[]): void {\n  console.log("hi " + argv.join(" "));\n}\nif (import.meta.main) main(process.argv.slice(2));\n',
  );
}

function untar(archive: string): string {
  const dir = mkdtempSync(join(tmpdir(), "untar-"));
  const res = Bun.spawnSync(["tar", "-xzf", archive, "-C", dir]);
  expect(res.exitCode).toBe(0);
  return dir;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "build-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("build", () => {
  test("produces a js bundle tarball that runs with node", async () => {
    makeRepo([]);
    const assets = await build(root, "demo", { targets: [] });
    const js = assets.find((a) => a.endsWith("demo-1.0.0-js.tar.gz"));
    expect(js).toBeDefined();
    const dir = untar(js as string);
    const run = Bun.spawnSync(["node", join(dir, "skills/demo/scripts/hi.js"), "x"]);
    expect(run.stdout.toString().trim()).toBe("hi x");
  });

  test("builds a js bundle with an empty skills directory for a plugin without scripts", async () => {
    write("plugins/demo/plugin.json", '{"name":"demo","version":"1.0.0"}');
    write("plugins/demo/skills/demo/SKILL.md", "---\nname: demo\ndescription: x\n---\n");
    const assets = await build(root, "demo", { targets: [] });
    expect(assets.map((a) => a.split("/").pop()).sort()).toEqual(["SHA256SUMS", "demo-1.0.0-js.tar.gz"]);
    const dir = untar(assets.find((a) => a.endsWith("-js.tar.gz")) as string);
    expect(statSync(join(dir, "skills")).isDirectory()).toBe(true);
    expect(readdirSync(join(dir, "skills"))).toEqual([]);
  });

  test("builds no native archive when no script opts in", async () => {
    makeRepo([]);
    const assets = await build(root, "demo", { targets: [hostTarget()] });
    expect(assets.filter((a) => /demo-1\.0\.0-(darwin|linux)-/.test(a))).toEqual([]);
  });

  test("builds one dispatcher binary per target with the bundles included", async () => {
    makeRepo(["hi"]);
    const target = hostTarget();
    const assets = await build(root, "demo", { targets: [target] });
    const archive = assets.find((a) => a.endsWith(`demo-1.0.0-${target.os}-${target.arch}.tar.gz`));
    expect(archive).toBeDefined();
    const dir = untar(archive as string);
    const bin = join(dir, "bin/demo");
    const out = (...args: string[]) => Bun.spawnSync([bin, ...args]).stdout.toString().trim();
    expect(out("--version")).toBe("1.0.0");
    expect(out("--list")).toBe("demo/hi");
    expect(out("demo", "hi", "y")).toBe("hi y");
    expect(readFileSync(join(dir, "skills/demo/scripts/hi.js"), "utf8")).toContain("hi ");
  }, 60_000);

  test("writes SHA256SUMS that match every asset", async () => {
    makeRepo(["hi"]);
    const assets = await build(root, "demo", { targets: [hostTarget()] });
    const sums = assets.find((a) => a.endsWith("SHA256SUMS"));
    expect(sums).toBeDefined();
    const lines = readFileSync(sums as string, "utf8").trim().split("\n");
    for (const asset of assets.filter((a) => a.endsWith(".tar.gz"))) {
      const hash = createHash("sha256").update(readFileSync(asset)).digest("hex");
      expect(lines).toContain(`${hash}  ${asset.split("/").pop()}`);
    }
  }, 60_000);
});
