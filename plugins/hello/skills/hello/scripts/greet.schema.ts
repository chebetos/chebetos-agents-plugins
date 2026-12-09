/** Validation of the external data of `greet` (ADR 0015). */
import * as v from "valibot";

const Name = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(100, "the name must have at most 100 characters"),
  v.regex(/^\P{Cc}*$/u, "the name must not contain control characters"),
);

/**
 * Validate the arguments of `greet`.
 *
 * @param argv Words of the optional name to greet.
 * @returns The name, `world` when none is given.
 * @throws When the name is too long or has control characters.
 */
export function parseInput(argv: string[]): { name: string } {
  const words = v.parse(v.array(v.string()), argv);
  return { name: v.parse(Name, words.join(" ")) || "world" };
}
