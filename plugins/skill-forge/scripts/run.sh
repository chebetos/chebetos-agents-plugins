#!/usr/bin/env bash
# Runs a skill script through the runtime installed by the plugin's init skill.
# Usage: run.sh --data ${dir} ${skill} ${script} [args...] | run.sh [--data ${dir}] --check
# Without --data it uses CLAUDE_PLUGIN_DATA, which Claude Code sets for hooks only.
# Works with the bash 3.2 shipped by macOS.
# Generated from templates/runtime/scripts/run.sh; do not edit the plugin copy.
set -eu

TSX_VERSION="4.23.15"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

json_get() {
  sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$2" | head -n 1
}

PLUGIN="$(json_get name "$ROOT/plugin.json")"
VERSION="$(json_get version "$ROOT/plugin.json")"
DATA="${CLAUDE_PLUGIN_DATA:-}"
if [ "${1:-}" = "--data" ]; then
  DATA="${2:-}"
  shift "$(($# < 2 ? $# : 2))"
fi
if [ -z "$DATA" ]; then
  echo "error: no plugin data directory; pass --data \${dir} or set CLAUDE_PLUGIN_DATA" >&2
  exit 2
fi
STATE="$DATA/runtime.json"
RT="$DATA/runtime/$VERSION"

check() {
  local hint="Run /${PLUGIN}:init to install the plugin runtime."
  if [ ! -f "$STATE" ]; then
    echo "Plugin ${PLUGIN}: runtime is not installed. $hint"
    return 0
  fi
  local installed mode
  installed="$(json_get version "$STATE")"
  mode="$(json_get mode "$STATE")"
  if [ "$installed" != "$VERSION" ] || [ ! -d "$RT" ]; then
    echo "Plugin ${PLUGIN}: installed runtime (${installed}) does not match plugin version ${VERSION}. $hint"
    return 0
  fi
  case "$mode" in
    source)
      if ! command -v bun >/dev/null 2>&1 && ! command -v pnpx >/dev/null 2>&1; then
        echo "Plugin ${PLUGIN}: source mode needs bun or pnpm, and neither is on PATH."
      fi
      ;;
    js)
      if ! command -v node >/dev/null 2>&1 && ! command -v bun >/dev/null 2>&1; then
        echo "Plugin ${PLUGIN}: js mode needs node or bun, and neither is on PATH."
      fi
      ;;
  esac
  return 0
}

if [ "${1:-}" = "--check" ]; then
  check
  exit 0
fi

if [ "$#" -lt 2 ]; then
  echo "usage: run.sh --data \${dir} \${skill} \${script} [args...] | run.sh --check" >&2
  exit 2
fi

SKILL="$1"
SCRIPT="$2"
shift 2

if [ ! -f "$STATE" ] || [ "$(json_get version "$STATE")" != "$VERSION" ] || [ ! -d "$RT" ]; then
  echo "error: runtime for ${PLUGIN} ${VERSION} is not installed; run /${PLUGIN}:init" >&2
  exit 1
fi

MODE="$(json_get mode "$STATE")"

run_js() {
  local js="$RT/skills/$SKILL/scripts/$SCRIPT.js"
  if [ ! -f "$js" ]; then
    echo "error: bundle not found: $js" >&2
    exit 1
  fi
  if command -v node >/dev/null 2>&1; then
    exec node "$js" "$@"
  elif command -v bun >/dev/null 2>&1; then
    exec bun "$js" "$@"
  fi
  echo "error: node or bun is required to run bundles" >&2
  exit 1
}

case "$MODE" in
  source)
    ts="$RT/source/$SKILL/scripts/$SCRIPT.ts"
    if [ ! -f "$ts" ]; then
      echo "error: script not found: $ts" >&2
      exit 1
    fi
    if command -v bun >/dev/null 2>&1; then
      exec bun "$ts" "$@"
    fi
    exec pnpx "tsx@${TSX_VERSION}" "$ts" "$@"
    ;;
  js)
    run_js "$@"
    ;;
  native)
    case "$(json_get native_scripts "$STATE")" in
      *",$SKILL/$SCRIPT,"*) exec "$RT/bin/$PLUGIN" "$SKILL" "$SCRIPT" "$@" ;;
      *) run_js "$@" ;;
    esac
    ;;
  *)
    echo "error: unknown runtime mode '$MODE'; run /${PLUGIN}:init" >&2
    exit 1
    ;;
esac
