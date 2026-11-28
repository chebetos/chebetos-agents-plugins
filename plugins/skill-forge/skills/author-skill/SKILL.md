---
name: author-skill
description: Orchestrates creating, reviewing and updating a skill, delegating each phase to the best available guide. Use when the user wants to write a new skill, review an existing one, or change one while keeping it lean, indexed and tested.
disable-model-invocation: true
argument-hint: "create|review|update ${path}"
allowed-tools: Read Grep Glob Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh skill-forge consult-reference list-references*)
---

Orchestrate one skill from start to finish. The mode is the first argument: `create`, `review` or `update`; ask when it is missing or is none of the three. `${path}` is the skill directory (for `create`, where it will live); ask when it is missing for `review` or `update`. Validators, `prettier`, `rumdl` and the delegates are not pre-approved in `allowed-tools`, so the user is prompted for them. Tell the user which phase and which delegate you are on.

## Precedence

Delegates are written for other conventions and several contradict recorded decisions. Re-apply this order after loading each delegate, and again before writing any file:

1. The user's and the project's `CLAUDE.md` and `AGENTS.md`.
2. The Decisions of the `skill-authoring` Reference skill (D3 verification tiers, D4 description template, D6 spec over convention, D7 project over Sources, D8 defaults), read through `/skill-forge:consult-reference`.
3. The delegate.

Never answer from memory where a library or a delegate should speak. If both a delegate and its fallback are missing, stop and say what to install or run.

## Flow

1. **Classify the skill first.** Ask only what you cannot see in `${path}`: discipline or technique skill versus Reference skill, and user-invoked versus model-invoked. The kind sets the test tier of D3 before any delegate that demands tests is loaded.
2. **Open the flow for the mode.** Read the matching file in this skill's `references/` (below), and follow it.
3. **Load one delegate per phase**, only on entering that phase. Which one, how to load it and what to ignore from it: [delegates.md](references/delegates.md).
4. **Close with the checks** listed in the mode file: validators, formatting, and a review by a reader other than the author.
5. **Propose the commit** (`feat(${plugin}): ...` or `fix(${plugin}): ...`). Do not push.

## Modes

- [create.md](references/create.md): read when `create` starts a new skill, to follow its phases.
- [review.md](references/review.md): read when `review` audits a skill, for the checklist and the findings format.
- [update.md](references/update.md): read when `update` changes a skill, for the minimal-diff rules.
- [delegates.md](references/delegates.md): read before loading any delegate, to find it, bound it and fall back.

## Rules

- A skill that launches or ships a plugin subagent gets the D1 check (Decision D1 of the `subagent-authoring` library): Claude Code ignores `permissionMode`, `hooks` and `mcpServers` there, so warn and propose `tools` or `disallowedTools`. Authoring the subagent itself is out of scope; point to the `subagent-authoring` library.
- Apply the user's frontmatter defaults: `description`, an explicit `disable-model-invocation`, a minimal `allowed-tools`, and `argument-hint` when the skill takes input.
- Every `references/` document of the skill you write stays at 300 lines or fewer, one topic each, linked from `SKILL.md` with a "when to load" hint.
- Do not run scanners or tools that send content to third parties without asking.
