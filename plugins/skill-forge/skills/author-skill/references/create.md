# Create a skill

Follow the phases in order; each names its delegate (see [delegates.md](delegates.md) for how to load and bound it). Ask one question at a time, with your recommended answer.

## 1. Intent and kind

1. Ask what the skill does and who triggers it: the user (`/${plugin}:${skill}`) or the model.
2. Classify: discipline or technique skill, or Reference skill (a Reference skill is made by `/skill-forge:research-reference`, not here; point the user there).
3. Pick the destination: `plugins/${plugin}/skills/${name}/`. The directory name equals `name`.

Delegate: `writing-great-skills` for principles, read by path.

## 2. Name and description

1. Name: lowercase, hyphens, no `--`, at most 64 characters.
2. Description by D4: `${What it does, third person}. Use when ${trigger 1}, ${trigger 2}.` Use case first, no workflow summary, no quoted phrases, no pushy tone. A user-invoked skill gets a short human summary.
3. Show both to the user before writing files.

Delegate: `skill-creator:skill-creator` to tune the description with trigger tests, when the skill is model-invoked.

## 3. Structure and progressive disclosure

1. `SKILL.md` carries the flow and rules, under 500 lines and ideally under 120.
2. Move detail into `references/`, one topic per file, 300 lines or fewer; split a longer topic into `references/${topic}/` with an `index.md`.
3. Link each document from `SKILL.md` with a short "when to load" hint. Links between documents say when to follow them.
4. Scripts go in `scripts/`, called by a relative path; use `${CLAUDE_SKILL_DIR}` only where `allowed-tools` matches the absolute path.

Delegate: `plugin-dev:skill-development`.

## 4. Frontmatter

Set, following the user's defaults: `description`, `disable-model-invocation` (explicit `true` or `false`), `allowed-tools` (the minimal safe set, read-only where you can), `argument-hint` when the skill takes input. Add the others only when they apply (`paths`, `context: fork`, `hooks`, `effort`). If the skill launches a plugin subagent, run the D1 check.

## 5. Test by kind (D3)

- Discipline or technique skill: write a failing baseline scenario first, then the skill, then re-run and close loopholes. Delegate: `superpowers:writing-skills`.
- Reference skill: validators and three retrieval questions. Not made here.

## 6. Review and checks

1. Review with the reviewer in [delegates.md](delegates.md); hand it the path only, not your reasoning.
2. Run the closing checks in [review.md](review.md) (read its "Closing checks" section).
3. Show what was created and propose the commit. Do not push.
