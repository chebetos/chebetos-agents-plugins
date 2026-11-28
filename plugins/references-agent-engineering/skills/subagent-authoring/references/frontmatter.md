# Subagent frontmatter

Purpose: every Claude Code subagent field, which ones a plugin subagent ignores, how to choose `model`, `color` and tools, and how a plugin ships agents.

Claude Code moves fast and the docs tie many fields to specific versions (a snapshot: roughly v2.1.197 to v2.1.319 in the Source). Check `claude --version` against the docs before relying on a recent field [cc-subagents Frontmatter reference].

## Contents

- Required and house-required fields
- All fields
- Plugin subagents ignore three fields
- Tools versus disallowedTools
- Model
- Color
- Description
- Shipping agents in a plugin

## Required and house-required fields

Only `name` and `description` are required by Claude Code [cc-subagents Write subagent files]. plugin-dev also calls `model` and `color` required, but that is a plugin-dev convention; the host does not say it rejects an agent without them [plugin-dev-agent-development SKILL.md Frontmatter Fields Summary].

House rule for this repo (the user's CLAUDE.md and the repo's AGENTS.md): always set `model`, `color` and `tools`, so cost, display and capability are deliberate choices. These three are house requirements, not platform requirements.

A file is silently skipped when it has no `name`, no `description`, an opening `---` that is not on line 1, an invalid `name` or unparseable YAML [cc-subagents Subagent files Claude Code skips]. `claude plugin validate` on an agents directory catches only unparseable frontmatter [cc-subagents Subagent files Claude Code skips].

## All fields

| Field               | Purpose                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `name`              | Identity. At most 256 characters, no `:`, no leading `-`; the filename need not match    |
| `description`       | Routing text for delegation                                                              |
| `tools`             | Allowlist of tools                                                                       |
| `disallowedTools`   | Denylist of tools                                                                        |
| `model`             | `sonnet`, `opus`, `haiku`, `fable`, a full model ID or `inherit`                         |
| `permissionMode`    | `default`/`manual`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan`        |
| `maxTurns`          | Turn cap; output past the cap is marked partial                                          |
| `autoCompactWindow` | Auto-compact window; write a plain integer such as `200000`, since `200k` is read as 200 |
| `skills`            | Skills whose full content is injected at startup                                         |
| `mcpServers`        | MCP servers scoped to this agent                                                         |
| `hooks`             | Hooks that run only while this agent is active                                           |
| `memory`            | `user`, `project` or `local` persistent directory                                        |
| `background`        | Run in the background                                                                    |
| `omitClaudeMd`      | Drop user, project and local CLAUDE.md files from the agent                              |
| `effort`            | Reasoning effort                                                                         |
| `isolation`         | `worktree` gives the agent an isolated repository copy                                   |
| `color`             | Display color                                                                            |
| `initialPrompt`     | First prompt when the agent runs as the main session                                     |
| `experimental`      | Container for experimental settings such as `cacheTtl`                                   |

Sources for the table: [cc-subagents Frontmatter reference; Write subagent files; Set the auto-compact window; Enable persistent memory].

Pitfalls:

- Unknown fields are ignored without an error, so a typo or a snake_case spelling does nothing. `claude --debug` logs `does not recognize or apply` (version-gated: v2.1.296 and later) [cc-subagents Frontmatter reference].
- `cacheTtl` belongs inside `experimental`, not at the top level [cc-subagents Frontmatter reference].
- `memory` enables Read, Write and Edit automatically and injects the first 200 lines or 25KB of `MEMORY.md`; it does nothing when auto memory is off [cc-subagents Enable persistent memory].
- `skills` cannot preload a skill with `disable-model-invocation: true`; it injects the first 32 listed names [cc-subagents Preload skills into subagents]. Reference skills set that flag, so a subagent reads them by path (see the orchestration document).

## Plugin subagents ignore three fields

Claude Code ignores `hooks`, `mcpServers` and `permissionMode` in subagents that ship in a plugin. To use them, ship hooks in `hooks/hooks.json` and MCP servers in `.mcp.json`, or copy the agent into `.claude/agents/` [cc-subagents Choose the subagent scope]. The reason is described only as security, with no detail (opinion on whether the limit is needed) [cc-subagents Choose the subagent scope].

Decision D1 (user): do not write these fields in a plugin subagent. They never load, so writing them gives false assurance. Limit the agent with `tools` or `disallowedTools`, and add one line to the body so a later reader does not re-add them:

```text
Plugin limits: Claude Code ignores permissionMode, hooks and mcpServers in plugin subagents, so the only limit is the tools list above.
```

This repo's `validate.ts` rejects the three fields in plugin subagents. A guard that must hold for one agent needs a plugin-level hook that filters on the agent type; it fires whenever the plugin is loaded, not only while the agent runs, and this repo requires an ADR first.

Even for non-plugin agents, a parent session in `bypassPermissions`, `acceptEdits` or `auto` mode overrides the agent's `permissionMode`; a parent in `plan` keeps the agent in plan [cc-subagents Permission modes]. The field is a request, not a guarantee.

The Source mentions only three ignored fields. Whether `initialPrompt` is also ignored in plugins is not stated by the Claude Code docs; omit it from plugin agents anyway, because it only matters when an agent runs as the main session [cc-subagents Frontmatter reference].

## Tools versus disallowedTools

- `tools` is an allowlist, as a comma-separated string or a YAML list. Omitted means the agent inherits every tool available to subagents [cc-subagents Restrict which tools a subagent can use].
- `disallowedTools` is a denylist applied first; `tools` is then resolved against what remains, and a tool in both is removed [cc-subagents Restrict which tools a subagent can use].
- Prefer the comma-separated string, as the Claude Code docs do. plugin-dev shows a JSON array and the Source does not say whether it is accepted, so avoid it (Decision D6) [plugin-dev-agent-development SKILL.md Frontmatter Fields > tools].
- Start from the smallest set that does the job: read-only analysis `Read, Grep, Glob`; generation adds `Write`; testing adds `Bash` [plugin-dev-agent-development SKILL.md Frontmatter Fields > tools].
- `Bash` can change files. If you need Bash but want to block commands, use `permissions.deny` Bash rules rather than `disallowedTools` with a specifier, which removes the whole tool [cc-subagents Restrict which tools a subagent can use].
- MCP tools are addressed per server: `mcp__github__*`, `mcp__github` or `mcp__*` [cc-subagents Restrict which tools a subagent can use]. A server name containing `__` yields no tools [cc-subagents MCP server names that contain a double underscore].
- A list that resolves to nothing, because of a misspelling or an unavailable tool, fails the launch with a zero-tools error [cc-subagents Restrict which tools a subagent can use].
- Some tools never reach a subagent: `AskUserQuestion`, `EnterPlanMode`, `ExitPlanMode` (unless plan mode), `ScheduleWakeup`, `Workflow`, `EndConversation`, `propose_skills` and `WaitForMcpServers`; `Agent` is removed at the depth limit [cc-subagents Available tools].
- Omit `Skill` from `tools` to stop an agent from invoking skills [cc-subagents Preload skills into subagents].
- `Agent(type1, type2)` in `tools` limits spawnable types only for an agent run as the main thread with `--agent`; inside a subagent definition the list is ignored [cc-subagents Restrict which subagents can be spawned].

## Model

Resolution order: the per-invocation `model` parameter, then the definition's `model` (including `inherit`), then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model [cc-subagents Choose a model]. Setting `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` forces one model on every subagent and ignores definition fields [cc-subagents Run every subagent on one model].

Choosing (house convention from the user's CLAUDE.md; opinion on the exact tiers):

- `haiku` for narrow, deterministic, read-mostly work such as log triage or formatting. The Claude Code docs also suggest routing cheap, narrow tasks to Haiku [cc-subagents intro].
- `sonnet` for work needing judgment, such as review or digesting a long Source.
- `opus` for the rare agent that needs the most capability.
- `inherit` only as a deliberate choice. plugin-dev recommends `inherit` by default, yet its own agent-creator uses `sonnet` [plugin-dev-agent-development SKILL.md model; agents/agent-creator.md frontmatter].
- Never leave it unset when cost matters: an omitted model silently inherits the session model, often the most expensive [superpowers-subagents subagent-driven-development/Model Selection].

Model aliases and which model a built-in agent uses are time-sensitive; recheck them (version-gated) [cc-subagents Built-in subagents; Choose a model]. Cost is better judged by turn count than by token price, since the cheapest models can take two to three times the turns on multi-step work (the Source gives no evidence for the figure) [superpowers-subagents subagent-driven-development/Model Selection].

## Color

Valid values are `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink` and `cyan` [cc-subagents Frontmatter reference]. `magenta`, listed by plugin-dev, is not in that list; plugin-dev also lacks `purple`, `orange` and `pink` [plugin-dev-agent-development SKILL.md Frontmatter Fields > color].

Convention (opinion): choose one color per kind of agent within a plugin, and give different agents distinct colors so they are easy to tell apart in the running-agents panel [plugin-dev-agent-development SKILL.md Frontmatter Fields > color]. In this repo `source-digester` uses `purple`. The semantic mapping in plugin-dev (red for security, yellow for caution) is one possible convention, not a rule.

## Description

Write what the agent does and when to use it, in a sentence or two; add "use proactively" when you want automatic delegation. Do not embed example blocks in the description (Decision D5). Delegation is driven by the description [cc-subagents Understand automatic delegation]. Keep it short because every description loads in every session [cc-subagents intro].

## Shipping agents in a plugin

- Claude Code scans a plugin `agents/` directory; subfolders become part of a scoped id such as `my-plugin:review:security` [cc-subagents Choose the subagent scope].
- This repo keeps plugin agents in `com.claude-code/agents/` (the reverse-domain extension namespace) and lists each one in the `agents` field of the plugin's marketplace entry, for example `./com.claude-code/agents/source-digester.md` (Decision D6).
- Verified 2026-11-28: with `--plugin-dir`, a root `plugin.json` loads skills, but agents placed in `com.claude-code/agents/` are not loaded by that flag alone; the `agents` entry in the marketplace is what loads them (Decision D6).
- Plugin agents rank lowest in scope priority: managed settings, then the `--agents` flag, then `.claude/agents/`, then `~/.claude/agents/`, then plugins. The same name resolves to the higher scope [cc-subagents Choose the subagent scope].
- Keep names unique; two files with one `name` in a directory load only one, and `/doctor` reports it [cc-subagents Choose the subagent scope].
- `claude plugin eval` measures how reliably delegation picks a plugin subagent [cc-subagents Understand automatic delegation].

See the plugin-authoring Reference skill for manifest and marketplace details.
