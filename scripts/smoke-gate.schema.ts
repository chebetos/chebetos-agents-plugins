import { readFileSync } from "node:fs";
import * as v from "valibot";

const Argv = v.strictTuple([v.pipe(v.string(), v.minLength(1))]);

const Jobs = v.object({
  jobs: v.array(
    v.object({
      name: v.pipe(v.string(), v.minLength(1)),
      conclusion: v.nullable(
        v.picklist(["success", "failure", "cancelled", "skipped", "neutral", "timed_out", "action_required", "stale"]),
      ),
      runner_name: v.nullable(v.string()),
    }),
  ),
});

export function parseInput(argv: string[]): v.InferOutput<typeof Jobs> {
  if (argv.length !== 1) throw new Error("usage: smoke-gate.ts ${jobs.json}");
  const [file] = v.parse(Argv, argv);
  return v.parse(Jobs, JSON.parse(readFileSync(file, "utf8")));
}
