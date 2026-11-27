# chebetos-agents-plugins

Agent skills, subagents and plugins for my daily work. Plugins follow the
[Agent Plugins](https://agent-plugins.org) standard and are distributed as a Claude Code marketplace.

## Install

```bash
claude plugin marketplace add chebetos/chebetos-agents-plugins
claude plugin install hello@chebetos-agents-plugins
```

Plugins that ship scripts need a one-time runtime install per version. Run `/${plugin}:init`
(for example `/hello:init`) and pick `source`, `js` or `native`.

See [AGENTS.md](AGENTS.md) for the repository layout and contribution rules.
