---
name: consult-reference
description: Look up researched guidance in the installed Reference skills. Use when a skill, subagent or the user needs good and bad practices, patterns, antipatterns or smells for a topic, technology or domain, or asks which reference libraries are available.
disable-model-invocation: false
argument-hint: "[topic or question]"
allowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh skill-forge consult-reference list-references*) Read Grep Glob
---

Reference skills are user-invoked only, so read their files by path instead of invoking them.

## Find the libraries

Run `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh skill-forge consult-reference list-references` and read the JSON: each item has `name`, `plugin`, `description`, `path` and `origin`.

If the command reports that the runtime is not installed, tell the user to run `/skill-forge:init`.
