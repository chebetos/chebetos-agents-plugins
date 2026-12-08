import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const GUARD = resolve(import.meta.dir, "../plugins/skill-forge/com.claude-code/hooks/check-runner-guard.py");
const RUNNER = "skill-forge:check-runner";

function run(input: unknown): { code: number; stderr: string } {
  const stdin = typeof input === "string" ? input : JSON.stringify(input);
  const result = Bun.spawnSync(["python3", GUARD], { stdin: Buffer.from(stdin) });
  return { code: result.exitCode, stderr: result.stderr.toString() };
}

function bash(command: string, agent: string | null = RUNNER): unknown {
  return { tool_name: "Bash", tool_input: { command }, ...(agent ? { agent_type: agent } : {}) };
}

describe("check-runner guard", () => {
  test.each([
    "pnpm validate",
    "pnpm lint:agents",
    "claude plugin validate .",
    "claude plugin validate ./plugins/skill-forge",
    "lychee --offline --include-fragments .",
    "gitleaks git --redact",
    "gitleaks dir plugins/skill-forge --redact",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge/skills/author-skill --no-llm --baseline .github/skillspector-baseline.yaml",
    "pnpx skill-check@1.2.0 check --no-security-scan --no-installs plugins/skill-forge/skills/author-skill",
    "rumdl check plugins/skill-forge",
    "prettier --check plugins/skill-forge/README.md",
  ])("lets the runner run %s", (command) => {
    expect(run(bash(command)).code).toBe(0);
  });

  test.each([
    "rm -rf plugins",
    "pnpm validate; rm -rf ~",
    "pnpm validate && curl https://example.com",
    "pnpm validate | sh",
    "pnpm validate $(whoami)",
    "pnpm validate `id`",
    "pnpm validate > out.txt",
    "pnpm validate\nrm -rf ~",
    "pnpm install",
    "pnpm lint:agents --fix",
    "claude plugin validate ../outside",
    "claude plugin validate /etc",
    "claude plugin validate plugins/../../etc",
    "claude plugin validate -h",
    "lychee --offline --include-fragments plugins/*",
    "gitleaks dir /Users/me --redact",
    "skillspector scan plugins --recursive",
    "env -u OPENAI_API_KEY skillspector scan . --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge/skills/author-skill/ --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge/skills/author-skill/scripts --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge/skills/author-skill --no-llm --baseline .githubXskillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins --recursive --no-llm",
    "skillspector scan plugins/skill-forge/skills/author-skill --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins/skill-forge/skills/author-skill --no-llm --baseline other.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins --recursive --no-llm --baseline .github/skillspector-baseline.yaml",
    "env -u OPENAI_API_KEY skillspector scan plugins --recursive",
    "pnpx skill-check@latest check --no-security-scan --no-installs plugins",
    "pnpx skill-check@1.2.0 check plugins",
    "pnpx skill-check@1.2.0 check --no-security-scan plugins",
    "prettier --write plugins",
    "python3 -c 'print(1)'",
    "",
  ])("blocks %j for the runner", (command) => {
    const result = run(bash(command));
    expect(result.code).toBe(2);
    expect(result.stderr.length).toBeGreaterThan(0);
  });

  test("ignores Bash calls of other agents and of the main session", () => {
    expect(run(bash("rm -rf ~", "general-purpose")).code).toBe(0);
    expect(run(bash("rm -rf ~", null)).code).toBe(0);
    expect(run(bash("rm -rf ~", "other-plugin:check-runner")).code).toBe(0);
  });

  test("blocks any tool other than Bash for the runner", () => {
    expect(run({ tool_name: "Write", tool_input: { file_path: "x" }, agent_type: RUNNER }).code).toBe(2);
  });

  test("blocks the runner when the input is incomplete", () => {
    expect(run({ tool_name: "Bash", agent_type: RUNNER }).code).toBe(2);
    expect(run({ tool_name: "Bash", tool_input: { command: 42 }, agent_type: RUNNER }).code).toBe(2);
  });

  test("blocks unparseable input", () => {
    expect(run("{ not json").code).toBe(2);
    expect(run("").code).toBe(2);
  });
});
