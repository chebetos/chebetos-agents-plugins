# Update a skill

Change an existing skill with the smallest diff that does the job.

## Steps

1. **Read the state.** Read `SKILL.md`, the `references/` documents the change touches, and the git history of the path. Ask what must change and why, one question at a time.
2. **Run a quick review** of the current state (see [review.md](review.md)) so you know which problems predate your change; report them, do not fix them unasked.
3. **Edit minimally.** Touch only what the change needs. Do not rename, reformat or reorder outside it. Keep the existing voice and layout.
4. **Respect the structure.** A document that now exceeds 300 lines is split into `references/${topic}/` with an `index.md`, and the index in `SKILL.md` is updated with a "when to load" hint. Never trim content to fit.
5. **Description changes.** If you change the description, apply D4 and re-evaluate triggering with `skill-creator:skill-creator` (or its fallback in [delegates.md](delegates.md)), because a small wording change can alter when the skill loads.
6. **Re-test by kind (D3).** A discipline or technique skill gets its baseline scenarios re-run. A Reference skill is updated with `/skill-forge:research-reference update`, not here.
7. **Check and hand over.** Run the "Closing checks" in [review.md](review.md), show the diff, and propose a `fix(${plugin}): ...` or `feat(${plugin}): ...` commit. Do not push.

## Limits

- Never delete a document silently: list removed or merged ones to the user.
- A rename of the skill changes its slash command and any `consult-reference` path; confirm before doing it.
- Do not bump `version` or write a `CHANGELOG.md`; the release workflow does it.
