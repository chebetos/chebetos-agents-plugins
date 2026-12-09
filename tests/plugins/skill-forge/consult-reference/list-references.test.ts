import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseInput } from "../../../../plugins/skill-forge/skills/consult-reference/scripts/list-references.schema.ts";
import { listReferences } from "../../../../plugins/skill-forge/skills/consult-reference/scripts/list-references.ts";

let dir: string;

function write(path: string, content: string): string {
  const full = join(dir, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  return full;
}

function skill(
  base: string,
  name: string,
  kind?: string,
  description = `About ${name}.`,
): void {
  const meta = kind ? `metadata:\n  kind: ${kind}\n` : "";
  write(
    `${base}/skills/${name}/SKILL.md`,
    `---\nname: ${name}\ndescription: ${description}\n${meta}---\nBody\n`,
  );
}

function installed(entries: Record<string, object[]>): string {
  return write(
    "installed.json",
    JSON.stringify({ version: 2, plugins: entries }),
  );
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "list-refs-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("listReferences", () => {
  test("lists reference skills of installed plugins", () => {
    skill(
      "cache/a/1",
      "hexagonal",
      "reference",
      "Hexagonal architecture reference.",
    );
    skill("cache/a/1", "ordinary");
    skill("cache/a/1", "other-kind", "guide");
    const file = installed({
      "references-arch@mkt": [
        { scope: "user", installPath: join(dir, "cache/a/1") },
      ],
    });
    const { references, warnings } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(warnings).toEqual([]);
    expect(references).toEqual([
      {
        name: "hexagonal",
        plugin: "references-arch",
        description: "Hexagonal architecture reference.",
        path: join(dir, "cache/a/1/skills/hexagonal"),
        origin: "installed",
      },
    ]);
  });

  test("lists reference skills of the repo plugins", () => {
    skill("repo/plugins/references-java", "streams", "reference");
    const { references } = listReferences({
      installedFile: join(dir, "missing.json"),
      repoDir: join(dir, "repo"),
    });
    expect(references.map((r) => [r.name, r.plugin, r.origin])).toEqual([
      ["streams", "references-java", "repo"],
    ]);
  });

  test("prefers the repo copy over the installed one", () => {
    skill("cache/a/1", "hexagonal", "reference");
    skill("repo/plugins/references-arch", "hexagonal", "reference");
    const file = installed({
      "references-arch@mkt": [
        { scope: "user", installPath: join(dir, "cache/a/1") },
      ],
    });
    const { references } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(references).toHaveLength(1);
    expect(references[0]?.origin).toBe("repo");
  });

  test("ignores the same install path listed twice", () => {
    skill("cache/a/1", "hexagonal", "reference");
    const entry = { scope: "user", installPath: join(dir, "cache/a/1") };
    const file = installed({
      "references-arch@mkt": [entry, { ...entry, scope: "local" }],
    });
    const { references } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(references).toHaveLength(1);
  });

  test("skips project-scoped installs of other projects", () => {
    skill("cache/a/1", "hexagonal", "reference");
    skill("cache/b/1", "streams", "reference");
    const file = installed({
      "references-arch@mkt": [
        {
          scope: "project",
          projectPath: "/elsewhere",
          installPath: join(dir, "cache/a/1"),
        },
      ],
      "references-java@mkt": [
        {
          scope: "project",
          projectPath: join(dir, "repo"),
          installPath: join(dir, "cache/b/1"),
        },
      ],
    });
    const { references } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(references.map((r) => r.name)).toEqual(["streams"]);
  });

  test("returns an empty list when nothing exists", () => {
    const { references, warnings } = listReferences({
      installedFile: join(dir, "missing.json"),
      repoDir: join(dir, "repo"),
    });
    expect(references).toEqual([]);
    expect(warnings).toEqual([]);
  });

  test("warns about unreadable frontmatter and keeps going", () => {
    write(
      "repo/plugins/references-java/skills/bad/SKILL.md",
      "no frontmatter\n",
    );
    skill("repo/plugins/references-java", "streams", "reference");
    const { references, warnings } = listReferences({
      installedFile: join(dir, "none.json"),
      repoDir: join(dir, "repo"),
    });
    expect(references.map((r) => r.name)).toEqual(["streams"]);
    expect(warnings.some((w) => w.includes("bad"))).toBe(true);
  });

  test("warns about an invalid installed_plugins.json", () => {
    const file = write("installed.json", "{ not json");
    const { references, warnings } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(references).toEqual([]);
    expect(warnings.some((w) => w.includes("installed.json"))).toBe(true);
  });

  test("warns about each malformed installed entry and keeps the valid ones", () => {
    skill("cache/good/1", "kept", "reference");
    const file = write(
      "installed.json",
      JSON.stringify({
        version: 2,
        plugins: {
          "good@mkt": [{ installPath: join(dir, "cache/good/1") }, { installPath: "" }],
          "broken@mkt": "not a list",
          "empty@mkt": [{ scope: "user" }],
        },
      }),
    );
    const { references, warnings } = listReferences({
      installedFile: file,
      repoDir: join(dir, "repo"),
    });
    expect(references.map((r) => r.name)).toEqual(["kept"]);
    expect(warnings).toHaveLength(3);
    expect(warnings.some((w) => w.includes("good@mkt") && w.includes("installPath"))).toBe(true);
    expect(warnings.some((w) => w.includes("broken@mkt"))).toBe(true);
    expect(warnings.some((w) => w.includes("empty@mkt") && w.includes("installPath"))).toBe(true);
  });

  test("sorts by plugin and name", () => {
    skill("repo/plugins/references-b", "z", "reference");
    skill("repo/plugins/references-a", "y", "reference");
    skill("repo/plugins/references-a", "x", "reference");
    const { references } = listReferences({
      installedFile: join(dir, "none.json"),
      repoDir: join(dir, "repo"),
    });
    expect(references.map((r) => `${r.plugin}/${r.name}`)).toEqual([
      "references-a/x",
      "references-a/y",
      "references-b/z",
    ]);
  });
});

describe("input validation", () => {
  test("reads both flags", () => {
    expect(parseInput(["--installed", "/a.json", "--repo", "/r"])).toEqual({
      installedFile: "/a.json",
      repoDir: "/r",
    });
  });

  test("defaults to the Claude Code file and the current directory", () => {
    const input = parseInput([]);
    expect(input.installedFile.endsWith("installed_plugins.json")).toBe(true);
    expect(input.repoDir).toBe(process.cwd());
  });

  test.each([
    [["--other", "x"], "--other"],
    [["--repo"], "--repo"],
    [["--repo", ""], "--repo"],
    [["--repo", "--installed"], "--repo"],
    [["--repo", "a", "--repo", "b"], "twice"],
  ])("rejects %p", (argv, message) => {
    expect(() => parseInput(argv)).toThrow(message);
  });

  test("warns about an installed_plugins.json with the wrong shape", () => {
    const file = write("installed.json", JSON.stringify({ plugins: { "a@m": "nope" } }));
    const { references, warnings } = listReferences({ installedFile: file, repoDir: join(dir, "repo") });
    expect(references).toEqual([]);
    expect(warnings.some((w) => w.includes("installed.json"))).toBe(true);
  });

  test("warns about a reference skill without description and skips it", () => {
    skill("repo/plugins/references-java", "streams", "reference", "42");
    const { references, warnings } = listReferences({
      installedFile: join(dir, "none.json"),
      repoDir: join(dir, "repo"),
    });
    expect(references).toEqual([]);
    expect(warnings.some((w) => w.includes("description"))).toBe(true);
  });
});

test("skips a skill with an empty metadata key without warning", () => {
  write("repo/plugins/references-java/skills/plain/SKILL.md", "---\nname: plain\ndescription: D.\nmetadata:\n---\n");
  const { references, warnings } = listReferences({ installedFile: join(dir, "none.json"), repoDir: join(dir, "repo") });
  expect(references).toEqual([]);
  expect(warnings).toEqual([]);
});
