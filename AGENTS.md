# AGENTS.md

Marketplace of agent plugins (skills, subagents, MCP servers) for daily engineering work.
Plugins follow the open Agent Plugins standard; Claude Code and APM consume them from this repo.
This file is the primary source of the instructions: `CLAUDE.md` only imports it (`@AGENTS.md`), so edit them here.

## References

| Topic                                 | Source                                                             |
| ------------------------------------- | ------------------------------------------------------------------ |
| Plugin package format (normative)     | <https://agent-plugins.org/specification>                          |
| Skill format (`SKILL.md`)             | <https://agentskills.io/specification>                             |
| Claude Code marketplaces              | <https://code.claude.com/docs/en/plugins/marketplace-reference.md> |
| Domain glossary                       | [`CONTEXT.md`](CONTEXT.md)                                         |
| Architecture decisions                | [`docs/adr/`](docs/adr/)                                           |
| APM (Microsoft Agent Package Manager) | <https://microsoft.github.io/apm/>                                 |

## Standard vs. harness-specific

When sources conflict, the Agent Plugins standard wins. Anything else is an extension and stays isolated.

| Piece                                                            | Status                                               |
| ---------------------------------------------------------------- | ---------------------------------------------------- |
| `plugins/<name>/plugin.json` (closed schema, `$schema` required) | Standard                                             |
| `plugins/<name>/skills/<skill>/SKILL.md`                         | Standard (Agent Skills)                              |
| `plugins/<name>/mcp.json` (`$schema` + `mcpServers`)             | Standard                                             |
| `plugins/<name>/<reverse.domain>/...` (e.g. hooks, agents)       | Standard extension namespace, owned by that client   |
| `plugins/<name>/.mcp.json`                                       | Claude Code format, generated from `mcp.json`        |
| `.claude-plugin/marketplace.json`                                | Claude Code catalog format, NOT part of the standard |
| APM marketplace/`apm.yml`                                        | APM-specific, see "APM" below                        |
| `plugins/<name>/skills/<skill>/scripts/`, `package.json`         | Repo convention, see "Scripts and runtime"           |

Hooks, subagents and commands are outside Agent Plugins v1. Do not add them to `plugin.json`
(unknown top-level fields are schema violations); put them under a reverse-domain directory.

## Layout

```text
.claude-plugin/marketplace.json   # Claude Code catalog; one entry per plugin
plugins/<name>/
  plugin.json                     # standard manifest; source of truth for the plugin version
  skills/<skill>/SKILL.md         # skill dir name == frontmatter `name`
  skills/<skill>/scripts/*.ts     # optional script entrypoints (+ package.json, pnpm-lock.yaml)
  skills/<skill>/scripts/*.schema.ts  # input validation, one per entrypoint
  mcp.json                        # optional
  .mcp.json                       # generated from mcp.json by sync-runtime (do not edit)
  skills/init/, scripts/run.sh,
  com.claude-code/hooks/hooks.json  # runtime files, copied from templates/runtime/ (do not edit)
templates/runtime/                # canonical init skill, run.sh and SessionStart hook
scripts/                          # validate.ts, build.ts, sync-runtime.ts, filter-sarif.ts, smoke-gate.ts (+ *.schema.ts each), lib/
tests/plugins/<name>/<skill>/     # tests of skill scripts, outside the skill so they are not installed
release-please-config.json        # per-plugin release configuration
.github/workflows/                # ci.yml, release-please.yml
```

`plugins/hello/` is a disposable example that proves the layout, the runtime and the release pipeline.

## Commands

```bash
pnpm install                      # root and skill dependencies (pnpm workspace)
pnpm validate                     # manifests, SKILL.md, marketplace, release-please, runtime copies, mcp.json
pnpm typecheck && pnpm test       # tsc and bun test
pnpm build <plugin>               # release assets in dist/<plugin>/ (needs bun)
bun test scripts/<file>.test.ts   # one test file
pnpm sync-runtime                 # copy templates/runtime/ into plugins that ship scripts; generate .mcp.json
pnpm lint:agents                  # agnix (pinned version) over instructions, skills, hooks, manifests
lychee --offline --include-fragments .   # links; pass `.`, a glob also scans node_modules
gitleaks git --redact             # secrets; CI job `scan` also runs lychee (--offline); job `skillspector` scans each skill (--no-llm)
skillspector scan plugins/${plugin}/skills/${skill} --no-llm --baseline .github/skillspector-baseline.yaml   # one skill at a time: `--baseline` rejects `--recursive`; `uv tool install` from the commit pinned in ci.yml
claude plugin validate .          # Claude Code's own marketplace validation
claude plugin validate ./plugins/<name>
```

## Scripts and runtime

- Scripts of the repo and of the skills are TypeScript, run with `bun` or `pnpx tsx@${version}` (pinned, never `latest`).
  Python stays allowed in skills when TypeScript does not fit: `python3` with the stdlib only, or `uv run --script` (PEP 723).
- A skill with scripts has its own `package.json` and `pnpm-lock.yaml` (pnpm workspace, one lockfile per package).
  Entrypoints are `skills/${skill}/scripts/*.ts`; each exports `main(argv)` and calls it under `if (import.meta.main)`.
- Tests of skill scripts live in `tests/plugins/${plugin}/${skill}/`, never inside the skill: installed plugins ship every file.
- Validate all external data (arguments, environment variables, files, API responses) before using it: complete and consistent,
  right type, numbers in range, values of a closed set among its members ([ADR 0015](docs/adr/0015-external-data-is-validated-with-a-schema-module-per-script.md)).
  Every entrypoint `scripts/${name}.ts` has a `scripts/${name}.schema.ts` (Valibot) and imports its `parseInput()`, which validates the arguments and the environment; the contents of files and API responses are validated where they are read, with the schemas of the same module through `check()` (`scripts/lib/schemas.ts`).
  `pnpm validate` checks that the module exists and that the entrypoint imports `parseInput` as a value, for the repository scripts in `scripts/` too.
  JSON Schema with `ajv` only for schemas that already exist, loaded through `scripts/lib/schema-cache.ts`.
- Skills call scripts through `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" ${skill} ${script} [args]`,
  never directly, with the same text in `allowed-tools`. `pnpm validate` rejects a call without `--data`.
  The plugin name is not an argument (`run.sh` reads it from its plugin's `plugin.json`).
- Users install the runtime once per plugin version with `/${plugin}:init`, in one of three modes:
  `source` (install dependencies), `js` (download bundles) or `native` (download a compiled binary).
  State lives in `${CLAUDE_PLUGIN_DATA}`, which Claude Code deletes on uninstall (ADR 0002).
  `run.sh` refuses to run when the installed runtime does not match the plugin version.
- Native binaries are opt-in per script: list the script in `"chebetos": {"native": ["${script}"]}` of the skill's
  `package.json`. All opted-in scripts of a plugin compile into one dispatcher binary
  (`${plugin} ${skill} ${script}`, plus `--version` and `--list`) for darwin/linux on arm64/x64. Scripts that are not
  native fall back to the bundle, which the native archive also contains.
- Releases attach `${plugin}-${version}-js.tar.gz`, `${plugin}-${version}-${os}-${arch}.tar.gz` and `SHA256SUMS`
  to the `${plugin}-v${version}` GitHub release; `init.sh` verifies the checksum.
  To rebuild and re-upload the assets of an existing release, run the `release` workflow by hand from `main`
  (`gh workflow run release --ref main -f plugins=${plugin},${plugin}`); it uses the version in `plugin.json` of `main`.
- `templates/runtime/` is canonical. Never edit the copies in plugins: change the template and run `pnpm sync-runtime`.
  `pnpm validate` fails when a copy differs.
- Claude Code loads marketplace `hooks` only as an inline object, so `sync-runtime` copies the `SessionStart` hook
  from `com.claude-code/hooks/hooks.json` into the plugin entry of `marketplace.json`.

## Gotchas

- In the `skillspector` CI job the scan runs before `pnpm install` (needed by `filter-sarif.ts`): with `node_modules` inside a skill, SkillSpector reports findings of the dependencies and the score rises.
- `gh pr list --label` reads GitHub's search index, which lags: a workflow step that runs right after a pull request is opened or labelled does not find it. Query the REST endpoint (`gh api repos/${repo}/pulls?head=...`).
- Claude Code does not export `CLAUDE_PLUGIN_ROOT` or `CLAUDE_PLUGIN_DATA` to the Bash tool: a script run by a skill cannot read them. It replaces them in `SKILL.md` (body and `allowed-tools`) and exports them to hooks, so pass the path as an argument. It does not replace them in `references/` files, which are read as plain text; `pnpm validate` rejects them there, except in Reference skills.
- Tests that serve HTTP in-process (`Bun.serve`) must spawn child processes with async `Bun.spawn`; `Bun.spawnSync` blocks the event loop and the request times out.
- Run `bun build --compile` with `cwd` set to a temp directory; it leaves `.*.bun-build` files in the working directory.
- `agent-sh/agnix` takes `version: v${x.y.z}` (with the `v`); without it the action rejects the version.
- Pin dependencies, CLI tools and GitHub Actions to exact versions at least 5 days old; actions are pinned by commit SHA with the tag in a comment.
- After touching `templates/runtime/` run `pnpm sync-runtime`, otherwise `pnpm validate` fails on the plugin copies.
- SkillSpector marks baseline findings as `suppressions` in SARIF, but code scanning still opens them; CI removes them with `scripts/filter-sarif.ts` before the upload.
- Claude Code reads `.mcp.json`, not the standard `mcp.json`: after adding or changing `mcp.json` run `pnpm sync-runtime` and commit both ([ADR 0014](docs/adr/0014-claude-code-mcp-json-is-generated-from-mcp-json.md)).
- Before linting Markdown run `prettier --write` and `rumdl fmt`; `markdownlint` reports MD013 on long lines that already existed, ignore it.

## Adding a plugin

1. Create `plugins/<name>/plugin.json` (name 1-64 chars, `a-z0-9.-`, no `--`/`..`) with `version: "0.1.0"`.
2. Add skills under `plugins/<name>/skills/<skill>/SKILL.md` (Agent Skills spec).
3. If a skill has scripts, add `scripts/*.ts`, `package.json` and run `pnpm install`; then run `pnpm sync-runtime`.
   Run it too after adding `mcp.json`.
4. Add an entry to `.claude-plugin/marketplace.json` (`name` equal to `plugin.json` name, `source: "./plugins/<name>"`, same `version`).
5. Register the package in `release-please-config.json` and `.release-please-manifest.json`.
6. Run `pnpm validate`, `pnpm typecheck`, `pnpm test`, `pnpm lint:agents` and the `claude plugin validate` commands.

## External entries

- A marketplace entry with an object `source` (`github`, `git-subdir`) is an External entry (ADR 0009): it needs a full 40-character `sha` at least 5 days old and has no `plugin.json` in this repo.
- External entries are not registered in release-please and are skipped by `sync-runtime` and the version checks.

## Subagents

- Subagents live in `plugins/<name>/com.claude-code/agents/*.md` and each is listed in `agents` of its marketplace entry (`./com.claude-code/agents/${file}`); `pnpm validate` checks it.
- Claude Code ignores `hooks`, `permissionMode` and `mcpServers` in the frontmatter of plugin subagents, so `validate.ts` rejects them. The only real limit is `tools` (or `disallowedTools`): prefer read-only subagents that return their result and let the calling skill write.
- Always set `model`, `color` and `tools`. A guard that must run for one subagent needs a plugin-level hook that filters on `agent_type` (`${plugin}:${agent}`); that needs an ADR first (see [ADR 0013](docs/adr/0013-check-runner-bash-is-guarded-by-a-plugin-hook.md)).
- A plugin's own hooks go in `com.claude-code/hooks/plugin-hooks.json`; `pnpm sync-runtime` merges them with the runtime hook into the marketplace entry, and `pnpm validate` checks the entry.

## Reference plugins

- A Reference skill lives in `plugins/references-${domain}/skills/${topic}/` with `SKILL.md` (`disable-model-invocation: true`, `metadata.kind: reference`), `references/`, `SOURCES.md`, `DECISIONS.md` and `HISTORY.md`.
- Documents in `references/` are at most 300 lines (warning above 300, error above 500); longer ones split into `references/${topic}/` with an `index.md`. Links between documents say when to follow them.
- Never commit PDF or EPUB files (ADR 0011). A new Reference plugin follows "Adding a plugin".
- `/skill-forge:research-reference` creates and updates them; it has `source-digester` subagents read each Source in parallel and writes the result itself.

## Commits and releases

- Conventional Commits, scope = plugin name (`feat(hello): ...`, `fix(hello): ...`); repo-wide changes use no scope or `chore`.
- Do not edit `version` fields or `CHANGELOG.md` by hand: the release workflow bumps the plugin and the marketplace.
- `HISTORY.md` inside a Reference skill is written by the research skill and is the exception to "do not edit by hand"; never name it `CHANGELOG.md`.
- Pull request titles carry no `fix:`/`feat:` prefix: release-please also reads the merge commit and would list the change twice.
- One release pull request covers every changed plugin, and the `release` workflow sets it to merge itself once the required checks of the `main-protected` ruleset pass (`check`, `agnix`, `scan`, `skills`). Without those required checks it would merge before `ci` ends. Each plugin keeps its own version, changelog, tag and release. The merge is the `auto-merge` job, apart from `release-please` so that its failure cannot skip the assets. It looks for the branch `release-please--branches--main` (change it if release pull requests become separate again) and does not pin the commit: anything pushed to that branch is merged if the checks pass.
- The `smoke` job tests every released plugin once per runner, and the `gate` job decides with `scripts/smoke-gate.ts` whether `upload` publishes. A macOS job that never got a runner (GitHub capacity, seen on arm64) is a warning, so that platform ships untested; at least one Linux smoke job must succeed, and any other result that is not success blocks the upload. Cancelling the run stops the upload. To test the missing platform afterwards, run `gh run rerun ${run-id} --failed`; if it fails, the published assets stay: remove them with `gh release delete-asset ${tag} ${asset}` or release a fix.
- release-please uses the `RELEASE_PLEASE_TOKEN` secret so that its pull requests run `ci` (pull requests opened with `GITHUB_TOKEN` trigger no workflows). It is a fine-grained PAT limited to this repository, with read and write on Contents, Issues and Pull requests. It also merges the release pull request: a merge made with `GITHUB_TOKEN` would not start the run that publishes the release. It expires: renew it, or delete the secret to fall back to `GITHUB_TOKEN` and merge by hand.
- Keep commits atomic; never commit secrets or internal/corporate URLs.
