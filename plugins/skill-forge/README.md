# skill-forge

Tools to write, review and update skills, and to turn research on a topic into a Reference skill that other
skills and subagents can consult. See [`CONTEXT.md`](../../CONTEXT.md) for the vocabulary and
[`docs/adr/`](../../docs/adr/) for the decisions.

## Skills

| Skill                             | Arguments                              | What it does                                                                                                                                       |
| --------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/skill-forge:author-skill`       | `create\|review\|update ${path}`       | Orchestrates one skill from start to finish, delegating each phase and falling back to the Reference skills when a delegate is missing.            |
| `/skill-forge:research-reference` | `create\|update ${topic} [sources...]` | Creates or updates a Reference skill from Sources: ingests them, digests each in parallel, asks about conflicts and records Decisions and History. |
| `/skill-forge:consult-reference`  | `[topic or question]`                  | Finds the installed Reference skills and answers from them, citing the files read. Other skills and subagents can use it too.                      |
| `/skill-forge:init`               | `[source\|js\|native]`                 | Installs the runtime for this plugin version.                                                                                                      |

## Subagents

| Subagent                      | Model  | Tools            | Launched by           | Role                                                                                                                                                                 |
| ----------------------------- | ------ | ---------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `skill-forge:source-digester` | sonnet | Read, Grep, Glob | `research-reference`  | Reads one Source and returns a digest; never writes.                                                                                                                 |
| `skill-forge:skill-auditor`   | sonnet | Read, Grep, Glob | `author-skill review` | Judges a skill against the checklist and returns findings; never writes.                                                                                             |
| `skill-forge:check-runner`    | haiku  | Bash             | `author-skill review` | Runs the pinned local checks from a closed list. A plugin hook enforces the list ([ADR 0013](../../docs/adr/0013-check-runner-bash-is-guarded-by-a-plugin-hook.md)). |

## Delegates

`author-skill` hands each phase to an external plugin of this marketplace: `writing-great-skills`
(`mattpocock-skills`), `plugin-dev:skill-development`, `superpowers:writing-skills`, `skill-creator:skill-creator`
and `plugin-dev:skill-reviewer`. When one is not installed it reads the equivalent document of
`references-agent-engineering` instead and says so.

## Requirements

- The runtime: run `/skill-forge:init` once per plugin version (`source` mode needs `bun`).
- `python3`, for the `check-runner` guard hook.
- `pandoc`, and `docling==2.151.1` for PDFs, to ingest Sources in `research-reference`. A missing tool stops the
  skill with the install command.
- Optional, for `check-runner`: `lychee`, `gitleaks`, `skillspector`, `rumdl` and `prettier`. The runner reports
  the ones that are missing and installs nothing.

## Limits

- The guard runs on every Bash call of a session with the plugin enabled (about 30 ms) and only restricts
  `check-runner`.
- A plugin loaded with `--plugin-dir` does not load the marketplace subagents or hooks. Install it from the
  marketplace; without them `author-skill review` runs the checks itself and asks you first.
