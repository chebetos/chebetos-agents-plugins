import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "smoke-gate.ts");
// Real listing of run 48103542675, attempt 1: one macos-26 job never got a runner.
const NOT_ACQUIRED = join(import.meta.dir, "fixtures", "smoke-gate", "jobs-not-acquired.json");

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

type Step = { name: string; conclusion: string };
const job = (name: string, conclusion: string | null, runner_name: string | null = "GitHub Actions 1", steps: Step[] = []) => ({
  name,
  conclusion,
  runner_name,
  steps,
});
const listing = (...jobs: ReturnType<typeof job>[]) => ({ total_count: jobs.length, jobs });
const macos = job("smoke (macos-26)", "success");
const ubuntu = job("smoke (ubuntu-latest)", "success");

function run(...argv: string[]) {
  const done = Bun.spawnSync(["bun", SCRIPT, ...argv]);
  return { code: done.exitCode, out: done.stdout.toString() + done.stderr.toString() };
}

function gate(content: unknown) {
  const dir = mkdtempSync(join(tmpdir(), "smoke-gate-"));
  dirs.push(dir);
  const file = join(dir, "jobs.json");
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return run(file);
}

describe("smoke gate", () => {
  test("passes the recorded listing with a warning for the job without a runner", () => {
    const done = run(NOT_ACQUIRED);
    expect(done.code).toBe(0);
    expect(done.out).toContain("::warning::smoke (plugins/references-agent-engineering, macos-26)");
  });

  test("blocks the recorded listing when the job without a runner is a Linux one", () => {
    const content = readFileSync(NOT_ACQUIRED, "utf8").replace(
      "smoke (plugins/references-agent-engineering, macos-26)",
      "smoke (plugins/references-agent-engineering, ubuntu-latest)",
    );
    expect(gate(content).code).toBe(1);
  });

  test("passes when every smoke job succeeded and ignores other jobs", () => {
    const done = gate(listing(macos, ubuntu, job("upload", null, null)));
    expect(done.code).toBe(0);
    expect(done.out).not.toContain("::warning::");
  });

  test.each([[""], [null]])("tolerates a macOS job that never got a runner (%p)", (runner) => {
    const done = gate(listing(job("smoke (macos-26)", "cancelled", runner), ubuntu));
    expect(done.code).toBe(0);
    expect(done.out).toContain("::warning::smoke (macos-26)");
  });

  test("blocks a Linux job that never got a runner", () => {
    const done = gate(listing(job("smoke (ubuntu-24.04-arm)", "cancelled", ""), ubuntu));
    expect(done.code).toBe(1);
    expect(done.out).toContain("smoke (ubuntu-24.04-arm)");
  });

  test.each([
    ["failure", "GitHub Actions 1", []],
    ["cancelled", "GitHub Actions 1", []],
    ["cancelled", "", [{ name: "Set up job", conclusion: "success" }]],
    ["failure", "", []],
    ["skipped", "", []],
    [null, "", []],
  ] as [string | null, string, Step[]][])("blocks a macOS job with conclusion %p, runner %p", (conclusion, runner, steps) => {
    const done = gate(listing(job("smoke (macos-26)", conclusion, runner, steps), ubuntu));
    expect(done.code).toBe(1);
    expect(done.out).toContain("smoke (macos-26)");
  });

  test("blocks when no Linux smoke job succeeded", () => {
    expect(gate(listing(macos)).code).toBe(1);
    expect(gate(listing(job("build", "success"))).code).toBe(1);
  });

  test("rejects a listing that does not hold every job", () => {
    const done = gate({ total_count: 3, jobs: [macos, ubuntu] });
    expect(done.code).toBe(2);
    expect(done.out).toContain("incomplete jobs listing");
  });

  test.each([
    ["not json"],
    [{}],
    [{ jobs: [macos] }],
    [{ total_count: 1, jobs: [{ conclusion: "success" }] }],
    [{ total_count: 1, jobs: [{ name: "smoke (x)", conclusion: "success", runner_name: "" }] }],
    [listing(job("smoke (x)", "passed"))],
  ])("rejects a malformed response %p", (content) => {
    expect(gate(content).code).toBe(2);
  });

  test("names the file and the field of a malformed response", () => {
    const done = gate({ total_count: 1, jobs: [{ name: "smoke (x)", runner_name: "", steps: [] }] });
    expect(done.code).toBe(2);
    expect(done.out).toContain("jobs.json");
    expect(done.out).toContain("jobs.0.conclusion");
  });

  test.each([[[]], [[""]], [["a", "b"]]])("rejects arguments %p with the usage", (argv) => {
    const done = run(...argv);
    expect(done.code).toBe(2);
    expect(done.out).toContain("usage:");
  });
});
