import pc from "picocolors";
import { parseInput } from "./greet.schema.ts";

/**
 * Print a greeting that confirms the hello plugin runtime works.
 *
 * @param argv Optional name to greet.
 */
export function main(argv: string[]): void {
  let name: string;
  try {
    ({ name } = parseInput(argv));
  } catch (error) {
    console.error(`error: ${(error as Error).message}`);
    process.exitCode = 2;
    return;
  }
  console.log(pc.green(`Hello, ${name}! The hello plugin runtime works.`));
}

if (import.meta.main) main(process.argv.slice(2));
