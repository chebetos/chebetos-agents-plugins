---
name: subagent-authoring
description: Guidance on designing, writing, restricting and orchestrating subagents. Use when creating or updating a subagent, or reviewing one.
disable-model-invocation: true
metadata:
  kind: reference
---

Covers when a subagent is the right tool, its frontmatter and tool limits for Claude Code and plugins, how to dispatch and collect several agents, and the antipatterns to avoid.

## Index

- [Design](references/design.md): load when deciding between a subagent and a skill, or writing a system prompt and its contracts.
- [Frontmatter](references/frontmatter.md): load when setting fields, tools, model or color, or shipping agents in a plugin.
- [Orchestration](references/orchestration.md): load when dispatching several agents, passing context, or handling their reports.
- [Antipatterns](references/antipatterns.md): load when reviewing a subagent or its delegation for known problems.

Also: [SOURCES.md](SOURCES.md), [DECISIONS.md](DECISIONS.md), [HISTORY.md](HISTORY.md).
