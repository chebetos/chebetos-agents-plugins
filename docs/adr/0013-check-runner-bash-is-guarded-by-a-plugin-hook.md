# check-runner Bash is guarded by a plugin hook

`check-runner` is a haiku subagent that runs the deterministic checks (validators, linters, scanners) so the judging subagent can stay read-only. It needs `Bash`. Claude Code ignores `hooks`, `permissionMode` and `mcpServers` in subagents shipped in a plugin, so the only limit a subagent definition can express is `tools`, and `Bash` cannot be narrowed there.

The guard is a plugin-level `PreToolUse` hook on `Bash` that reads `agent_type` from its input and acts only when it is `skill-forge:check-runner`. It allows a closed list of pinned commands and exits with code 2 for anything else, including shell metacharacters, absolute paths and `..`. For every other agent the hook exits 0 at once.

- The hook is a `python3` standard-library script. It must run before `/skill-forge:init` and without `bun`, because `run.sh` refuses to start when the runtime is missing.
- We do not set `onFailure: "block"`. A plugin hook runs on every `Bash` call of every session that has the plugin enabled; if `python3` were missing it would block all of the user's shell commands. The cost is that a hook that cannot start lets the call through. The script itself fails closed for `check-runner`: any parse error or unknown input exits 2.
- Each `Bash` call pays a short process start for the hook. We accept it.
- Hooks from a marketplace entry are not loaded with `--plugin-dir`, so the guard cannot be exercised that way; its unit tests run the script directly.
- A plugin may keep its own hooks in `com.claude-code/hooks/plugin-hooks.json`. `sync-runtime` merges them with the runtime hooks into the marketplace entry, event by event, and `validate` checks that the entry matches.

Considered: a prompt-only command list (nothing enforces it, so a mistake or an injection in a reviewed skill could run any command), and having the calling skill run the commands (a permission prompt per command, no automation).
