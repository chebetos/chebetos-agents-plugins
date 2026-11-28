# skill-forge

Tools to write, review and update skills, and to turn research on a topic into a Reference skill that other
skills and subagents can consult. See [`CONTEXT.md`](../../CONTEXT.md) for the vocabulary and
[`docs/adr/`](../../docs/adr/) for the decisions.

## Status

Skeleton. Available so far:

- `consult-reference`: finds the installed Reference skills and answers from them, with usage examples for implementers, verifiers and subagents.
- `author-skill`: orchestrates `create`, `review` and `update` of a skill, delegating each phase to skill-creator, plugin-dev, superpowers or `writing-great-skills` and falling back to the Reference skills when one is missing.
- `skill-auditor` and `check-runner`: subagents for `author-skill review`. The auditor only reads and judges; the runner (haiku) runs the pinned local checks from a closed list, enforced by a plugin-level hook (ADR 0013).
- `research-reference`: creates or updates a Reference skill from Sources; it uses the `source-digester` subagent, which only reads.

## Setup

Run `/skill-forge:init` once per plugin version to install the runtime.
