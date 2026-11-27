# skill-forge

Tools to write, review and update skills, and to turn research on a topic into a Reference skill that other
skills and subagents can consult. See [`CONTEXT.md`](../../CONTEXT.md) for the vocabulary and
[`docs/adr/`](../../docs/adr/) for the decisions.

## Status

Skeleton. Only the `consult-reference` skill exists so far: its `list-references` entrypoint, the consult flow
with its output contract, and usage examples for implementers, verifiers and subagents.

## Setup

Run `/skill-forge:init` once per plugin version to install the runtime.
