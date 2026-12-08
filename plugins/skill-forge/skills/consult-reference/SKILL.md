---
name: consult-reference
description: Looks up researched guidance in the installed Reference skills. Use when a skill, subagent or the user needs good and bad practices, patterns, antipatterns or smells for a topic, technology or domain, or asks which reference libraries are available.
disable-model-invocation: false
argument-hint: "[topic or question]"
allowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" consult-reference list-references*) Read Grep Glob
---

Reference skills are user-invoked only, so read their files by path instead of invoking them.

## Flow

1. **Find the libraries.** Run `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" consult-reference list-references` and read the JSON: each item has `name`, `plugin`, `description`, `path` (the skill directory) and `origin`.
   - If the command reports that the runtime is not installed, tell the user to run `/skill-forge:init`.
   - If the list is empty, say there is no library for the question and stop; do not answer from memory as if one existed.
2. **Pick the library.** Choose by `description`. When several fit, consult each of them.
3. **Read only what the question needs.**
   - Read `${path}/SKILL.md`: it is the index, one line per file with a "when to load" hint.
   - Read the files whose hint matches the question. For a subfolder, read its `index.md` first.
   - Use `Grep` over `${path}/references/` to locate a specific term instead of reading whole files.
4. **Apply the decisions.** Read `${path}/DECISIONS.md` and apply any decision that touches the question; a decision overrides what the sources say.
5. **Answer with the output contract** below.

## Output contract

- **Answer**: short, and only what the files you read say.
- **Sources**: paths of the files read, with the section; never the original URLs.
- **Decisions**: the applicable entries from `DECISIONS.md`, or `none`.
- **Gaps**: what the library does not cover; suggest `/skill-forge:research-reference update` to extend it.

## Rules

- Do not answer from memory when a library covers the topic.
- Do not load files the index does not point you to.
- If the library contradicts the project's `CLAUDE.md` or `AGENTS.md`, say so; the project wins.

## Examples

Read [examples.md](references/examples.md) when you are writing a skill or subagent that consults a library (implementer, verifier, or a subagent with limited tools), or want a sample answer in the output contract.
