# Antipatterns and smells

Read this when reviewing a skill or after a skill misbehaves. Each entry: the problem, the fix, the citation. A smell is a symptom to investigate; an antipattern is a practice to avoid.

## Contents

- Description problems
- Size and structure
- Content and wording
- Behaviour smells
- Permissions and safety
- Testing smells
- Vendor-sourced advice to discount

## Description problems

| Problem                                                   | Fix                                                          | Source                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Vague description ("Helps with documents")                | Say what and when, with keywords; see `descriptions.md`      | [anthropic-best-practices Writing effective descriptions]                   |
| No "when to use", no discriminating keywords              | Add trigger cues users would say                             | [agentskills-spec description field]                                        |
| First or second person ("I can help you")                 | Third person                                                 | [anthropic-best-practices Writing effective descriptions]                   |
| Description summarizes the workflow, agent skips the body | Triggers only, no process                                    | [superpowers-writing-skills references/discovery.md Rich Description Field] |
| Synonymous triggers, or a sentence gesturing at one idea  | One trigger per branch; collapse                             | [writing-great-skills SKILL.md Writing the description]                     |
| Key use case not first, text truncated                    | Lead with the main use case; stay within 1,536 combined      | [cc-skills Frontmatter reference]                                           |
| Broad description, skill fires too often                  | Narrow it or set `disable-model-invocation: true`            | [cc-skills Skill triggers too often]                                        |
| `description` kept on a skill that only fires by hand     | Make it user-invoked                                         | [writing-great-skills SKILL.md Invocation]                                  |
| Many skills with long descriptions                        | Prune; check `/skill-doctor` (Claude Code v2.1.252 or later) | [cc-skills Find unused skills]                                              |
| Angle brackets in the description                         | Use `[branch]` or `argument-hint`                            | [cc-skills Angle brackets in a skill description]                           |

## Size and structure

| Problem                                                           | Fix                                                                                           | Source                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Monolithic `SKILL.md` that loads everything on activation         | Split into referenced files; stay under 500 lines                                             | [agentskills-spec Body content]                             |
| `SKILL.md` approaching 500 lines or 5,000 tokens (smell)          | Add a hierarchy level with pointers                                                           | [skill-creator SKILL.md Progressive Disclosure]             |
| Over 3,000 words and no `references/`                             | Move detail out                                                                               | [plugin-dev-skill-development Best Practices Summary]       |
| Resources not mentioned in `SKILL.md`                             | Link each file and say when to load it                                                        | [plugin-dev-skill-development Mistake 4]                    |
| Referenced files that do not exist, or scaffolding leftovers      | Delete or create them                                                                         | [plugin-dev-skill-development Validation Checklist]         |
| Chained references (A to B to C), partial reads                   | One level from `SKILL.md`; in this repo a split uses `index.md` and is linked from `SKILL.md` | [anthropic-best-practices Avoid deeply nested references]   |
| Reference file over 100 lines with no table of contents           | Add one                                                                                       | [anthropic-best-practices Structure longer reference files] |
| Same information in `SKILL.md` and references                     | One source of truth                                                                           | [plugin-dev-skill-development References]                   |
| Steps buried under in-file reference                              | Disclose the reference                                                                        | [writing-great-skills GLOSSARY Information Hierarchy]       |
| Must-have material behind a pointer that does not fire            | Sharpen the pointer wording, then inline                                                      | [writing-great-skills GLOSSARY Context Pointer]             |
| Splitting into more model-invoked skills with no distinct trigger | Keep one skill, or give each a leading word                                                   | [writing-great-skills SKILL.md When to split]               |
| Treating length as quality ("500+ lines")                         | Reject; prune                                                                                 | [skill-seekers Why it matters]                              |
| A CLAUDE.md section that grew into a procedure                    | Move it to a skill                                                                            | [cc-skills Intro]                                           |

## Content and wording

| Problem                                                                                                                    | Fix                                                                                          | Source                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Explaining what the model already knows                                                                                    | Cut; add only missing context                                                                | [anthropic-best-practices Concise is key]                                                          |
| Instructions the model already follows (no-op), such as "be thorough"                                                      | Delete; settle disputes by running the skill                                                 | [writing-great-skills GLOSSARY No-Op]                                                              |
| Duplication and sediment                                                                                                   | Pruning passes                                                                               | [writing-great-skills GLOSSARY Duplication; Sediment]                                              |
| Menu of options ("pypdf or pdfplumber or ...")                                                                             | One default with an escape hatch                                                             | [anthropic-best-practices Avoid offering too many options]                                         |
| Mixed synonyms for one concept                                                                                             | One term                                                                                     | [anthropic-best-practices Use consistent terminology]                                              |
| Date-conditional instructions                                                                                              | Current method in the body, old in a collapsed section                                       | [anthropic-best-practices Avoid time-sensitive information]                                        |
| Heavy ALWAYS/NEVER, rigid structure                                                                                        | Explain the reason; use a prohibition only as a hard guardrail beside a positive target (D8) | [skill-creator SKILL.md How to think about improvements 3; writing-great-skills GLOSSARY Negation] |
| Overfitting to the test examples                                                                                           | Generalize                                                                                   | [skill-creator SKILL.md How to think about improvements 1]                                         |
| Narrative example tied to one session, same example in many languages, fill-in-the-blank templates, code inside flowcharts | One complete runnable example                                                                | [superpowers-writing-skills SKILL.md Anti-Patterns]                                                |
| Generic labels (`helper1`, `step3`, `doc2.md`)                                                                             | Descriptive names                                                                            | [superpowers-writing-skills SKILL.md Anti-Patterns; anthropic-best-practices Runtime environment]  |
| Vague completion criterion ("understanding reached")                                                                       | Checkable, exhaustive criterion                                                              | [writing-great-skills GLOSSARY Completion Criterion]                                               |
| Second-person body in sources that forbid it                                                                               | Imperative style (opinion; second person is tolerated)                                       | [plugin-dev-skill-development Writing Style Requirements]                                          |
| Opaque constants (`TIMEOUT = 47`)                                                                                          | Justify each constant                                                                        | [anthropic-best-practices Solve, don't defer]                                                      |
| Scripts that fail and defer error handling to Claude                                                                       | Handle errors in the script                                                                  | [anthropic-best-practices Solve, don't defer]                                                      |
| Windows-style backslash paths, assumed installed packages                                                                  | Forward slashes; list and verify packages                                                    | [anthropic-best-practices Avoid Windows-style paths; Avoid assuming tools are installed]           |
| Unvalidated complex batch operations                                                                                       | Plan, validate, execute with an intermediate file                                            | [anthropic-best-practices Create verifiable intermediate outputs]                                  |

## Behaviour smells

| Symptom                                                             | Likely cause and fix                                                                                             | Source                                                                |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Claude stops following the skill midway                             | Compaction, one-time phrasing, or the rule belongs in a hook; put key text first and write standing instructions | [cc-skills Claude stops following a skill]                            |
| A step is rushed                                                    | Visible later steps plus a vague criterion; sharpen the criterion, then split if needed                          | [writing-great-skills GLOSSARY Premature Completion]                  |
| Hiding later steps by calling another model-invoked skill inline    | It clears nothing; use a user-invoked hand-off or a subagent                                                     | [writing-great-skills GLOSSARY Premature Completion]                  |
| Every test run re-creates the same helper                           | Bundle it in `scripts/`                                                                                          | [skill-creator SKILL.md How to think about improvements 4]            |
| Unexpected read order, repeated reads of one file, never-read files | Restructure links and placement                                                                                  | [anthropic-best-practices Observe how Claude navigates Skills]        |
| Claude ignores a rule that is present                               | Raise prominence                                                                                                 | [anthropic-best-practices Develop Skills iteratively]                 |
| Five different interpretations across five repetitions              | Tighten the form before adding words                                                                             | [superpowers-writing-skills Micro-Test Wording Before Full Scenarios] |
| Works on a large model, under-guides a small one                    | Add the missing guidance                                                                                         | [anthropic-best-practices Test with all models]                       |
| Many user-invoked skills the human forgets                          | Add a router skill                                                                                               | [writing-great-skills SKILL.md Invocation]                            |
| Skill uses `context: fork` but holds only guidelines                | Give it a task, or drop `context: fork`                                                                          | [cc-skills Run skills in a subagent]                                  |

## Permissions and safety

| Problem                                                            | Fix                                                       | Source                                                 |
| ------------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------ |
| Relying on `allowed-tools` as a restriction                        | It only pre-approves; limit through permissions and hooks | [cc-skills Pre-approve tools for a skill]              |
| Broad `allowed-tools` in a repository skill                        | Scope to narrow read-only commands                        | [cc-skills Pre-approve tools for a skill]              |
| A must-always-hold rule written as a skill                         | Use a hook                                                | [cc-skills Claude stops following a skill]             |
| Expecting a `PreToolUse` check to fire on injected commands        | It does not; do not depend on it                          | [cc-skills Permission checks on injected commands]     |
| Unpinned tools in a skill's commands                               | Pin an exact version at least 5 days old (D7)             | AGENTS.md                                              |
| Skills that mislead, enable unauthorized access or exfiltrate data | Do not write them; role-play skills are fine              | [skill-creator SKILL.md Principle of Lack of Surprise] |
| Invalid injection syntax such as `KEY=!`cmd``                      | Put `!` at a line start or after whitespace               | [cc-skills Inject dynamic context]                     |
| Misspelled frontmatter field                                       | Unknown fields are silently ignored; validate             | [cc-skills Frontmatter reference]                      |

## Testing smells

| Problem                                                               | Fix                               | Source                                                                                   |
| --------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------- |
| Writing before any baseline, for discipline and technique skills (D3) | Baseline first                    | [superpowers-writing-skills Iron Law]                                                    |
| Documenting imagined problems before evals exist                      | Evals first                       | [anthropic-best-practices Build evaluations first]                                       |
| Treating a skill that triggers as a skill that works                  | Test quality separately           | [cc-skills Evaluate and iterate on a skill]                                              |
| Always-pass assertions, flaky high-variance evals                     | Make assertions discriminating    | [skill-creator references/schemas.md benchmark.json notes]                               |
| Irrelevant negative trigger queries                                   | Use near-misses                   | [skill-creator SKILL.md Description Optimization Step 1]                                 |
| Single-pressure, academic, or one-pass tests                          | Combine pressures; keep iterating | [superpowers-writing-skills references/testing-skills-with-subagents.md Common Mistakes] |
| Testing in the authoring session                                      | Test in a fresh session           | [cc-skills Evaluate and iterate on a skill]                                              |
| Self-judging outputs before the human sees them                       | Show the human first              | [skill-creator SKILL.md Cowork-Specific Instructions]                                    |

## Vendor-sourced advice to discount

Treat generator marketing, such as speed claims and quality scores whose method is not described, as unsupported. [skill-seekers Why it matters] Treat the unreproducible effect sizes in the superpowers Source as the author's experience, not measurement. [superpowers-writing-skills Doubts]
