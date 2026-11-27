import pc from "picocolors";

/**
 * Print a greeting that confirms the hello plugin runtime works.
 *
 * @param argv Optional name to greet.
 */
export function main(argv: string[]): void {
  const name = argv.join(" ").trim() || "world";
  console.log(pc.green(`Hello, ${name}! The hello plugin runtime works.`));
}

if (import.meta.main) main(process.argv.slice(2));
