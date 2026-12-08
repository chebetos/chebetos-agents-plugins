---
name: hello
description: Greets the user and confirms the plugin was loaded. Use when asked to say hello or to check that the hello example plugin works.
disable-model-invocation: false
argument-hint: "[name]"
allowed-tools: Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" hello greet *)
---

Run `${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" hello greet '$ARGUMENTS'` and relay its output in one sentence, stating that the `hello` example plugin loaded correctly.

Pass the name as one single-quoted argument; write each `'` in it as `'\''`.

If the command reports that the runtime is not installed, tell the user to run `/hello:init`.
