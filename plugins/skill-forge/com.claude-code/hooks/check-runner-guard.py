#!/usr/bin/env python3
"""PreToolUse guard for the skill-forge check-runner subagent (ADR 0013).

Reads the hook input from stdin. For every agent other than
``skill-forge:check-runner`` it exits 0 at once. For the runner it allows a
closed list of pinned, read-only commands and exits 2 for anything else, so
Claude Code blocks the call and shows the reason from stderr.
"""
import json
import re
import sys
from typing import Any

RUNNER = "skill-forge:check-runner"

# A relative path: no leading slash or dash and no shell syntax; ".." segments are rejected separately.
PATH = r"(?:\.|(?:\./)?(?!\.\.)[A-Za-z0-9_.][A-Za-z0-9_./-]*)"
SKILL = r"plugins/[a-z0-9.-]+/skills/[a-z0-9.-]+"

ALLOWED = [
    r"pnpm validate",
    r"pnpm lint:agents",
    rf"claude plugin validate {PATH}",
    r"lychee --offline --include-fragments \.",
    r"gitleaks git --redact",
    rf"gitleaks dir {PATH} --redact",
    rf"env -u OPENAI_API_KEY skillspector scan {SKILL} --no-llm --baseline \.github/skillspector-baseline\.yaml",
    rf"pnpx skill-check@1\.2\.0 check --no-security-scan --no-installs {PATH}",
    rf"rumdl check {PATH}",
    rf"prettier --check {PATH}",
]
PATTERNS = [re.compile(pattern) for pattern in ALLOWED]


def has_parent_segment(command: str) -> bool:
    """Tell whether any token of the command contains a ``..`` path segment.

    Args:
        command: The shell command to inspect.

    Returns:
        True when a token is ``..`` or has ``..`` between slashes.
    """
    return any(".." in token.split("/") for token in command.split(" "))


def decide(data: Any) -> tuple[bool, str]:
    """Decide whether a hook input may proceed.

    Args:
        data: The parsed JSON hook input.

    Returns:
        A pair of (allowed, reason); the reason is empty when allowed.
    """
    if not isinstance(data, dict):
        return False, "hook input is not an object"
    if data.get("agent_type") != RUNNER:
        return True, ""
    if data.get("tool_name") != "Bash":
        return False, "check-runner may only use Bash"
    tool_input = data.get("tool_input")
    command = tool_input.get("command") if isinstance(tool_input, dict) else None
    if not isinstance(command, str) or not command:
        return False, "check-runner needs a command"
    if has_parent_segment(command):
        return False, "paths with .. are not allowed"
    if any(pattern.fullmatch(command) for pattern in PATTERNS):
        return True, ""
    return False, f"command not on the check-runner allowlist: {command!r}"


def main() -> int:
    """Run the guard on the hook input from stdin.

    Returns:
        0 to allow the tool call, 2 to block it.
    """
    try:
        data = json.load(sys.stdin)
        allowed, reason = decide(data)
    except Exception as error:  # fail closed on any parse or logic error
        allowed, reason = False, f"guard error: {error}"
    if not allowed:
        print(f"check-runner guard: {reason}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
