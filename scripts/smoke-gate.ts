// Decides whether the release assets can be uploaded, from the jobs of the current run.
import { parseInput } from "./smoke-gate.schema.ts";

export function main(argv: string[]): number {
  let input: ReturnType<typeof parseInput>;
  try {
    input = parseInput(argv);
  } catch (error) {
    console.error(`smoke-gate: ${error instanceof Error ? error.message : error}`);
    return 2;
  }
  const smoke = input.jobs.filter((job) => job.name.startsWith("smoke ("));
  let passed = 0;
  let blocked = 0;
  for (const job of smoke) {
    if (job.conclusion === "success") passed++;
    else if (job.conclusion === "cancelled" && !job.runner_name) {
      console.log(`::warning::${job.name} never got a runner; its platform was not smoke-tested`);
    } else {
      console.error(`smoke-gate: ${job.name} ended as ${job.conclusion}`);
      blocked++;
    }
  }
  if (passed === 0) console.error("smoke-gate: no smoke job succeeded");
  return blocked === 0 && passed > 0 ? 0 : 1;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
