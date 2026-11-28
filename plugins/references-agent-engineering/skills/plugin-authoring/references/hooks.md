# Hooks

Events, matchers, input and output contract, exit codes, the three file shapes, plugin-level hooks and safe patterns. Hooks are outside the Agent Plugins v1 standard, so everything here is Claude Code specific [agent-plugins-spec 7]. Read it before writing or reviewing a hook.

## Contents

- When a hook is the right tool
- The three file shapes
- Events and matchers
- Input and output
- Timeouts
- Plugin-level hooks and subagents
- Safe patterns
- Debugging

## When a hook is the right tool

- Hooks give deterministic control at lifecycle points; they do not depend on the model choosing to act [cc-hooks-guide Intro]. A rule that must hold every time belongs in a hook, not in a skill or in CLAUDE.md [cc-hooks-guide Intro; szewczyk-plugin-creator rules Enforce a rule].
- Handler types: `command`, `http`, `mcp_tool`, `prompt` (single-turn LLM) and `agent` (multi-turn, experimental) [cc-hooks-guide How hooks work].
- Prefer deterministic `command` hooks for policy. A prompt hook is non-deterministic, and plugin-dev's claim that prompt hooks are "recommended" and catch "all variations" is an unsupported opinion (conflict C23, resolved for the primary docs) [cc-hooks-guide Agent-based hooks; plugin-dev-hook-development Doubts].
- Do not use `http` or `prompt` hooks to move repository content to a third party without a recorded user decision (see [security.md](security.md): read it for egress rules).

## The three file shapes

One rule, three rows (conflict C4). A missing wrapper fails silently at load.

| Where the hooks are written                                           | Shape                                                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| A hooks file (`hooks/hooks.json`, `com.claude-code/hooks/hooks.json`) | wrapped: `{"hooks": {"${Event}": [...]}}`                                                                                       |
| Inline in `plugin.json` or a marketplace entry                        | bare event map: `{"${Event}": [...]}`; in an entry only an inline object runs, a path or array passes `validate` and never runs |
| Settings files (`settings.json`)                                      | a `hooks` key that contains the events                                                                                          |

[cc-plugins-reference hooks; szewczyk-plugin-creator components How to add a hook; szewczyk-marketplace-creator create.md; cc-hooks-guide Set up your first hook]

- plugin-dev's own examples show events at the top level of `hooks.json`, contradicting its text; treat those examples as wrong [plugin-dev-hook-development Doubts].
- Declared hooks merge with `hooks/hooks.json` [cc-plugins-reference hooks].

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/run.sh\" --check"
          }
        ]
      }
    ]
  }
}
```

This is the repo template. The copy inside the marketplace entry is the same object without the outer `"hooks"` key. The repo keeps the file at `com.claude-code/hooks/hooks.json` and inlines the event map in the entry, because Claude Code loads marketplace hooks only as an inline object [AGENTS.md Scripts and runtime; ADR 0005]. Auto-discovery of `hooks/hooks.json` would also work natively [cc-hooks-guide Configure hook location], but would leave a non-standard directory in each plugin.

Structure inside the event: `hooks.${Event}[] -> { matcher, hooks: [{ type, command|url|prompt, timeout }] }` [cc-hooks-guide Set up your first hook].

## Events and matchers

- Events are numerous (SessionStart, UserPromptSubmit, PreToolUse, PermissionRequest, PostToolUse, SubagentStart, SubagentStop, Stop, PreCompact, ConfigChange, SessionEnd and more); the list grows with Claude Code versions, so check the current hooks reference, which this skill did not digest [cc-hooks-guide How hooks work; SOURCES cc-hooks-reference]. plugin-dev lists only nine events and is outdated [plugin-dev-plugin-structure Doubts].
- A matcher filters per event: tool name for tool events, start reason for SessionStart (`startup|resume|clear|compact|fork`), notification type, agent type for subagent events, config source. Matchers are case-sensitive; `|` or `,` separates alternatives [cc-hooks-guide Filter hooks with matchers, Hook not firing].
- Events without matcher support include UserPromptSubmit, Stop, PostToolBatch, TaskCreated, WorktreeCreate and CwdChanged [cc-hooks-guide Filter hooks with matchers].
- The `if` field applies permission-rule syntax such as `Bash(git *)` on top of the matcher, only on PreToolUse, PostToolUse, PostToolUseFailure, PermissionRequest, PermissionDenied and PreSkillShellCommand; elsewhere the hook does not run. It is best-effort filtering, not enforcement [cc-hooks-guide Filter by tool name and arguments with the if field].
- Keep matchers as narrow as possible. An empty or `.*` matcher on `PermissionRequest` auto-approves every prompt [cc-hooks-guide Auto-approve specific permission prompts].
- MCP tools match by their full name `mcp__plugin_${plugin}_${server}__${tool}`; a matcher on the server name alone never fires [szewczyk-plugin-creator rules Name a plugin's MCP tools in full].
- To see every file change, match `Bash|PowerShell` as well as `Edit|Write`, since shell commands also change files [cc-hooks-guide Filter hooks with matchers].

## Input and output

- Input is JSON on stdin with `session_id`, `cwd`, `hook_event_name` plus event fields (`tool_name`, `tool_input`, `prompt`, `source`) [cc-hooks-guide Hook input].
- Exit 0 means no objection; stdout is added to context only for UserPromptSubmit, UserPromptExpansion, SessionStart and PostModelSwitch. Exit 2 blocks and feeds stderr back. Any other code with no valid JSON lets the action proceed on most events [cc-hooks-guide Hook output].
- Exit 0 on PreToolUse does not approve the call; it falls through to the normal permission flow [cc-hooks-guide Hook output].
- Structured output: exit 0 and print JSON. PreToolUse uses `hookSpecificOutput.permissionDecision` (`allow`, `deny`, `ask`) with `permissionDecisionReason`; PostToolUse and Stop use top-level `decision: "block"`; UserPromptSubmit injects text through `hookSpecificOutput.additionalContext` [cc-hooks-guide Structured JSON output].
- A field at the wrong level (for example `additionalContext` at top level) parses and is silently ignored. Choose one approach per hook: exit 2 with stderr, or exit 0 with JSON, never both [cc-hooks-guide Fields at the wrong level, Structured JSON output].
- plugin-dev uses `approve|block` for Stop and prompts that return `approve`; follow the primary docs instead (conflict C23) [plugin-dev-hook-development Doubts].
- A Stop hook must read `stop_hook_active` and exit 0 when it is true. Claude Code overrides after 8 consecutive blocks [cc-hooks-guide Stop hook hits the block cap].
- Matched hooks run in parallel to completion. Do not rely on order, on one hook's `deny` suppressing another's side effects, or on one hook reading another's output. Most restrictive decision wins (`deny`, `defer`, `ask`, `allow`); `additionalContext` from all hooks is merged [cc-hooks-guide Combine results from multiple hooks; plugin-dev-hook-development Parallel Execution].
- Two PreToolUse hooks that rewrite the same input with `updatedInput` do not merge; the winner is not guaranteed [cc-hooks-guide Limitations].
- A PreToolUse `deny` holds in every permission mode, so use it for policy users cannot bypass. PostToolUse cannot undo an action [cc-hooks-guide Hooks and permission modes, Limitations].

## Timeouts

- Defaults: command, http and mcp_tool 10 minutes (30 seconds for UserPromptSubmit and model-switch events); prompt 30 seconds; agent 60 seconds; SessionEnd shares a 1.5 second budget. Override with `timeout` in seconds [cc-hooks-guide Limitations].
- plugin-dev quotes 60 seconds for command hooks; the primary docs win [plugin-dev-hook-development Set Appropriate Timeouts]. Set an explicit short timeout on any hook that calls the network or an LLM (opinion).

## Plugin-level hooks and subagents

Decision D1: do not put `hooks`, `mcpServers` or `permissionMode` in the frontmatter of a plugin subagent. Claude Code ignores them there [szewczyk-plugin-creator components How to add a subagent]. A guard for a subagent is a plugin-level hook.

- Plugin hooks fire whenever the plugin is loaded, not only while the plugin's skills or agents run [szewczyk-plugin-creator components How to add a hook]. A broad plugin hook therefore also affects the main session and other subagents.
- Narrow it. Match the tool name tightly. For SubagentStart and SubagentStop use the agent type matcher [cc-hooks-guide Filter hooks with matchers]. For tool events that fire inside a subagent, have the script read the agent type from the stdin JSON and exit 0 when it is not the target. The hooks documentation names `agent_type` in the common input fields; for a plugin subagent its value is the scoped name `${plugin}:${agent}`. Print the stdin with `claude --debug-file ${path}` before relying on it.
- Frontmatter hooks are valid in standalone `.claude/agents/` files and in skills, where they live only while that component runs [cc-hooks-guide Configure hook location]. Do not use frontmatter hooks in plugin agents; they are ignored there.
- Plugin hooks merge with the user's hooks and run in parallel [plugin-dev-hook-development Plugin Hook Configuration].
- After converting a `.claude/` setup into a plugin, delete the originals: hooks have no prefix and run twice [szewczyk-plugin-creator create.md How to convert an existing .claude/ setup].

## Safe patterns

- Put non-trivial logic in a script. Test it by piping sample JSON and checking `$?` [cc-hooks-guide Block edits to protected files; plugin-dev-hook-development Debugging Hooks].
- Reference bundled scripts through `${CLAUDE_PLUGIN_ROOT}` and state through `${CLAUDE_PLUGIN_DATA}`. Prefer exec form (`command` plus `args`) so each substituted path is one argument; in shell form, wrap the variable in double quotes. `${user_config.*}` is not allowed in shell-form commands [cc-plugins-reference Quoting and path separators, Fields that run through a shell].
- Scripts must be executable [cc-hooks-guide Hook error in output].
- Validate stdin: use `set -euo pipefail`, check that `tool_input.file_path` exists before use, reject `..` and credential paths, quote every variable [plugin-dev-hook-development Security Best Practices, Quote All Variables].
- Build JSON output with `jq`, never by string concatenation. Write diagnostics to stderr so stdout stays clean [cc-hooks-guide Hook error in output].
- Shell profile `echo` output can corrupt hook stdout; guard it with `[[ $- == *i* ]]` [cc-hooks-guide Shell profile output before the JSON].
- Pin the tools a hook runs. The guide's examples run `npx prettier` unpinned; use `pnpx prettier@${version}` or a binary installed by brew (decision D7) [cc-hooks-guide Auto-format code after edits].
- macOS has no `md5sum`; plugin-dev's caching example is not portable [plugin-dev-hook-development Doubts].
- Never log secrets, and never build SQL or shell commands by interpolating stdin fields [plugin-dev-hook-development Bad practices, Doubts].
- Provide an escape hatch for strict hooks (a flag file or config value that makes the script exit 0 early) [plugin-dev-hook-development Temporarily Active Hooks].

Common patterns, each with a narrow matcher:

| Goal                    | Event and matcher          | Mechanism                                           |
| ----------------------- | -------------------------- | --------------------------------------------------- |
| Block protected paths   | PreToolUse, `Edit\|Write`  | script reads `tool_input.file_path`, stderr, exit 2 |
| Format after edit       | PostToolUse, `Edit\|Write` | `jq -r` the path, pipe to a pinned formatter        |
| Re-inject context       | SessionStart, `compact`    | stdout becomes context                              |
| Warn on missing runtime | SessionStart               | this repo's `run.sh --check`                        |
| Completion gate         | Stop                       | check `stop_hook_active`, then verify state         |

[cc-hooks-guide Patterns; AGENTS.md Scripts and runtime]

## Debugging

- `/hooks` lists configured hooks; `Ctrl+O` shows outcomes; `claude --debug-file ${path}` writes a log [cc-hooks-guide Check what a hook did].
- A hook that never fires: wrong event, case-mismatched matcher, an `if` on an unsupported event, invalid settings JSON, or `allowManagedHooksOnly` [cc-hooks-guide Hook not firing].
- Valid JSON with no effect: look in the debug log for `Hook output does not start with {` or `Hook JSON output had unrecognized keys` [cc-hooks-guide Hook JSON has no effect].
- Hooks load at session start; edits need a restart or reload [plugin-dev-hook-development Hook Lifecycle]. plugin-dev contradicts itself on this point [plugin-dev-plugin-structure Doubts], so test with a fresh session.
- Version-gated and fast moving: the event table, matcher table and several notes in the guide cite specific Claude Code versions; agent hooks are experimental [cc-hooks-guide Doubts].
