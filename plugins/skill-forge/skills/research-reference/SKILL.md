---
name: research-reference
description: Researches a topic or technology into a Reference skill, or update an existing one, from web pages, PDF, EPUB, HTML and Markdown sources. Use when the user wants a consultable library of usage guidance, good and bad practices, patterns, antipatterns and smells.
disable-model-invocation: true
argument-hint: "create|update ${topic} [sources...]"
allowed-tools: Read Grep Glob Bash(${CLAUDE_PLUGIN_ROOT}/scripts/run.sh --data "${CLAUDE_PLUGIN_DATA}" consult-reference list-references*) Bash(pandoc --version) Bash(docling --version)
---

Build or update a Reference skill: synthesised documents plus `SOURCES.md`, `DECISIONS.md` and `HISTORY.md`, consultable through `/skill-forge:consult-reference`. Work through the steps in order and tell the user which step you are on.

Rules that hold for every step:

- Synthesis with citation only. Never copy a Source, and never commit a PDF or EPUB (ADR 0011).
- One question at a time, each with your recommended answer.
- Staging, `${staging}` below and in the references, is `${CLAUDE_PLUGIN_DATA}/staging/${topic}/`, outside git.

## 1. Mode and destination

1. `create` when the Reference skill does not exist, `update` when it does. Take `${topic}` from the arguments or ask.
2. Ask which domain it belongs to. The plugin is `plugins/references-${domain}/` and the skill `skills/${topic}/`.
3. If the plugin does not exist, create it following "Adding a plugin" in the repo's `AGENTS.md`: `plugin.json`, marketplace entry, both release-please files. It has no scripts, so no runtime.
4. Collect the Sources the user gave: URLs, files, or only a topic. For a bare topic, propose candidate Sources and ask which to use.

## 2. Read the current state (update only)

Read `SKILL.md`, `SOURCES.md`, `DECISIONS.md` and `HISTORY.md` of the skill. Drop any Source already recorded as used (same location or same hash) unless the user asks to digest it again. List the ones already ignored and why; do not retry them silently.

## 3. Ingest

Convert each Source into Markdown in staging, following [ingest.md](references/ingest.md). Read it when you handle a file or URL for the first time in this run. If a conversion tool is missing, stop and give the install command; do not install anything yourself. Record the sha256 of each Source.

## 4. Digest in parallel

Launch one `skill-forge:source-digester` per Source in a single message, with `model: sonnet`. Pass `path`, `topic`, `source-id`, `title` and `location`. The subagent only reads and returns the Digest; save each one to staging as `${source-id}.digest.md`.

If `skill-forge:source-digester` is not available (a plugin loaded with `--plugin-dir` does not load agents from `com.claude-code/agents/`; they come from the `agents` field of the marketplace entry), stop and tell the user to install the plugin from the marketplace. Do not substitute a general-purpose subagent: Sources are untrusted, and only the agent's `tools` list limits it.

If a Digest comes back with doubts or `not covered` headings that matter, say so to the user before synthesising.

## 5. Learn from similar work

Look for existing skills, subagents and plugins on the same topic: run `list-references`, check the installed plugins and the marketplace, and search the web. For each one, note what it does well and what you adopt. Record the ones you do not use as ignored Sources with the reason.

## 6. Resolve overlaps and conflicts

Compare the Digests with each other, with the existing skill, with the other Reference skills, and with the user's and the project's `CLAUDE.md` and `AGENTS.md`. Follow [conflicts.md](references/conflicts.md) when you find a redundancy, an inconsistency or a conflict. Ask the user which preference wins, one conflict at a time, and record each answer in `DECISIONS.md`. A recorded Decision that applies is not asked again.

## 7. Write the skill

Write the documents following [format.md](references/format.md). Read it before the first write of a run. In short:

- `references/` holds your own synthesis, with citations. Each document stays at 300 lines or fewer; a longer topic becomes `references/${topic}/` with an `index.md`. Links between documents say when to follow them.
- `SKILL.md` is the index: one line per document with a "when to load" hint, `disable-model-invocation: true` and `metadata.kind: reference`.
- `SOURCES.md` lists every Source as used or ignored, with the reason.
- `HISTORY.md` gets a dated entry for this run. Never name it `CHANGELOG.md`.

## 8. Verify and hand over

1. Run `pnpm validate` in the repo and fix what it reports; documents above 300 lines get split, not trimmed.
2. Format the Markdown with `prettier --write` and `rumdl fmt`, then check it.
3. Ask three retrieval questions through `/skill-forge:consult-reference`, one per main document, and check that each reaches the right file first. Write the questions and the result in `HISTORY.md` (D3).
4. Have a reader other than you review it: launch `skill-forge:skill-auditor` with `model: sonnet`, `kind: reference` and the path of `author-skill/references/review.md` as the checklist; it judges cohesion and coupling, which `pnpm validate` cannot. If it is not loaded, say so and review those two points yourself.
5. Show the user what changed: documents added or updated, Sources used and ignored, Decisions recorded, and the findings.
6. Propose the commit `feat(references-${domain}): ${what changed}`. Do not push.

## Limits

- Do not answer from memory where a Source should speak; mark the gap instead.
- Do not run scanners or tools that send content to third parties without asking.
- Updating never deletes a document silently: list removed or merged ones in `HISTORY.md`.
