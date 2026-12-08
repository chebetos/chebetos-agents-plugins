#!/usr/bin/env bun
/**
 * Builds the release assets of a plugin: JS bundles, one native dispatcher
 * binary per platform (only for scripts that opt in) and SHA256SUMS.
 * Needs `bun` because it uses `Bun.build` and `bun build --compile`.
 */
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PluginManifest, parseInput } from "./build.schema.ts";
import { listDirs, skillEntrypoints, skillNativeScripts } from "./lib/plugins.ts";
import { check } from "./lib/schemas.ts";

export interface Target {
  os: "darwin" | "linux";
  arch: "arm64" | "x64";
}

export const ALL_TARGETS: Target[] = [
  { os: "darwin", arch: "arm64" },
  { os: "darwin", arch: "x64" },
  { os: "linux", arch: "arm64" },
  { os: "linux", arch: "x64" },
];

export interface BuildOptions {
  targets?: Target[];
  outDir?: string;
}

/**
 * Return the platform this process runs on, as a build target.
 *
 * @returns The host operating system and architecture.
 */
export function hostTarget(): Target {
  return {
    os: process.platform === "darwin" ? "darwin" : "linux",
    arch: process.arch === "arm64" ? "arm64" : "x64",
  };
}

function run(cmd: string[], cwd?: string): void {
  const res = Bun.spawnSync(cmd, { cwd, env: { ...process.env, COPYFILE_DISABLE: "1" } });
  if (res.exitCode !== 0) {
    throw new Error(`${cmd.join(" ")} failed: ${res.stderr.toString()}`);
  }
}

function tar(archive: string, dir: string): void {
  run(["tar", "-czf", archive, "-C", dir, "."]);
}

function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/**
 * Build the release assets of one plugin.
 *
 * @param root Repository root directory.
 * @param plugin Plugin directory name under `plugins/`.
 * @param options Targets to compile natively and the output directory.
 * @returns Absolute paths of the generated assets, including `SHA256SUMS`.
 */
export async function build(root: string, plugin: string, options: BuildOptions = {}): Promise<string[]> {
  const pluginDir = join(root, "plugins", plugin);
  const manifestFile = join(pluginDir, "plugin.json");
  const manifest = check(PluginManifest, JSON.parse(readFileSync(manifestFile, "utf8")), manifestFile);
  const outDir = options.outDir ?? join(root, "dist", plugin);
  const targets = options.targets ?? ALL_TARGETS;
  const stage = mkdtempSync(join(tmpdir(), "build-stage-"));
  const bundles = join(stage, "bundles");
  const assets: string[] = [];
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(bundles, "skills"), { recursive: true });

  const native: { key: string; file: string }[] = [];
  for (const skill of listDirs(join(pluginDir, "skills"))) {
    const skillDir = join(pluginDir, "skills", skill);
    const optIn = skillNativeScripts(skillDir);
    for (const name of skillEntrypoints(skillDir)) {
      const file = join(skillDir, "scripts", `${name}.ts`);
      const result = await Bun.build({
        entrypoints: [file],
        target: "node",
        format: "esm",
        outdir: join(bundles, "skills", skill, "scripts"),
        naming: `${name}.js`,
        define: { "import.meta.main": "true" },
      });
      if (!result.success) {
        throw new Error(`bundling ${file} failed: ${result.logs.map(String).join("\n")}`);
      }
      if (optIn.includes(name)) native.push({ key: `${skill}/${name}`, file });
    }
  }

  const jsArchive = join(outDir, `${manifest.name}-${manifest.version}-js.tar.gz`);
  tar(jsArchive, bundles);
  assets.push(jsArchive);

  if (native.length > 0) {
    const dispatcher = join(stage, "dispatcher.ts");
    const imports = native.map((n, i) => `import * as m${i} from ${JSON.stringify(n.file)};`);
    const table = native.map((n, i) => `  ${JSON.stringify(n.key)}: m${i}.main,`);
    writeFileSync(
      dispatcher,
      `${imports.join("\n")}
const scripts: Record<string, (argv: string[]) => unknown> = {
${table.join("\n")}
};
const [first, second, ...rest] = process.argv.slice(2);
if (first === "--version") {
  console.log(${JSON.stringify(manifest.version)});
} else if (first === "--list") {
  console.log(Object.keys(scripts).join("\\n"));
} else {
  const main = scripts[\`\${first}/\${second}\`];
  if (!main) {
    console.error(\`unknown native script: \${first} \${second}\`);
    process.exit(2);
  }
  await main(rest);
}
`,
    );
    for (const target of targets) {
      const nativeStage = join(stage, `native-${target.os}-${target.arch}`);
      cpSync(bundles, nativeStage, { recursive: true });
      mkdirSync(join(nativeStage, "bin"), { recursive: true });
      run([
        "bun",
        "build",
        dispatcher,
        "--compile",
        `--target=bun-${target.os}-${target.arch}`,
        "--outfile",
        join(nativeStage, "bin", manifest.name),
      ], stage);
      const archive = join(outDir, `${manifest.name}-${manifest.version}-${target.os}-${target.arch}.tar.gz`);
      tar(archive, nativeStage);
      assets.push(archive);
    }
  }

  const sums = join(outDir, "SHA256SUMS");
  writeFileSync(sums, `${assets.map((a) => `${sha256(a)}  ${a.split("/").pop()}`).join("\n")}\n`);
  assets.push(sums);
  rmSync(stage, { recursive: true, force: true });
  return assets;
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  let plugin: string;
  try {
    ({ plugin } = parseInput(process.argv.slice(2), readdirSync(join(root, "plugins"))));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
  for (const asset of await build(root, plugin)) console.log(asset);
}
