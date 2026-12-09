// Decides whether the release assets can be uploaded, from the jobs of the current run.
import type * as v from "valibot";
import { readFileSync } from "node:fs";
import { check } from "./lib/schemas.ts";
import { Jobs, parseInput } from "./smoke-gate.schema.ts";

export function main(argv: string[]): number {
  let input: v.InferOutput<typeof Jobs>;
  try {
    const { file } = parseInput(argv);
    input = check(Jobs, JSON.parse(readFileSync(file, "utf8")), file);
  } catch (error) {
    console.error(`smoke-gate: ${error instanceof Error ? error.message : error}`);
    return 2;
  }
  let linuxPassed = 0;
  let blocked = 0;
  for (const job of input.jobs.filter((job) => job.name.startsWith("smoke ("))) {
    const neverAcquired = job.conclusion === "cancelled" && !job.runner_name && job.steps.length === 0;
    if (job.conclusion === "success") {
      if (runsOn(job.name, "ubuntu")) linuxPassed++;
    } else if (neverAcquired && runsOn(job.name, "macos")) {
      console.log(`::warning::${job.name} never got a runner; its platform was not smoke-tested`);
    } else {
      console.error(`smoke-gate: ${job.name} ended as ${job.conclusion}`);
      blocked++;
    }
  }
  if (linuxPassed === 0) console.error("smoke-gate: no Linux smoke job succeeded");
  return blocked === 0 && linuxPassed > 0 ? 0 : 1;
}

// The runner is the last value between the parentheses of a matrix job name.
function runsOn(name: string, os: "macos" | "ubuntu"): boolean {
  return new RegExp(`[( ]${os}-[^,()]*\\)$`).test(name);
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
