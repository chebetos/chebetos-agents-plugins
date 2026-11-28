# Principles for writing skills

Read this first when deciding what a skill should contain and how its prose should sound. Layout is in `structure.md`, wording of the listing entry in `descriptions.md`.

## Contents

- Concision and the shared context window
- Degrees of freedom
- What belongs in a skill
- Writing for an agent reader
- Steering: positive targets, reasons, guardrails
- Pruning
- Lessons from a doc-to-skill generator

## Concision and the shared context window

- Treat context as a shared resource. Only name and description of every skill are preloaded; the body is read when the skill becomes relevant, and other files only on demand. [anthropic-best-practices Concise is key]
- Assume the model is already capable. Add only what it lacks and challenge each paragraph's token cost. Explaining what a PDF is costs tokens and adds nothing. [anthropic-best-practices Concise is key]
- Loaded content stays in context for the rest of the session, so every line is a recurring cost. State what to do rather than narrating how or why. [cc-skills Types of skill content] (The "narrating" advice is the docs' opinion, without evidence.)
- Put the most important instructions near the top. After auto-compaction Claude Code re-attaches only the first 5,000 tokens of each invoked skill, 25,000 combined, most recent first. [cc-skills Skill content lifecycle]
- Do not document imagined problems. Find the gaps by running the task without the skill, then write the minimum that closes them. [anthropic-best-practices Build evaluations first]

## Degrees of freedom

Match how tightly you specify to how fragile the task is. [anthropic-best-practices Set appropriate degrees of freedom]

| Freedom | Use when                                           | Form                                 |
| ------- | -------------------------------------------------- | ------------------------------------ |
| High    | Many approaches are valid, context decides         | Text heuristics, criteria            |
| Medium  | A preferred pattern exists, some variation is fine | Pseudocode or a parameterized script |
| Low     | The operation is fragile or order matters          | One exact script, no extra flags     |

Opinion: when unsure, start at high freedom and tighten only where a test shows drift. The matching test is in `testing.md`.

Provide a default tool with an escape hatch instead of a menu ("use pypdf; for scanned pages use OCR"). [anthropic-best-practices Avoid offering too many options]

## What belongs in a skill

Create a skill when the same instructions or procedure keep being pasted, or when a CLAUDE.md section has turned from a fact into a procedure. [cc-skills Intro] Unlike CLAUDE.md, the body loads only when used. [cc-skills Intro]

Create one when the technique was not obvious, will be reused across projects and others would benefit. Skip it for one-off solutions, practices documented elsewhere, project-specific conventions (put them in the instructions file) and mechanical constraints a validator can enforce. [superpowers-writing-skills SKILL.md When to Create a Skill]

Two content types, which decide the invocation settings: [cc-skills Types of skill content]

- Reference content: conventions and domain facts the agent applies inline.
- Task content: step-by-step action, often with side effects, often `disable-model-invocation: true`.

A skill is a reusable technique, not the story of how one problem was solved once. [superpowers-writing-skills SKILL.md What is a Skill?]

Rules that must hold on every action do not belong in a skill; put them in a hook, because the skill is not re-read on later turns and may be dropped by compaction. [cc-skills Claude stops following a skill]

## Writing for an agent reader

- Imperative, verb-first sentences. Skill bodies are written as instructions to another model, not as prose to a user. [plugin-dev-skill-development Writing Style Requirements; skill-creator SKILL.md Writing Patterns] Second person is tolerated; the two Sources that forbid it disagree with their own text. [plugin-dev-skill-development Doubts]
- Write guidance as standing instructions for the whole task ("run the tests after every edit"), not one-time steps, because the file is not re-read later. [cc-skills Claude stops following a skill]
- One term per concept. Mixing endpoint, URL, route and path makes the agent wonder whether they differ. [anthropic-best-practices Use consistent terminology]
- Give input/output examples when style matters, and an exact template when the output shape is fixed ("ALWAYS use this template") or a flexible one when it is a default. [anthropic-best-practices Template pattern; Examples pattern]
- One excellent runnable example from a real scenario beats the same example in three languages. [superpowers-writing-skills SKILL.md Code Examples]
- For multi-step work give a copyable checklist, and add feedback loops: run a validator, fix, repeat. A reference document can act as the validator when there is no code. [anthropic-best-practices Use workflows for complex tasks; Implement feedback loops]
- End each step with a checkable completion criterion, exhaustive where it matters ("every modified model accounted for", not "produce a change list"). [writing-great-skills SKILL.md Information hierarchy]
- Keep time-sensitive facts out of the main flow; keep the current method in the body and old ones in a collapsed section. [anthropic-best-practices Avoid time-sensitive information]

## Steering: positive targets, reasons, guardrails

Decision D8: prefer a positive instruction with its reason; keep a prohibition only for a hard safety limit.

- A ban names the forbidden behaviour and makes it more available; pair any guardrail with the positive target. [writing-great-skills GLOSSARY Negation] (A mechanistic claim stated without evidence.)
- Explain why a thing matters instead of shouting capitalized MUSTs; treat heavy ALWAYS/NEVER as a yellow flag to reframe. [skill-creator SKILL.md Writing Style; How to think about improvements 3]
- Counter-position: for discipline skills, prohibitions, rationalization tables and red-flag lists are the form that worked in the author's tests; for output-shape problems a recipe works better than a prohibition. [superpowers-writing-skills SKILL.md Match the Form to the Failure; references/bulletproofing.md] The evidence is the author's own and unpublished.
- If Claude ignores a rule that is present, it is not prominent enough; raise its position or strength before adding more text. [anthropic-best-practices Develop Skills iteratively]
- Opinion for this library: reserve MUST and NEVER for safety rules and for discipline skills, and justify each by a failure observed in a baseline test.

## Pruning

Three passes, from writing-great-skills: one source of truth per meaning, a relevance check per line, a no-op hunt per sentence (an instruction the model already follows). Delete a failing sentence whole instead of trimming words. [writing-great-skills SKILL.md Pruning] Settle a no-op dispute by running the skill. [writing-great-skills GLOSSARY No-Op]

Two failure modes to watch: sediment (stale layers nobody dares remove, added because it feels safe) and sprawl (too long even if every line is live; cure by disclosure, see `structure.md`). [writing-great-skills GLOSSARY Sediment; Sprawl]

A leading word is a short, pretrained term used consistently in body and description in place of a restated phrase. Prefer words the agent already knows over invented ones, which cost definition tokens. [writing-great-skills GLOSSARY Leading Word] (Asserted, not demonstrated.)

## Lessons from a doc-to-skill generator

Skill Seekers scrapes docs, categorizes them into topics, has an AI write `SKILL.md`, then packages for many agent targets. [skill-seekers How it works] It is a vendor README, not an authoring standard; treat it as a tool description. [skill-seekers Coverage]

Useful, as practices to borrow:

- Check for `llms.txt` before scraping documentation. [skill-seekers Documentation scraping]
- Split the output into a short `SKILL.md` plus reference files, not one blob. [skill-seekers What you get]
- Offer an optional search index so the agent finds `file#anchor` before reading a large file, built from the standard library only. [skill-seekers Search index inside the skill]
- Gate on a numeric quality threshold; keep readability metrics informational. [skill-seekers Quality, sync & scale]
- Re-scrape on source change so a generated skill does not go stale. [skill-seekers Quality, sync & scale]
- Prefer token-lean defaults; full issue history is no longer bundled by default. [skill-seekers New in v3.9.0]

Rejected: the claim that 500+ line `SKILL.md` files signal real quality. Length is not quality and contradicts progressive disclosure. [skill-seekers Why it matters] The speed claims ("99% faster") are unsupported marketing. [skill-seekers Why it matters]

The lesson for generated skills: a generator that dumps scraped text produces sprawl; a human or agent pass must prune, add triggers and test it like any other skill. See `antipatterns.md` for the smells to check.
