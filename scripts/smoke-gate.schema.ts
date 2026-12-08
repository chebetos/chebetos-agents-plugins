import { readFileSync } from "node:fs";
import * as v from "valibot";

const Argv = v.strictTuple([v.pipe(v.string(), v.minLength(1))]);

const Jobs = v.pipe(
  v.object({
    total_count: v.pipe(v.number(), v.integer(), v.minValue(0)),
    jobs: v.array(
      v.object({
        name: v.pipe(v.string(), v.minLength(1)),
        conclusion: v.nullable(
          v.picklist(["success", "failure", "cancelled", "skipped", "neutral", "timed_out", "action_required", "stale"]),
        ),
        runner_name: v.nullable(v.string()),
        steps: v.array(v.unknown()),
      }),
    ),
  }),
  v.check((listing) => listing.total_count === listing.jobs.length, "incomplete jobs listing"),
);

export function parseInput(argv: string[]): v.InferOutput<typeof Jobs> {
  const args = v.safeParse(Argv, argv);
  if (!args.success) throw new Error("usage: smoke-gate.ts ${jobs.json}");
  return v.parse(Jobs, JSON.parse(readFileSync(args.output[0], "utf8")));
}
