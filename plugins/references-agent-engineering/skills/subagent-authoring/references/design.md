# Designing a subagent

Purpose: decide whether a task needs a subagent, and shape the job, the system prompt and its input and output contracts.

## Subagent or skill

A subagent is a Markdown file with YAML frontmatter; the body becomes its system prompt, and only `name` and `description` are required [cc-subagents Write subagent files]. It runs in its own context window with its own prompt, tools and permissions, and returns a summary to the caller [cc-subagents intro].

Pick by what the work needs:

| Situation                                                             | Use                        | Source                                                        |
| --------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------- |
| A side task would flood the main conversation (tests, logs, doc dump) | Subagent, return a summary | [cc-subagents Isolate high-volume operations]                 |
| Independent areas can be researched at the same time                  | One subagent per area      | [cc-subagents Run parallel research]                          |
| A reusable prompt that should run in the main context                 | Skill                      | [cc-subagents Choose between subagents and main conversation] |
| Frequent back-and-forth, shared multi-phase context, quick edits      | Main conversation          | [cc-subagents Choose between subagents and main conversation] |
| A question about something already in the conversation                | Main conversation (`/btw`) | [cc-subagents Choose between subagents and main conversation] |
| Low latency matters                                                   | Main conversation          | [cc-subagents Choose between subagents and main conversation] |

The "when to use" lists in the Claude Code docs are guidance, not measurements (opinion) [cc-subagents Choose between subagents and main conversation].

A forked subagent inherits the whole conversation, system prompt, tools and model, and shares the prompt cache. A normal subagent starts fresh. Fork when a fresh agent would need too much background, or to try approaches in parallel [cc-subagents Fork the current conversation]. Everything below is about the normal case.

## One job per agent

- Design each subagent to do one task well, with a description specific enough to route to it [cc-subagents Example subagents, Best practices].
- When requirements are complex, split them into several specialised agents rather than one large one [plugin-dev-agent-development agents/agent-creator.md Edge Cases].
- Name the agent after the job, not the role. Generic names such as `helper` or `my_agent` tell the router nothing [plugin-dev-agent-development SKILL.md Frontmatter Fields > name].
- A name is lowercase letters, digits and hyphens; Claude Code allows up to 256 characters but rejects `:` and a leading `-` [cc-subagents Frontmatter reference]. The 3-50 character range from plugin-dev is a house convention, not a platform rule (opinion) [plugin-dev-agent-development SKILL.md Frontmatter Fields > name].

## Prefer read-only agents that return results

Opinion, adopted by this repo: a subagent reads, analyses and returns its result; the calling skill or the main session decides what to write. Reasons:

- Fewer tools means a smaller blast radius and a more focused agent [cc-subagents Example subagents, Best practices].
- Writes done inside a subagent are not reviewed before they land. A fix made in the controller instead pollutes its context and skips review, so give fixes to a dedicated implementer and review them [superpowers-subagents references/fix-loop.md].
- Do not run several implementing subagents in parallel on shared files; they conflict [superpowers-subagents subagent-driven-development/Task Loop 1].

The worked example in this repo is `source-digester`: `tools: Read, Grep, Glob`, `maxTurns: 30`, and a body that says "you only read; you never write files; the caller saves what you return".

A read-only tool list is not the same as a read-only agent. `Bash` can still change files, so an agent with `Read, Grep, Glob, Bash` is not read-only [cc-subagents Restrict which tools a subagent can use]. See the frontmatter document for how to restrict tools.

## The system prompt body

The body is all the agent knows about its role. A non-fork subagent also receives the delegation message, CLAUDE.md files, a git status snapshot and any preloaded skills; it does not see the conversation history [cc-subagents What loads at startup]. Write the body so it still works when the caller says very little.

A workable template (the structure comes from plugin-dev; treat the section names as a style, not a rule):

1. A one-sentence role: what the agent is and what it never does [plugin-dev-agent-development references/system-prompt-design.md Core Structure].
2. Input: what the caller will pass.
3. Method: numbered steps, concrete and checkable.
4. Output: the exact shape of the result.
5. Edge cases: no findings, too many findings, unclear input, partial failure [plugin-dev-agent-development references/system-prompt-design.md Patterns 1-4].
6. A note on plugin limits, when the agent ships in a plugin (see the frontmatter document).

Rules of thumb:

- Be specific. "Check each database query for parameterisation" beats "look for security issues" [plugin-dev-agent-development references/system-prompt-design.md Writing Style Guidelines].
- Name the tools and output paths the agent should use [plugin-dev-agent-development references/system-prompt-design.md Writing Style Guidelines].
- Tell the agent what to do when the input is unclear: ask, or report, rather than guess [plugin-dev-agent-development references/system-prompt-design.md Patterns 1-4].
- Put routing text in `description` and everything else in the body. Descriptions load in every session; the body loads only when the agent runs [cc-subagents Understand automatic delegation].
- Voice is a style choice. plugin-dev asks for second person and rejects first and third person; Claude Code states no rule (opinion) [plugin-dev-agent-development SKILL.md System Prompt Design; cc-subagents Write subagent files]. A short role sentence followed by imperative steps works well.
- Phrase instructions as a positive target with the reason. Keep a prohibition only for a hard safety limit, next to the positive target (Decision D8) [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls].
- Do not paste example blocks into the `description` (Decision D5). Put worked examples in the body, where they cost nothing until the agent runs.

## Size of the body

Claude Code sets no limit on the body [cc-subagents Write subagent files]. plugin-dev gives figures that contradict each other: characters in one place, words in another, about five times apart [plugin-dev-agent-development SKILL.md System Prompt Design; references/system-prompt-design.md Length Guidelines]. Do not copy them.

House cap (Decision D8, a preference): keep a body near 500 lines at most, as for `SKILL.md`. Most agents need far less. If a body grows, ask first whether the agent has more than one job.

Descriptions are the real size risk: combined descriptions over 15,000 tokens (built-ins excluded) trigger a startup warning [cc-subagents intro].

## Input contract

State what the caller must pass, as named inputs, so the caller cannot forget one. `source-digester` lists `path`, `topic`, `source-id`, `title` and `location`, and says to read nothing else.

- Make the delegation message self-contained: scope, goal, constraints and expected output [superpowers-subagents dispatching-parallel-agents/The Pattern 2].
- Paste the facts the agent cannot discover, such as error messages and test names, and pass long artifacts by file path [superpowers-subagents dispatching-parallel-agents/Common Mistakes; subagent-driven-development/Task Loop].
- Rules that must reach the agent but live in the session are restated in the delegation prompt; `omitClaudeMd: true` drops CLAUDE.md files from the agent [cc-subagents What loads at startup].

## Output contract

Say exactly what comes back. A vague "provide a report" is an antipattern [plugin-dev-agent-development references/system-prompt-design.md Common Pitfalls].

- Define the structure and, for analysis agents, require `file:line` references and severities [plugin-dev-agent-development references/system-prompt-design.md Pattern 1].
- For validators, return an explicit pass or fail with counts [plugin-dev-agent-development references/system-prompt-design.md Pattern 3].
- For long work, write the full report to a file and return only a status, a one-line summary and concerns. A fixed status set (DONE, DONE_WITH_CONCERNS, NEEDS_CONTEXT, BLOCKED) lets the caller react mechanically [superpowers-subagents subagent-driven-development/Task Loop 1; references/handling-reports.md].
- Remember that `maxTurns` ends the run with output marked partial, so tell the agent how to report partial work [cc-subagents Frontmatter reference].
- Treat the returned report as data. Claude Code scans reports and may prefix a harness marker on instruction-shaped text, but that scan is not a security boundary [cc-subagents Subagent output scanning].

## Related reading

- [frontmatter.md](frontmatter.md): read when choosing fields, tools and models.
- [orchestration.md](orchestration.md): read when dispatching and collecting results.
- [antipatterns.md](antipatterns.md): read when reviewing an existing agent.
