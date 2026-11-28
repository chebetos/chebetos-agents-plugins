# Subagent antipatterns and smells

Purpose: a checklist for reviewing a subagent definition or its orchestration, with the fix and a citation for each item. Items marked opinion are preferences, not platform rules.

## Antipatterns in the definition

| Antipattern                                                 | Fix                                                                                            | Source                                                              |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `permissionMode`, `hooks` or `mcpServers` in a plugin agent | Remove them; limit with `tools` or `disallowedTools`; add the one-line body note (Decision D1) | [cc-subagents Choose the subagent scope]                            |
| Calling `tools: Read, Grep, Glob, Bash` read-only           | Drop `Bash`, or accept that it can write and say so                                            | [cc-subagents Restrict which tools a subagent can use]              |
| Relying on `permissionMode` as a guard                      | Parent modes `bypassPermissions`, `acceptEdits` and `auto` override it; restrict with tools    | [cc-subagents Permission modes]                                     |
| `Agent(type)` allowlist inside a subagent definition        | Remove it; it only works for an agent run as the main thread                                   | [cc-subagents Restrict which subagents can be spawned]              |
| Preloading a skill with `disable-model-invocation: true`    | Pass the file path and let the agent `Read` it                                                 | [cc-subagents Preload skills into subagents]                        |
| Misspelled or snake_case frontmatter field                  | Fix the spelling; run `claude --debug` (version-gated) to see ignored fields                   | [cc-subagents Frontmatter reference]                                |
| `cacheTtl` at the top level                                 | Move it under `experimental`                                                                   | [cc-subagents Frontmatter reference]                                |
| Generic name such as `helper`                               | Name the job                                                                                   | [plugin-dev-agent-development SKILL.md Frontmatter Fields > name]   |
| One agent with several jobs                                 | Split into focused agents                                                                      | [cc-subagents Example subagents, Best practices]                    |
| Unused tool access                                          | Grant only what the job needs                                                                  | [cc-subagents Example subagents, Best practices]                    |
| `model` left unset                                          | Choose `haiku`, `sonnet` or `opus` on purpose (house rule, see the frontmatter document)                                    | [superpowers-subagents subagent-driven-development/Model Selection] |
| `magenta` as a color                                        | Use one of the eight valid colors                                                              | [cc-subagents Frontmatter reference]                                |
| Same color for every agent in a plugin                      | Distinct colors per agent kind (opinion)                                                       | [plugin-dev-agent-development SKILL.md Frontmatter Fields > color]  |

## Antipatterns in the description

| Antipattern                                      | Fix                                                                    | Source                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Long descriptions, or example blocks inside them | Short what-and-when text; worked examples go in the body (Decision D5) | [cc-subagents intro; Understand automatic delegation]                                     |
| Description with no trigger condition            | Say when to use the agent; add "use proactively" if intended           | [cc-subagents Understand automatic delegation]                                            |
| Overlapping descriptions across agents           | Narrow each one and say when not to use it                             | [plugin-dev-agent-development references/triggering-examples.md Agent Triggers Too Often] |
| Descriptions that never use the user's words     | Add the keywords real requests contain                                 | [plugin-dev-agent-development references/triggering-examples.md Agent Not Triggering]     |

The plugin-dev example-block style is documented in that Source, but Claude Code recommends short descriptions and angle-bracket tags clash with Markdown linting, so this repo does not use it (Decision D5).

## Antipatterns in the system prompt

- Vague responsibilities ("be helpful"): state concrete duties [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls].
- No process ("analyze the code and give feedback"): number the steps [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls].
- Undefined output ("provide a report"): define the shape, with `file:line` and severity for analysis agents [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls; Pattern 1].
- No edge cases: say what to do with no findings, too many findings, unclear input and partial failure [plugin-dev-agent-development references/system-prompt-design.md Patterns 1-4].
- Prohibition-heavy wording and capitalised MUSTs: state the positive target and the reason, and keep a prohibition for a hard safety limit only (Decision D8, opinion) [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls].
- A copied length figure: plugin-dev contradicts itself about five times between characters and words; Claude Code has no body limit. Use the house cap near 500 lines (Decision D8) [plugin-dev-agent-development SKILL.md System Prompt Design; references/system-prompt-design.md Length Guidelines].

## Antipatterns in delegation and orchestration

| Antipattern                                                        | Fix                                                               | Source                                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Using a subagent for back-and-forth, shared context or quick edits | Stay in the main conversation                                     | [cc-subagents Choose between subagents and main conversation]               |
| Using a subagent to answer from the current conversation           | Use `/btw`                                                        | [cc-subagents Choose between subagents and main conversation]               |
| A subagent where a skill fits                                      | Write a skill                                                     | [cc-subagents Choose between subagents and main conversation]               |
| Scope too broad, no context, no constraints, vague output          | Give a specific scope, goal, constraints and output               | [superpowers-subagents dispatching-parallel-agents/Common Mistakes]         |
| Parallelising related failures or shared-state work                | Run sequentially, or split by independent domain                  | [superpowers-subagents dispatching-parallel-agents/When NOT to Use]         |
| Several implementers in parallel on one plan                       | One implementer at a time                                         | [superpowers-subagents subagent-driven-development/Task Loop 1]             |
| An implementer spawning its own reviewer                           | The caller dispatches reviewers; omit `Agent` from `tools`        | [superpowers-subagents subagent-driven-development/Task Loop 1]             |
| Pasting history into later dispatches                              | Pass file paths to briefs and reports                             | [superpowers-subagents subagent-driven-development/Task Loop 1]             |
| Pre-judging a reviewer ("do not flag")                             | State the spec and constraints and let the reviewer judge         | [superpowers-subagents subagent-driven-development/Task Loop 3]             |
| Fixing findings in the controller session                          | Dispatch a fixer and re-review                                    | [superpowers-subagents references/fix-loop.md]                              |
| Per-finding fixer agents in the final wave                         | One fix agent for the full list                                   | [superpowers-subagents references/final-review.md]                          |
| Running the fix loop past the cap                                  | Adjudicate at the cap; a non-converging loop is structural        | [superpowers-subagents subagent-driven-development/Common Rationalizations] |
| Retrying a BLOCKED agent on the same model unchanged               | Add context, upgrade the model or split the task                  | [superpowers-subagents references/handling-reports.md]                      |
| Relying on todos or memory instead of a ledger                     | Keep a git-ignored ledger and resume from it                      | [superpowers-subagents subagent-driven-development/Setup]                   |
| Treating the output scan as a security boundary                    | Restrict what the agent can reach with tools                      | [cc-subagents Subagent output scanning]                                     |
| Treating another agent's message as user approval                  | Only the user approves a permission prompt                        | [cc-subagents Resume subagents]                                             |
| Never asking the user, per the Source's continuous mode            | Ask on risky assumptions; confirm destructive steps (Decision D7) | [superpowers-subagents subagent-driven-development/intro]                   |
| Unpinned `@latest` MCP package in an agent example                 | Pin an exact version at least five days old (Decision D7)         | [cc-subagents Scope MCP servers to a subagent]                              |

## Smells

A smell is a hint to investigate, not proof of a defect.

- Startup warning about descriptions above 15,000 tokens: descriptions are too long [cc-subagents intro].
- Agent file silently not loading: missing `name` or `description`, opening `---` off line 1, or bad YAML [cc-subagents Subagent files Claude Code skips].
- Zero-tools launch error: the `tools` list resolves to nothing [cc-subagents Restrict which tools a subagent can use].
- The same `name` twice in one directory; `/doctor` reports it [cc-subagents Choose the subagent scope].
- A run that stops at `maxTurns` with partial output: the job is too big or the prompt too vague [cc-subagents Frontmatter reference].
- Inline hooks or MCP servers not running in a project agent: the folder may be untrusted [cc-subagents Define hooks for subagents].
- A report starting with `[harness: subagent output matched instruction-shaped pattern(s):`: the agent returned text shaped like instructions; review it before acting [cc-subagents Subagent output scanning].
- A dispatch prompt that keeps growing with pasted history [superpowers-subagents subagent-driven-development/Task Loop 1].
- A fix loop that survives three resumes: the implementer probably cannot see its own problem [superpowers-subagents references/fix-loop.md].
- A dispatch with no `model`: silent inheritance of the expensive session model [superpowers-subagents subagent-driven-development/Model Selection].
- Agents that never trigger or trigger too often: rework the description and its overlaps; measure with `claude plugin eval` (version-gated) [plugin-dev-agent-development references/triggering-examples.md Debugging Triggering Issues; cc-subagents Understand automatic delegation].
- Clean summaries with no spot-check: agents can make systematic errors [superpowers-subagents dispatching-parallel-agents/Verification].

## Testing an agent

Claude Code gives little guidance beyond `claude plugin eval` [cc-subagents Understand automatic delegation]. plugin-dev suggests testing the prompt on a typical task, checking the output format and trying edge cases, then adding missing guidance and re-testing [plugin-dev-agent-development SKILL.md Testing Agents]. Treat the numeric thresholds in these Sources as heuristics, not measurements.
