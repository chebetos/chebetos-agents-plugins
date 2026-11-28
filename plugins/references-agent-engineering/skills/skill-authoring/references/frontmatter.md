# Frontmatter

Read this when choosing frontmatter fields, name, or tool permissions for a skill. Wording of `description` is covered by the Descriptions entry of the `SKILL.md` index.

## Contents

- Agent Skills spec fields
- Claude Code extra fields
- What is portable
- Name rules
- allowed-tools
- Defaults this repo and the user ask for
- Gotchas

## Agent Skills spec fields

| Field           | Required | Constraint                                                                                                                  |
| --------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `name`          | yes      | See "Name rules"                                                                                                            |
| `description`   | yes      | 1 to 1024 characters, what and when [agentskills-spec description field]                                                    |
| `license`       | no       | A name or a bundled license file; keep short [agentskills-spec license field]                                               |
| `compatibility` | no       | 1 to 500 characters; only when there are specific environment needs [agentskills-spec compatibility field]                  |
| `metadata`      | no       | Map of string keys to string values; make keys reasonably unique [agentskills-spec metadata field]                          |
| `allowed-tools` | no       | Space-separated string, for example `Bash(git:*) Read`; experimental, support varies [agentskills-spec allowed-tools field] |

Quote numeric `metadata` values (`version: "1.0"`); the values must be strings. [agentskills-spec Doubts] This is an inference from the spec's example.

## Claude Code extra fields

All fields are optional and only `description` is recommended. [cc-skills Frontmatter reference] Additions beyond the spec:

| Field                                        | Purpose                                                                                      |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `when_to_use`                                | Extra trigger text, appended to `description` in the listing; shares the 1,536-character cap |
| `argument-hint`, `arguments`                 | Autocomplete hint; named positional arguments                                                |
| `disable-model-invocation`, `user-invocable` | Invocation control, see `descriptions.md`                                                    |
| `disallowed-tools`                           | Strips tools for the skill's duration                                                        |
| `model`, `effort`                            | Overrides for the skill's turn                                                               |
| `context`, `agent`, `background`             | Run the skill as a subagent prompt (`context: fork`)                                         |
| `hooks`                                      | Hooks scoped to the skill                                                                    |
| `paths`                                      | Glob list; the skill auto-loads only while matching files are in play                        |
| `shell`                                      | Shell for injected commands                                                                  |

All from [cc-skills Frontmatter reference]. Notes:

- `context: fork` needs a task; a skill that only holds guidelines gives the subagent nothing to do. Forked skills do not see conversation history, so they must be self-contained. [cc-skills Run skills in a subagent]
- `paths` limits auto-activation; do not set it on skills triggered by a chat request before any file is open. (User CLAUDE.md.)
- Version-gated features exist (for example `/skill-doctor` from v2.1.252, validation of frontmatter from v2.1.233); check the installed version before relying on a recent field. [cc-skills Skill not triggering; Find unused skills]
- Unknown or misspelled fields are silently ignored, with no error. [cc-skills Frontmatter reference]
- Substitutions in the body: `$ARGUMENTS`, `$N`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, and in plugins `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}`. [cc-skills Available string substitutions]

## What is portable

Only the six spec fields travel everywhere. If the skill is also uploaded to claude.ai or the Skills API, restrict frontmatter to them. [cc-skills Using skill frontmatter outside Claude Code]

Decision D6 and conflict C19: in this repository use the Claude Code fields, since the user and project require them, but label each one as a Claude Code extension and keep any custom data under `metadata` (for example `metadata.kind: reference`). Do not add a bare `version` field; plugin-dev uses one without explanation, and versions here are bumped by the release workflow (D7). [plugin-dev-skill-development Doubts] Linters that report `disable-model-invocation` or `argument-hint` as unknown fields are expected to complain; that is not a defect in the skill.

## Name rules

Use the intersection of the sources (conflict C18):

- Pattern `^[a-z0-9]+(-[a-z0-9]+)*$`, 1 to 64 characters, no leading, trailing or consecutive hyphen, equal to the parent directory name. [agentskills-spec name field]
- No `anthropic` or `claude` substring, no XML tags. [anthropic-best-practices Skill structure] (Anthropic's platform rule; the spec does not require it.)
- No `<` or `>`, zero-width, control, private-use or bidi characters, or irregular spaces; outside a plugin such a skill does not load. [cc-skills Characters a skill name can't hold]
- Do not name a skill folder `synced` or `anthropic-skills`; do not name your own skill `ship`, `ship-local` or `steward`, which Claude Code does not load. [cc-skills Choose where skills load; Resolve skills that share a name]
- Avoid vague (`helper`, `utils`) and over-generic (`documents`, `data`) names; keep one pattern across the collection. [anthropic-best-practices Naming conventions]
- Decision D8: no gerund requirement. Anthropic prefers gerunds (`processing-pdfs`) as a soft preference; noun or verb phrases are acceptable. [anthropic-best-practices Naming conventions]
- Do not follow the `name: Skill Name` template of plugin-dev, which contradicts the spec and its own examples. [plugin-dev-skill-development Doubts]

Precedence when names clash: enterprise over personal over project; plugin skills are namespaced and never clash. [cc-skills Resolve skills that share a name]

## allowed-tools

- It pre-approves tools for the invoking turn; it does not restrict. Every tool stays callable. [cc-skills Pre-approve tools for a skill] Do not rely on it as a security boundary.
- Scope the entry to the narrow, read-only, repeatable command (`Bash(git status)`), never to a family that includes the destructive variant. (User CLAUDE.md.) A broad entry such as `python3 *` in a sample is a trade-off the docs do not flag. [cc-skills Generate visual output]
- For state-changing work put only the safe subset in `allowed-tools` and let `ask` rules in settings prompt for the destructive commands. (User CLAUDE.md.)
- Review the `allowed-tools` of any repository skill before running Claude Code there; treat the field as a trust boundary. [cc-skills Pre-approve tools for a skill]
- Rules that must always hold belong in a hook, not in a skill. [cc-skills Claude stops following a skill]
- Behaviour of the field outside Claude Code is not described by the docs. [cc-skills Doubts]

## Defaults this repo and the user ask for

From the user's CLAUDE.md for every skill:

| Field                          | Set to                                         |
| ------------------------------ | ---------------------------------------------- |
| `description`                  | Use case first; drives auto-invocation         |
| `disable-model-invocation`     | Explicit `true` or `false`; force the decision |
| `allowed-tools`                | The minimal safe set for the task              |
| `argument-hint` or `arguments` | Whenever the skill takes input                 |

Set deliberately when relevant: `when_to_use` (only when the description gets too long), `user-invocable: false`, `context: fork` plus `agent`, `paths`, `hooks`, `effort`. The repo adds: Reference skills use `disable-model-invocation: true` and `metadata.kind: reference` (AGENTS.md).

## Gotchas

- The frontmatter must start on the first line of the file, or it is not read. [cc-skills Frontmatter reference]
- Leave `compatibility` out unless the skill has specific environment needs; most do not. [agentskills-spec compatibility field]
- Validate with `skills-ref validate ./my-skill` for the spec and `claude plugin validate ${dir}` in Claude Code. [agentskills-spec Validation; cc-skills Skill not triggering]
- Inside this repo run `pnpm validate`; tool choices and pins are covered by the plugin-authoring Reference skill.
