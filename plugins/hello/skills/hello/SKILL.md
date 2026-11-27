---
name: hello
description: Greet the user and confirm the plugin was loaded. Use when asked to say hello or to check that the hello example plugin works.
allowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh hello greet *)
---

Run `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh hello greet ${name}` and relay its output in one sentence, stating that the `hello` example plugin loaded correctly.

If the command reports that the runtime is not installed, tell the user to run `/hello:init`.
