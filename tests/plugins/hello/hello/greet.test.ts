import { describe, expect, test } from "bun:test";
import { parseInput } from "../../../../plugins/hello/skills/hello/scripts/greet.schema.ts";

describe("greet input", () => {
  test("greets the world without arguments", () => {
    expect(parseInput([])).toEqual({ name: "world" });
  });

  test("joins the words of the name and trims it", () => {
    expect(parseInput([" Ada", "Lovelace "])).toEqual({ name: "Ada Lovelace" });
  });

  test("accepts a name of exactly 100 characters", () => {
    expect(parseInput(["a".repeat(100)])).toEqual({ name: "a".repeat(100) });
  });

  test("rejects a name longer than 100 characters", () => {
    expect(() => parseInput(["a".repeat(101)])).toThrow("100");
  });

  test("rejects control characters", () => {
    expect(() => parseInput(["a\u001b[2J"])).toThrow("control");
  });
});
