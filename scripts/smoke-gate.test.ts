import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "smoke-gate.ts");

const job = (name: string, conclusion: string | null, runner_name: string | null = "GitHub Actions 1") => ({
  name,
  conclusion,
  runner_name,
});

function gate(content: unknown) {
  const file = join(mkdtempSync(join(tmpdir(), "smoke-gate-")), "jobs.json");
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  const run = Bun.spawnSync(["bun", SCRIPT, file]);
  return { code: run.exitCode, out: run.stdout.toString() + run.stderr.toString() };
}

describe("smoke gate", () => {
  test("passes when every smoke job succeeded and ignores other jobs", () => {
    const run = gate({
      jobs: [job("smoke (macos-26)", "success"), job("smoke (ubuntu-latest)", "success"), job("upload", null, null)],
    });
    expect(run.code).toBe(0);
    expect(run.out).not.toContain("::warning::");
  });

  test.each([[""], [null]])("passes with a warning when a runner was never assigned (%p)", (runner) => {
    const run = gate({
      jobs: [job("smoke (macos-26)", "cancelled", runner), job("smoke (ubuntu-latest)", "success")],
    });
    expect(run.code).toBe(0);
    expect(run.out).toContain("::warning::smoke (macos-26)");
  });

  test.each([
    ["failure", "GitHub Actions 1"],
    ["cancelled", "GitHub Actions 1"],
    ["failure", ""],
    ["skipped", ""],
    [null, ""],
  ])("fails on conclusion %p with runner %p", (conclusion, runner) => {
    const run = gate({
      jobs: [job("smoke (macos-26)", conclusion, runner), job("smoke (ubuntu-latest)", "success")],
    });
    expect(run.code).toBe(1);
    expect(run.out).toContain("smoke (macos-26)");
  });

  test("fails when no smoke job ran at all", () => {
    expect(gate({ jobs: [job("smoke (macos-26)", "cancelled", "")] }).code).toBe(1);
    expect(gate({ jobs: [job("build", "success")] }).code).toBe(1);
  });

  test.each([["not json"], [{}], [{ jobs: [{ conclusion: "success" }] }], [{ jobs: [job("smoke (x)", "passed")] }]])(
    "rejects a malformed response %p",
    (content) => {
      expect(gate(content).code).toBe(2);
    },
  );

  test("rejects a missing argument", () => {
    expect(Bun.spawnSync(["bun", SCRIPT]).exitCode).toBe(2);
  });
});
