# Delegates

One delegate per phase. Load it on entering the phase, say so to the user, then re-apply the precedence in `SKILL.md`: a loaded skill stays in context for the rest of the session, and these guides differ from the recorded decisions.

## Phase map

| Phase                                            | Delegate                                                      | Load with                   | Ignore from it                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- |
| Principles and wording                           | `writing-great-skills`                                        | Read by path (see below)    | Nothing known; it is user-invoked only, so never invoke it                                   |
| Structure and progressive disclosure             | `plugin-dev:skill-development`                                | Skill tool                  | Quoted "This skill should be used when" triggers (D4); word-count targets over 300-line rule |
| Pressure test of a discipline or technique skill | `superpowers:writing-skills`                                  | Skill tool                  | The Iron Law applied to every kind; Reference skills use the lighter tier (D3)               |
| Evals and description tuning                     | `skill-creator:skill-creator`                                 | Skill tool                  | Anything that edits files outside `${path}` without asking                                   |
| Review                                           | `skill-forge:skill-auditor`, else `plugin-dev:skill-reviewer` | Agent tool, `model: sonnet` | Example blocks in descriptions (D5, `subagent-authoring`); quoted triggers (D4)              |

Use `skill-forge:skill-auditor` when the Agent tool lists it; otherwise use `plugin-dev:skill-reviewer`. When the auditor is not loaded (a plugin loaded with `--plugin-dir` does not load agents from `com.claude-code/agents/`), launch a general-purpose agent with `model: sonnet` and tell it to read `plugins/skill-forge/com.claude-code/agents/skill-auditor.md`, follow it and not write anything. Say so to the user. The auditor is read-only and runs no commands; the checks come from `skill-forge:check-runner` (see [review.md](review.md)).

## Find `writing-great-skills`

It has `disable-model-invocation: true`, so it cannot be invoked. Look in this order and read `SKILL.md` and, when you need a term, `GLOSSARY.md`:

1. `~/.claude/skills/writing-great-skills/`
2. The `installPath` of a `mattpocock-skills` entry in `~/.claude/plugins/installed_plugins.json`, then `skills/` under it.
3. Fallback: the `principles` document of the `skill-authoring` library.

Do not hard-code a plugin cache path.

## Fallback through the libraries

When a delegate is not installed, take its equivalent from the Reference skills with `/skill-forge:consult-reference`, and warn the user once which delegate is missing.

| Missing delegate               | Read instead                                            |
| ------------------------------ | ------------------------------------------------------- |
| `plugin-dev:skill-development` | `skill-authoring`: structure, descriptions, frontmatter |
| `superpowers:writing-skills`   | `skill-authoring`: testing                              |
| `skill-creator:skill-creator`  | `skill-authoring`: testing, descriptions                |
| `plugin-dev:skill-reviewer`    | `skill-authoring`: antipatterns, applied as a checklist |
| `writing-great-skills`         | `skill-authoring`: principles                           |

Plugin-level questions (manifest, marketplace, hooks) go to `plugin-authoring`; subagent questions go to `subagent-authoring`.

## When nothing is available

If the delegate is missing and the library also fails (`references-agent-engineering` not installed, or `run.sh` refuses because `/skill-forge:init` was not run), stop. Tell the user which plugin to install or which command to run. Do not continue from memory.

## Conflicts to expect

- D3: `superpowers:writing-skills` demands a failing baseline for every skill. Apply it to discipline and technique skills; a Reference skill gets `pnpm validate` and three retrieval questions through `consult-reference`.
- D4: `plugin-dev` writes descriptions with quoted phrases; use `${What it does, third person}. Use when ${trigger 1}, ${trigger 2}.`
- D6: where a convention and the Agent Skills spec or the Claude Code docs differ, follow the spec or docs.
- D7: unpinned commands in a delegate (`npx`, `uvx`, `@latest`) get rewritten to a pinned version at least 5 days old.
