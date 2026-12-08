import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const TEMPLATE = resolve(import.meta.dir, "..", "templates", "runtime");
const OS = process.platform === "darwin" ? "darwin" : "linux";
const ARCH = process.arch === "arm64" ? "arm64" : "x64";

let tmp: string;
let plugin: string;
let data: string;
let server: ReturnType<typeof Bun.serve> | undefined;
let files: Map<string, Uint8Array | string>;

function write(path: string, content: string, mode?: number): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  if (mode) chmodSync(path, mode);
}

async function sh(cmd: string[], opts: { cwd?: string; env?: Record<string, string> } = {}) {
  const proc = Bun.spawn(cmd, {
    cwd: opts.cwd,
    env: { ...process.env, CLAUDE_PLUGIN_DATA: undefined, ...opts.env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, out, err };
}

function sha256(buf: Uint8Array): string {
  return new Bun.CryptoHasher("sha256").update(buf).digest("hex");
}

async function makeTarball(
  name: string,
  entries: Record<string, string>,
  exec: string[] = [],
): Promise<void> {
  const dir = mkdtempSync(join(tmp, "tar-"));
  for (const [path, content] of Object.entries(entries)) {
    write(join(dir, path), content, exec.includes(path) ? 0o755 : undefined);
  }
  const out = join(tmp, name);
  await sh(["tar", "-czf", out, "-C", dir, "."]);
  files.set(name, new Uint8Array(readFileSync(out)));
}

function publish(): string {
  const sums = [...files.entries()]
    .filter(([n]) => n.endsWith(".tar.gz"))
    .map(([n, buf]) => `${sha256(buf as Uint8Array)}  ${n}`)
    .join("\n");
  files.set("SHA256SUMS", `${sums}\n`);
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const name = new URL(req.url).pathname.split("/").pop() ?? "";
      const body = files.get(name);
      return body === undefined ? new Response("nf", { status: 404 }) : new Response(typeof body === "string" ? body : Buffer.from(body));
    },
  });
  return `http://localhost:${server.port}`;
}

const runSh = (...args: string[]) => sh([join(plugin, "scripts", "run.sh"), ...args]);
const run = (...args: string[]) => runSh("--data", data, ...args);
const hookCheck = (dir: string) =>
  sh([join(plugin, "scripts", "run.sh"), "--check"], { env: { CLAUDE_PLUGIN_DATA: dir } });
const initSh = (base: string, ...args: string[]) =>
  sh([join(plugin, "skills", "init", "scripts", "init.sh"), ...args], {
    env: { CHEBETOS_RELEASE_BASE: base },
  });
const init = (base: string, ...args: string[]) => initSh(base, "--data", data, ...args);

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "runtime-"));
  plugin = join(tmp, "plugin");
  data = join(tmp, "plugin data");
  files = new Map();
  cpSync(TEMPLATE, plugin, { recursive: true });
  write(join(plugin, "plugin.json"), '{\n  "name": "demo",\n  "version": "1.0.0"\n}\n');
  write(join(plugin, "skills/demo/package.json"), '{\n  "name": "demo-skill",\n  "private": true\n}\n');
});

afterEach(() => {
  server?.stop(true);
  server = undefined;
  rmSync(tmp, { recursive: true, force: true });
});

describe("init.sh --detect", () => {
  test("reports platform and runtimes as JSON", async () => {
    const res = await initSh("http://unused", "--detect");
    expect(res.code).toBe(0);
    const info = JSON.parse(res.out) as Record<string, unknown>;
    expect(info.os).toBe(OS);
    expect(info.arch).toBe(ARCH);
    expect(info).toHaveProperty("bun");
    expect(info).toHaveProperty("node");
    expect(info).toHaveProperty("pnpm");
    expect(info.has_native_scripts).toBe(false);
  });

  test("flags plugins with native scripts", async () => {
    write(
      join(plugin, "skills/demo/package.json"),
      '{\n  "name": "demo-skill",\n  "chebetos": { "native": ["hi"] }\n}\n',
    );
    expect(JSON.parse((await initSh("http://unused", "--detect")).out).has_native_scripts).toBe(true);
  });
});

describe("run.sh --check", () => {
  test("warns when init has not been run", async () => {
    const res = await run("--check");
    expect(res.code).toBe(0);
    expect(res.out).toContain("init");
  });

  test("is silent after a healthy install and warns on version drift", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", { "skills/demo/scripts/hi.js": "console.log('hi')" });
    const base = publish();
    expect((await init(base, "js")).code).toBe(0);
    expect((await run("--check")).out).toBe("");
    write(join(plugin, "plugin.json"), '{\n  "name": "demo",\n  "version": "2.0.0"\n}\n');
    expect((await run("--check")).out).toContain("init");
  });
});

describe("data directory", () => {
  test("the hook sees an install that a skill made with --data", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", { "skills/demo/scripts/hi.js": "console.log('hi')" });
    expect((await init(publish(), "js")).code).toBe(0);
    const hook = await hookCheck(data);
    expect(hook.code).toBe(0);
    expect(hook.out).toBe("");
  });

  test("fails without --data and CLAUDE_PLUGIN_DATA", async () => {
    for (const res of [
      await runSh("demo", "hi"),
      await runSh("--data", "", "demo", "hi"),
      await initSh("http://unused", "js"),
    ]) {
      expect(res.code).toBe(2);
      expect(res.err).toContain("--data");
    }
  });
});

describe("js mode", () => {
  test("downloads, verifies and runs a bundle", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", {
      "skills/demo/scripts/hi.js": "console.log('hi ' + process.argv[2])",
    });
    const base = publish();
    const res = await init(base, "js");
    expect(res.code).toBe(0);
    const out = await run("demo", "hi", "there");
    expect(out.code).toBe(0);
    expect(out.out.trim()).toBe("hi there");
  });

  test("rejects a checksum mismatch and writes nothing", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", { "skills/demo/scripts/hi.js": "console.log('hi')" });
    files.set("demo-1.0.0-js.tar.gz", new Uint8Array([1, 2, 3]));
    const base = publish();
    files.set("demo-1.0.0-js.tar.gz", new Uint8Array([9, 9, 9]));
    const res = await init(base, "js");
    expect(res.code).not.toBe(0);
    expect(res.err.toLowerCase()).toContain("checksum");
    expect((await run("--check")).out).toContain("init");
  });

  test("replaces the previous runtime when init is repeated", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", { "skills/demo/scripts/hi.js": "console.log('hi')" });
    const base = publish();
    expect((await init(base, "js")).code).toBe(0);
    const stale = join(data, "runtime/1.0.0/skills/demo/scripts/stale.js");
    write(stale, "");
    expect((await init(base, "js")).code).toBe(0);
    expect(existsSync(stale)).toBe(false);
    expect((await run("demo", "hi")).out.trim()).toBe("hi");
  });

  test("refuses to run after a plugin update until init is repeated", async () => {
    await makeTarball("demo-1.0.0-js.tar.gz", { "skills/demo/scripts/hi.js": "console.log('hi')" });
    await init(publish(), "js");
    write(join(plugin, "plugin.json"), '{\n  "name": "demo",\n  "version": "2.0.0"\n}\n');
    const res = await run("demo", "hi");
    expect(res.code).not.toBe(0);
    expect(res.err).toContain("init");
  });
});

describe("source mode", () => {
  test("installs from the lockfile and runs the TypeScript script", async () => {
    const skill = join(plugin, "skills/demo");
    write(join(skill, "scripts/hi.ts"), "console.log('ts ' + process.argv[2]);\n");
    const lock = await sh(["pnpm", "install", "--lockfile-only"], { cwd: skill });
    expect(lock.code).toBe(0);
    const res = await init("http://unused", "source");
    expect(res.code).toBe(0);
    const out = await run("demo", "hi", "x");
    expect(out.code).toBe(0);
    expect(out.out.trim()).toBe("ts x");
  });
});

describe("native mode", () => {
  test("uses the dispatcher binary for native scripts and bundles for the rest", async () => {
    await makeTarball(
      `demo-1.0.0-${OS}-${ARCH}.tar.gz`,
      {
        "bin/demo": '#!/bin/sh\nif [ "$1" = "--list" ]; then echo demo/hi; exit 0; fi\necho "native $@"\n',
        "skills/demo/scripts/other.js": "console.log('js other')",
      },
      ["bin/demo"],
    );
    const base = publish();
    expect((await init(base, "native")).code).toBe(0);
    expect((await run("demo", "hi", "a")).out.trim()).toBe("native demo hi a");
    expect((await run("demo", "other")).out.trim()).toBe("js other");
  });
});
