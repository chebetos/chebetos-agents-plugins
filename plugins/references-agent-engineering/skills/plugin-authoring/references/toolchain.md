# Lint, validation and security toolchain

Deterministic tools that check skills, subagents, hooks, manifests and CI: what each one catches, what it sends over the network, the pinned command forms and the recommended CI set. Read it when you add a check, choose a scanner or review a CI workflow.

## Contents

- Principles
- Fixture comparison (own measurement, 2026-11-26)
- Tools: what they check and what they send
- Native checks
- Left out by default
- Recommended CI set

## Principles

- Pin every tool to an exact version at least 5 days old. No implicit `npx` or `uvx` download, no `latest`, no moving action tags such as `@v1`. Actions are pinned by commit SHA with the tag in a comment [AGENTS.md Gotchas; toolchain-comparison Other measured details].
- Prefer `brew`; second choice `pnpx ${tool}@${version}`; never `npx` (user instruction, decision D7). Code blocks below use `<version>` for the pinned value; check versions with `pnpx ${tool}@latest --version` and skip releases younger than 5 days.
- Document each tool's network behaviour before adopting it. Where the README does not say, write "not stated" and treat it as unknown.
- A scanner that sends content to a third party is a user decision, recorded in `DECISIONS.md`. Ignore such tools by default [toolchain-comparison Other measured details].

## Fixture comparison (own measurement, 2026-11-26)

A throwaway plugin fixture, not kept in the repo (the comparison cannot be re-run from here), was seeded with 11 defects: an agent with `model` and `tools` problems, an unknown hook event, a `plugin.json` with a bad name, a credential in a file, unrestricted `Bash` in `allowed-tools`, a broken relative link, a document above 500 lines, an over-long description, a bad skill name, `curl | bash`, `rm -rf ~`, and a prompt-injection sentence. Versions: agnix 0.61.0, skillsaw 0.23.0, skill-check 1.2.0, SkillSpector commit 48e0f942 with `--no-llm`, gitleaks, and the repo's `scripts/validate.ts` [toolchain-comparison Method].

| Tool                    | Result on the fixture                                                                                                                                                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| agnix 0.61.0            | Widest coverage: agent `model` and `tools`, hook events, `plugin.json` name, the credential, unrestricted Bash, the broken link, the document above 500 lines, the description length. Did not find `curl \| bash`, `rm -rf ~` or the injection |
| SkillSpector `--no-llm` | The only tool that found `curl \| bash`, `rm -rf ~` and the prompt injection: 11 issues, score 100, DO_NOT_INSTALL                                                                                                                              |
| `validate.ts`           | Caught the name and description problems and the document above 500 lines                                                                                                                                                                       |
| skillsaw 0.23.0         | Little beyond agnix plus `validate.ts`: routing and token-budget warnings, plus false positives on scripts and lockfiles                                                                                                                        |
| skill-check 1.2.0       | Little beyond agnix plus `validate.ts`; reports `disable-model-invocation` and `argument-hint` as unknown fields                                                                                                                                |
| gitleaks                | Did not report the AWS example key, which is on its default allowlist                                                                                                                                                                           |

[toolchain-comparison Results]

Caveats: one synthetic fixture, not a benchmark; the source gives no per-defect matrix for skillsaw, skill-check, `validate.ts` and gitleaks beyond the lines above; the SkillSpector score of 100 says nothing about false positives on clean skills; tool versions have moved since [toolchain-comparison Doubts]. Run the comparison again when you change the set.

## Tools: what they check and what they send

### agnix

- Lints agent configuration: CLAUDE.md, SKILL.md, hooks, MCP configs, agents, plugins and `marketplace.json`, with rule families such as `CC-*` (Claude Code), `AS-*` (Agent Skills) and `MCP-*` [tool-agnix Intro, Supported Tools].
- Flags: `--strict` makes warnings errors; `--format github` emits annotations; `--target claude-code` limits the rule set; `agnix explain ${RULE-ID}`; fix modes `--fix`, `--fix-unsafe` (includes low-confidence fixes), `--dry-run --show-fixes` [tool-agnix Usage].
- This repo runs it pinned and non-strict, warnings do not fail the build, only errors do (ADR 0008). Config is `.agnix.toml` [ADR 0008; AGENTS.md Commands].
- Network: not stated in the README. Only the browser playground is described as running with no install [tool-agnix Coverage].
- README shows `npx agnix .` and `uses: agent-sh/agnix@v0`; both are unpinned. The action takes `version: v${x.y.z}` with the leading `v` [tool-agnix GitHub Action; AGENTS.md Gotchas].

```bash
pnpx agnix@<version> .
```

### skillsaw

- Lints skills, plugins, instruction files, hooks and MCP configs across several ecosystems, including Agent Plugins `plugin.json` and `mcp.json`. Rule themes include content quality, repository integrity and security (dangerous lifecycle hooks, invisible Unicode, embedded credentials) [tool-skillsaw What it catches].
- Consultable only here. Observed false positives on scripts and lockfiles [toolchain-comparison Results].
- Network: not stated. The README shows `uvx` fetching the package and an onboarding prompt that downloads a SKILL.md from the `main` branch of a raw GitHub URL; do not use that prompt, install a pinned version instead [tool-skillsaw Try it, Doubts].

```bash
uv tool install skillsaw==<version>
skillsaw
```

### skill-check

- Validates `SKILL.md` structure, frontmatter, description quality, body limits and local links, with a 0 to 100 score; skills only, not subagents, hooks or manifests [tool-skill-check Features, Rules Reference, Coverage].
- Warning: `skill-check check` runs a security scan by default through Snyk `agent-scan` (mcp-scan) launched with `uvx` and no pinned version. Missing scanner dependencies are installed automatically. The `snyk/agent-scan` README says it needs `SNYK_TOKEN` and sends skill content to Snyk's API with secrets redacted. Our first unrequested run reported 0 findings with `skills=unknown`, which proves nothing, and the real traffic was not captured [tool-skill-check Security Scan; toolchain-comparison Warning about skill-check's default security scan].
- Always pass `--no-security-scan` (also `--no-installs` to block installs). Never run it without them [tool-skill-check README; Decision D7].
- It reports `disable-model-invocation` and `argument-hint` as unknown fields, so its field check is unreliable for Claude Code frontmatter [toolchain-comparison Results].
- Its GitHub Action disables the scan by default; `format=sarif` cannot combine with `security-scan=true`. Do not enable the scan there [tool-skill-check GitHub Action].
- README examples use unpinned `npx skill-check .` and `@v1` [tool-skill-check Quick Start, GitHub Action].

```bash
pnpx skill-check@<version> check --no-security-scan --no-installs .
```

### SkillSpector

- Answers "is this skill safe to install". Static analysis (regex analyzers, Python AST, YARA, OSV lookup) plus an optional LLM stage. It never executes the scanned skill; it is defense in depth, not a sandbox [tool-skillspector How It Works, Trust model and data egress].
- It scans skills and MCP servers; hooks, subagent files and `plugin.json` are not listed as inputs [tool-skillspector Coverage].
- Network, default: file contents go to the active LLM provider (`nv_build` by default), including a provider selected through credentials in the environment. An `OPENAI_API_KEY` in the environment may route content to OpenAI even when the default provider is not configured [tool-skillspector Trust model and data egress, Doubts].
- Network, `--no-llm`: contents stay local, but rule SC4 still queries `api.osv.dev` over HTTPS with the dependency names and versions the skill declares, in one batch, cached for one hour, and falls back to a bundled list when unreachable. Remote targets and `--inspect-dependencies` also use the network [tool-skillspector Trust model and data egress, Live Vulnerability Lookups]. `--no-llm` keeps contents local; it is not an offline mode, so never call a SkillSpector run offline.
- Decision D2 (made by the user): accept the OSV lookup. Keep `--no-llm` in CI and local runs; never define `OPENAI_API_KEY` in that environment. `check-runner` does not ask: its guard accepts only the run with `--no-llm`, `--baseline`, one skill path and `OPENAI_API_KEY` unset (decision D10). Only names and versions leave the machine, never content. Revisit for a private repository, where even dependency names may be sensitive.
- Install from a Git commit, not from PyPI (no PyPI path is documented), on Python 3.12 or 3.13 for prebuilt YARA wheels [tool-skillspector Installation].
- Exit code 0 covers score 50 or lower, so CAUTION passes. In CI consider `--fail-on-incomplete`; `--recursive` stops at 32 skills unless `--max-skills` is raised [tool-skillspector Exit codes, Recursive Collection Scanning].
- `--baseline` is rejected with `--recursive`: scan each skill on its own, with the baseline stored outside the skill (decision D9). Scanning a directory that is not a skill collection reads it as one skill and adds up the risk.
- A `SAFE` score is not proof; read `metadata.llm_requested` and related fields so a static-only score is not read as a full scan [tool-skillspector Machine-readable output].

```bash
uv tool install --python 3.13 "git+https://github.com/NVIDIA/skillspector.git@<commit-sha>"
env -u OPENAI_API_KEY skillspector scan plugins/<plugin>/skills/<skill> --no-llm --baseline .github/skillspector-baseline.yaml
```

### gitleaks

- Detects secrets in git history, directories and stdin. Install with `brew install gitleaks`; CI downloads a release and verifies its checksum, as this repo does [tool-gitleaks Installing; AGENTS.md Commands].
- Use `git` mode over history, `--redact` to keep secrets out of logs, and `gitleaks:allow` or `.gitleaksignore` for reviewed exceptions. A baseline limits noise on long histories [tool-gitleaks Usage, gitleaks:allow, Creating a baseline].
- Exit code 1 means leaks or an error [tool-gitleaks Exit Codes].
- Network: not stated; it scans local content. It is feature complete with security patches only, and its README announces a successor [tool-gitleaks Doubts].
- The default allowlist hid the AWS example key in our fixture, so do not read a clean run as proof that no example credential exists [toolchain-comparison Results].
- README examples use `:latest` Docker tags and an old pre-commit `rev`; pin explicitly [tool-gitleaks Installing, Doubts].

```bash
gitleaks git --no-banner --redact
```

### lychee

- Checks links in Markdown, HTML and other files. Network: it requests every external URL unless `--offline` is passed, which verifies local file links only and blocks all network requests [tool-lychee Intro, Commandline Parameters].
- Invoke it with the directory, `.`, never with a glob. A glob such as `'**/*.md'` also scans gitignored `node_modules` and reports false errors; the directory form honours the ignore rules [toolchain-comparison Other measured details].
- Add `--include-fragments` to check `#section` anchors; `--offline` combined with it is what CI runs here, although the README does not state that the two combine [tool-lychee Commandline Parameters, Coverage].
- Exit codes: 2 means at least one link failed, 3 a config error [tool-lychee Exit codes]. Use `--no-progress` in CI and set `GITHUB_TOKEN` for online runs to avoid rate limits [tool-lychee Commandline Parameters, GitHub Token].
- Fragment checks need the body, so they do not apply to `HEAD` only requests, and anchors generated by JavaScript are missed [tool-lychee Commandline Parameters].

```bash
lychee --offline --include-fragments .
lychee --no-progress .
```

## Native checks

- `claude plugin validate .` and `claude plugin validate ./plugins/x` validate a marketplace and a plugin; `--strict` turns warnings into failures. They accept this repo's layout. Run the marketplace and each plugin directory separately [cc-plugins-reference Validate the manifest; szewczyk-marketplace-creator create.md How to validate the marketplace].
- `pnpm validate` runs `scripts/validate.ts`: manifests, SKILL.md, marketplace, release-please and runtime copies [AGENTS.md Commands]. It enforces repo rules no external linter knows, such as reference document length and index hints.
- skillsaw documents its overlap with `claude plugin validate` on its own site; this skill did not read that page [tool-skillsaw Built for real workflows].

## Left out by default

| Tool                  | Reason                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Cisco `skill-scanner` | License reported as NOASSERTION; the user decides before it is used [SOURCES cisco-skill-scanner]          |
| Snyk `agent-scan`     | Sends skill content to Snyk's API and needs `SNYK_TOKEN`; the user decides first [SOURCES snyk-agent-scan] |

If you adopt either, record the decision in `DECISIONS.md` with the data that leaves the machine.

## Recommended CI set

1. agnix, pinned, non-strict, SARIF uploaded (ADR 0008).
2. `pnpm validate` (`validate.ts`).
3. SkillSpector with `--no-llm` (decision D2).
4. gitleaks over git history.
5. lychee on `.`, with `--offline --include-fragments`.

skillsaw and skill-check stay as consultable sources and local second opinions, with `--no-security-scan` for skill-check [toolchain-comparison Other measured details].

Pin conventions for the workflow:

- Actions by 40-character commit SHA with the tag as a comment; for example `uses: agent-sh/agnix@${sha} # v${version}` [AGENTS.md Gotchas].
- Downloads (gitleaks) with a version-specific URL and a checksum check, not `latest` [AGENTS.md Gotchas].
- lychee-action takes the tool version as an input (`lycheeVersion`), pinned [AGENTS.md Commands].
- After the set runs, `lychee` and `gitleaks` cannot see prompt injection or dangerous commands; that is SkillSpector's role. See the security document for what a scanner cannot replace.
- The pinned versions and commits this repo uses live in `.github/workflows/ci.yml` and in the `pnpm lint:agents` script; look there instead of copying a version from this document, which would age.
